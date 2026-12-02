import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ModelMessage } from "ai";
import { assertStoreIsolation } from "@/lib/agent/auth/rbac";
import { axesToolRegistry } from "@/lib/agent/tools";
import { ToolRegistry } from "@/lib/agent/tools/registry";
import { OrchestratorEngine } from "@/lib/agent/orchestrator/engine";
import { AgentStreamBus } from "@/lib/agent/events/stream-bus";
import type {
  AgentIdentity,
  DryRunDiff,
  ExecutionMode,
  ProviderId,
  RiskTier,
  RollbackSnapshot,
  RunMetrics,
  ToolExecutionContext,
  ToolPackId,
} from "@/lib/agent/types";

export class ApprovalError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApprovalError";
    this.status = status;
  }
}

export class ApprovalManager {
  constructor(
    private supabase: SupabaseClient,
    private registry: ToolRegistry = axesToolRegistry
  ) {}

  async createPendingApproval(params: {
    runId: string;
    threadId: string;
    identity: AgentIdentity;
    callId: string;
    toolName: string;
    riskTier: RiskTier;
    args: Record<string, unknown>;
    diff: DryRunDiff;
    idempotencyKey: string;
    stateSnapshot: Record<string, unknown>;
  }): Promise<{ approvalId: string; expiresAt: string }> {
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const { data, error } = await this.supabase
      .from("agent_approvals")
      .insert({
        run_id: params.runId,
        thread_id: params.threadId,
        store_id: params.identity.storeId,
        call_id: params.callId,
        tool_name: params.toolName,
        risk_tier: params.riskTier,
        role_mode: params.identity.roleMode,
        title: params.diff.title,
        description: params.diff.description,
        args_json: params.args,
        diff_json: params.diff as unknown as Record<string, unknown>,
        affected_count: params.diff.affectedCount,
        confirmation_token: params.diff.confirmationPhrase || null,
        idempotency_key: params.idempotencyKey,
        status: "PENDING",
        requested_by: params.identity.userId,
        expires_at: expiresAt,
      })
      .select("id, expires_at")
      .single();

    if (error || !data) {
      throw new ApprovalError(
        error?.message || "Failed to persist pending approval.",
        500
      );
    }

    await this.supabase
      .from("agent_runs")
      .update({
        status: "AWAITING_APPROVAL",
        state_snapshot: params.stateSnapshot,
        pending_approval_json: {
          approvalId: data.id,
          toolName: params.toolName,
          riskTier: params.riskTier,
          title: params.diff.title,
          diff: params.diff,
          expiresAt: data.expires_at,
        },
        updated_at: new Date().toISOString(),
      })
      .eq("id", params.runId);

    return { approvalId: String(data.id), expiresAt: String(data.expires_at) };
  }

  private async loadAndAuthorizeApproval(params: {
    runId: string;
    approvalId?: string;
    identity: AgentIdentity;
  }): Promise<Record<string, unknown>> {
    let query = this.supabase
      .from("agent_approvals")
      .select("*")
      .eq("run_id", params.runId);

    query = params.approvalId
      ? query.eq("id", params.approvalId)
      : query.eq("status", "PENDING").order("created_at", { ascending: false }).limit(1);

    const { data: approval, error } = await query.maybeSingle();
    if (error || !approval) {
      throw new ApprovalError("Pending approval record not found.", 404);
    }

    if (
      approval.role_mode === "FOUNDER_OWNER" &&
      params.identity.roleMode !== "FOUNDER_OWNER"
    ) {
      throw new ApprovalError(
        "Forbidden: only Founder Owner can decide this approval.",
        403
      );
    }

    assertStoreIsolation(params.identity, approval.store_id ? String(approval.store_id) : undefined);

    if (approval.status !== "PENDING") {
      throw new ApprovalError(
        `Approval has already been ${String(approval.status).toLowerCase()}.`,
        409
      );
    }

    if (
      approval.expires_at &&
      new Date(String(approval.expires_at)).getTime() < Date.now()
    ) {
      await this.supabase
        .from("agent_approvals")
        .update({ status: "EXPIRED" })
        .eq("id", approval.id);
      throw new ApprovalError("Approval request has expired.", 410);
    }

    return approval as Record<string, unknown>;
  }

  /**
   * Executes the exact frozen payload stored in `agent_approvals.args_json`
   * deterministically (never letting the LLM mutate parameters on resume),
   * and resumes the OrchestratorEngine loop to complete the turn.
   */
  async approveAndResume(params: {
    runId: string;
    approvalId?: string;
    identity: AgentIdentity;
    typedConfirmation?: string;
    bus?: AgentStreamBus;
    onEvent?: (event: import("@/lib/agent/types").TypedStreamEvent) => void;
    customStepStreamer?: Parameters<OrchestratorEngine["resume"]>[0]["customStepStreamer"];
  }): Promise<{
    approvalId: string;
    toolResult: Record<string, unknown>;
    undoAuditId?: string;
    finalText: string;
    status: string;
  }> {
    const approval = await this.loadAndAuthorizeApproval(params);

    if (Number(approval.risk_tier) === 3) {
      const expectedPhrase = String(approval.confirmation_token || "CONFIRM");
      if ((params.typedConfirmation || "").trim() !== expectedPhrase) {
        throw new ApprovalError(
          `Destructive Tier 3 action requires exact confirmation text: "${expectedPhrase}".`,
          400
        );
      }
    }

    // Atomic claim to prevent concurrent double-approval
    const decidedAt = new Date().toISOString();
    const { data: claimed, error: claimErr } = await this.supabase
      .from("agent_approvals")
      .update({
        status: "APPROVED",
        decided_by: params.identity.userId,
        decided_at: decidedAt,
      })
      .eq("id", approval.id)
      .eq("status", "PENDING")
      .select("id")
      .maybeSingle();

    if (claimErr || !claimed) {
      throw new ApprovalError("Approval was already claimed by another request.", 409);
    }

    const { data: runRow } = await this.supabase
      .from("agent_runs")
      .select("id, thread_id, store_id, provider_id, model_id, mode, model_tier, state_snapshot")
      .eq("id", params.runId)
      .maybeSingle();

    const frozenArgs = (approval.args_json as Record<string, unknown>) || {};
    const snapshot = (runRow?.state_snapshot as Record<string, unknown>) || {};
    const activePacks = new Set<ToolPackId>(
      Array.isArray(snapshot.activePacks) ? (snapshot.activePacks as ToolPackId[]) : ["core"]
    );

    const toolName = String(approval.tool_name);
    const registeredTool = this.registry.getTool(toolName);
    if (registeredTool) {
      activePacks.add(registeredTool.pack);
    }

    const toolCtx: ToolExecutionContext = {
      identity: params.identity,
      storeId: approval.store_id ? String(approval.store_id) : params.identity.storeId,
      supabase: this.supabase,
      runId: params.runId,
      callId: String(approval.call_id),
      idempotencyKey: String(approval.idempotency_key),
      executionMode: (runRow?.mode as ExecutionMode) || "auto",
      approvedByApprovalId: String(approval.id),
      activePacks,
    };

    const execOutcome = await this.registry.executeTool(toolCtx, toolName, frozenArgs);

    if (execOutcome.status !== "executed") {
      const msg =
        execOutcome.status === "error"
          ? execOutcome.envelope.error || execOutcome.envelope.summary
          : "Tool unexpectedly re-triggered approval gate.";
      await this.supabase
        .from("agent_runs")
        .update({ status: "FAILED", error_message: msg, updated_at: new Date().toISOString() })
        .eq("id", params.runId);
      throw new ApprovalError(msg, 500);
    }

    await this.supabase
      .from("agent_approvals")
      .update({ status: "EXECUTED" })
      .eq("id", approval.id);

    const bus = params.bus || new AgentStreamBus(this.supabase);
    const storeId = approval.store_id ? String(approval.store_id) : null;
    const abortController = await bus.ensureRunNextSeq(params.runId);

    const collectedSteps: Array<Record<string, unknown>> = [];
    const collectedCards: Array<Record<string, unknown>> = [];

    const toolResultEv = await bus.emit(params.runId, storeId, {
      type: "tool.result",
      callId: String(approval.call_id),
      toolName,
      success: execOutcome.envelope.success,
      summary: execOutcome.envelope.summary,
      uiComponentType: execOutcome.envelope.uiComponentType,
      uiPayload: execOutcome.envelope.uiPayload,
      undoSnapshotId: execOutcome.envelope.undoAuditId,
      deepLink: execOutcome.envelope.deepLink,
    });
    if (toolResultEv.type === "tool.result" && toolResultEv.uiComponentType) {
      collectedCards.push({
        callId: toolResultEv.callId,
        toolName: toolResultEv.toolName,
        uiComponentType: toolResultEv.uiComponentType,
        uiPayload: toolResultEv.uiPayload,
        undoSnapshotId: toolResultEv.undoSnapshotId,
        deepLink: toolResultEv.deepLink,
      });
    }
    params.onEvent?.(toolResultEv);

    await this.supabase
      .from("agent_runs")
      .update({
        status: "RUNNING",
        pending_approval_json: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", params.runId);

    const engine = new OrchestratorEngine();
    const pendingCall = (snapshot.pendingCall as {
      toolCallId: string;
      toolName: string;
      input: Record<string, unknown>;
    }) || {
      toolCallId: String(approval.call_id),
      toolName,
      input: frozenArgs,
    };

    const resumeOutcome = await engine.resume({
      runId: params.runId,
      threadId: String(runRow?.thread_id || approval.thread_id || crypto.randomUUID()),
      identity: params.identity,
      supabase: this.supabase,
      executionMode: (runRow?.mode as ExecutionMode) || "auto",
      preferredProvider: (runRow?.provider_id as ProviderId) || "google",
      preferredModelId: runRow?.model_id ? String(runRow.model_id) : null,
      modelTier: runRow?.model_tier === "tier2" ? "tier2" : "tier1",
      stateSnapshot: {
        messages: (snapshot.messages as ModelMessage[]) || [],
        activePacks: Array.from(activePacks),
        pendingCall,
        accumulatedText: typeof snapshot.accumulatedText === "string" ? snapshot.accumulatedText : "",
        metrics: snapshot.metrics as RunMetrics | undefined,
      },
      toolOutcome: {
        success: execOutcome.envelope.success,
        summary: execOutcome.envelope.summary,
        data: execOutcome.envelope.data || {},
        undoAuditId: execOutcome.envelope.undoAuditId,
      },
      registry: this.registry,
      abortSignal: abortController.signal,
      customStepStreamer: params.customStepStreamer,
      onPersistApproval: async (nextPending) =>
        this.createPendingApproval({
          runId: params.runId,
          threadId: String(runRow?.thread_id || approval.thread_id || crypto.randomUUID()),
          identity: params.identity,
          ...nextPending,
        }),
      onEvent: async (ev) => {
        const emitted = await bus.emit(params.runId, storeId, ev);
        if (emitted.type === "status.step") {
          const idx = collectedSteps.findIndex((s) => s.id === emitted.stepId);
          const nextStep = {
            id: emitted.stepId,
            label: emitted.label,
            state: emitted.state,
            durationMs: emitted.durationMs,
          };
          if (idx >= 0) collectedSteps[idx] = nextStep;
          else collectedSteps.push(nextStep);
        } else if (emitted.type === "tool.result" && emitted.uiComponentType) {
          collectedCards.push({
            callId: emitted.callId,
            toolName: emitted.toolName,
            uiComponentType: emitted.uiComponentType,
            uiPayload: emitted.uiPayload,
            undoSnapshotId: emitted.undoSnapshotId,
            deepLink: emitted.deepLink,
          });
        } else if (emitted.type === "approval.required") {
          collectedCards.push({
            callId: emitted.callId,
            toolName: emitted.toolName,
            uiComponentType: "approval_card",
            uiPayload: {
              approvalId: emitted.approvalId,
              runId: emitted.runId,
              riskTier: emitted.riskTier,
              title: emitted.title,
              description: emitted.description,
              diff: emitted.diff,
              expiresAt: emitted.expiresAt,
            },
          });
        }
        params.onEvent?.(emitted);
      },
    });

    const threadId = String(runRow?.thread_id || approval.thread_id || "");
    await Promise.all([
      this.supabase
        .from("agent_runs")
        .update({
          status: resumeOutcome.status,
          final_reply: resumeOutcome.finalText,
          token_usage: resumeOutcome.metrics as unknown as Record<string, unknown>,
          completed_at: resumeOutcome.status === "COMPLETED" ? new Date().toISOString() : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", params.runId),
      threadId
        ? this.supabase.from("agent_messages").insert({
            id: crypto.randomUUID(),
            thread_id: threadId,
            store_id: storeId,
            role: "assistant",
            content: resumeOutcome.finalText,
            steps: collectedSteps,
            ui_cards: collectedCards,
            metrics: resumeOutcome.metrics as unknown as Record<string, unknown>,
            status: resumeOutcome.status === "AWAITING_APPROVAL" ? "AWAITING_APPROVAL" : "done",
          })
        : Promise.resolve(),
      this.supabase.from("agent_usage_ledger").insert({
        run_id: params.runId,
        store_id: storeId,
        user_id: params.identity.userId,
        provider_id: resumeOutcome.metrics.providerId,
        model_id: resumeOutcome.metrics.modelId,
        input_tokens: resumeOutcome.metrics.inputTokens,
        cached_input_tokens: resumeOutcome.metrics.cachedTokens,
        output_tokens: resumeOutcome.metrics.outputTokens,
        reasoning_tokens: resumeOutcome.metrics.reasoningTokens,
        total_tokens: resumeOutcome.metrics.inputTokens + resumeOutcome.metrics.outputTokens,
        estimated_cost_usd: resumeOutcome.metrics.estimatedCostUsd,
        latency_ms: resumeOutcome.metrics.latencyMs,
      }),
    ]);

    if (resumeOutcome.status !== "AWAITING_APPROVAL") {
      bus.markClosed(params.runId);
    }

    return {
      approvalId: String(approval.id),
      toolResult: (execOutcome.envelope.data || {}) as Record<string, unknown>,
      undoAuditId: execOutcome.envelope.undoAuditId,
      finalText: resumeOutcome.finalText,
      status: resumeOutcome.status,
    };
  }

  async rejectApproval(params: {
    runId: string;
    approvalId?: string;
    identity: AgentIdentity;
    reason?: string;
    bus?: AgentStreamBus;
  }): Promise<{ approvalId: string; status: string }> {
    const approval = await this.loadAndAuthorizeApproval(params);
    const note = params.reason?.trim() || "Rejected by user.";

    await this.supabase
      .from("agent_approvals")
      .update({
        status: "REJECTED",
        decided_by: params.identity.userId,
        decision_note: note,
        decided_at: new Date().toISOString(),
      })
      .eq("id", approval.id);

    await this.supabase
      .from("agent_runs")
      .update({
        status: "CANCELLED",
        pending_approval_json: null,
        final_reply: `Action cancelled: ${note}`,
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", params.runId);

    const bus = params.bus || new AgentStreamBus(this.supabase);
    const storeId = approval.store_id ? String(approval.store_id) : null;
    await bus.emit(params.runId, storeId, {
      type: "run.completed",
      runId: params.runId,
      threadId: String(approval.thread_id || ""),
      finalText: `Cancelled "${String(approval.title)}": ${note}`,
    });
    bus.markClosed(params.runId);

    return { approvalId: String(approval.id), status: "REJECTED" };
  }

  /**
   * 1-Click Rollback for Tier 1/2 audited mutations using saved `before_snapshot`.
   */
  async undoAuditLog(params: {
    auditId: string;
    identity: AgentIdentity;
  }): Promise<{ success: boolean; summary: string; rollbackAuditId?: string }> {
    const { data: audit, error } = await this.supabase
      .from("agent_audit_logs")
      .select("*")
      .eq("id", params.auditId)
      .maybeSingle();

    if (error || !audit) {
      throw new ApprovalError("Audit record not found.", 404);
    }

    if (
      audit.role_mode === "FOUNDER_OWNER" &&
      params.identity.roleMode !== "FOUNDER_OWNER"
    ) {
      throw new ApprovalError("Forbidden: only Founder Owner can rollback founder actions.", 403);
    }

    assertStoreIsolation(params.identity, audit.store_id ? String(audit.store_id) : undefined);

    if (audit.rollback_status === "ROLLED_BACK") {
      throw new ApprovalError("This action has already been rolled back.", 409);
    }
    if (audit.rollback_status !== "AVAILABLE" || !audit.before_snapshot) {
      throw new ApprovalError("This action does not support automatic rollback.", 400);
    }

    const tool = this.registry.getTool(String(audit.tool_name));
    if (!tool?.applyRollback) {
      throw new ApprovalError(`Rollback handler unavailable for ${String(audit.tool_name)}.`, 400);
    }

    const toolCtx: ToolExecutionContext = {
      identity: params.identity,
      storeId: audit.store_id ? String(audit.store_id) : params.identity.storeId,
      supabase: this.supabase,
      runId: String(audit.run_id || crypto.randomUUID()),
      callId: `undo-${audit.id}`,
      idempotencyKey: `undo:${audit.id}`,
      executionMode: "auto",
      activePacks: new Set([tool.pack]),
    };

    const res = await tool.applyRollback(
      toolCtx,
      audit.before_snapshot as RollbackSnapshot,
      (audit.args_json as Record<string, unknown>) || {},
      (audit.after_snapshot as Record<string, unknown>) || {}
    );

    if (!res.success) {
      await this.supabase
        .from("agent_audit_logs")
        .update({ rollback_status: "FAILED" })
        .eq("id", audit.id);
      throw new ApprovalError(res.error || res.summary, 500);
    }

    const now = new Date().toISOString();
    await this.supabase
      .from("agent_audit_logs")
      .update({
        rollback_status: "ROLLED_BACK",
        rolled_back_at: now,
        rolled_back_by: params.identity.userId,
      })
      .eq("id", audit.id);

    const { data: rollbackLog } = await this.supabase
      .from("agent_audit_logs")
      .insert({
        run_id: audit.run_id,
        store_id: audit.store_id,
        actor_user_id: params.identity.userId,
        actor_email: params.identity.userEmail,
        role_mode: params.identity.roleMode,
        tool_name: `${String(audit.tool_name)}.undo`,
        risk_tier: audit.risk_tier,
        idempotency_key: `undo:${audit.id}:${now}`,
        action_summary: res.summary,
        args_json: { targetAuditId: audit.id },
        before_snapshot: audit.after_snapshot,
        after_snapshot: audit.before_snapshot,
        rollback_status: "NONE",
      })
      .select("id")
      .maybeSingle();

    return {
      success: true,
      summary: res.summary,
      rollbackAuditId: rollbackLog?.id ? String(rollbackLog.id) : undefined,
    };
  }
}
