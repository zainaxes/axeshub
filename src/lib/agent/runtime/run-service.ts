import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AgentStreamBus } from "@/lib/agent/events/stream-bus";
import { ApprovalManager } from "@/lib/agent/hitl/approval-manager";
import { OrchestratorEngine } from "@/lib/agent/orchestrator/engine";
import { routeAgentRequest } from "@/lib/agent/orchestrator/router";
import type { ConversationTurnRecord } from "@/lib/agent/context/compactor";
import type {
  AgentIdentity,
  ExecutionMode,
  ModelTier,
  ProviderId,
  RunMetrics,
  TypedStreamEvent,
} from "@/lib/agent/types";

export interface StartRunInput {
  identity: AgentIdentity;
  supabase: SupabaseClient;
  threadId?: string;
  message: string;
  executionMode?: ExecutionMode;
  providerId?: ProviderId;
  modelId?: string | null;
  forceTier?: ModelTier | null;
  currentRoute?: string | null;
  mentions?: Array<{ kind: string; id: string; label: string }>;
  attachments?: Array<{ id?: string; name: string; mimeType: string; extractedText?: string }>;
  extraPageContext?: Record<string, unknown> | null;
  customStepStreamer?: Parameters<OrchestratorEngine["run"]>[0]["customStepStreamer"];
}

export class AgentRunService {
  constructor(private supabase: SupabaseClient) {}

  async ensureThread(params: {
    identity: AgentIdentity;
    threadId?: string;
    titleSeed: string;
    mode: ExecutionMode;
    modelId: string;
    modelTier: ModelTier;
  }): Promise<string> {
    if (params.threadId) {
      const { data: existing } = await this.supabase
        .from("agent_threads")
        .select("id, store_id, role_mode, customer_id, user_id")
        .eq("id", params.threadId)
        .maybeSingle();

      if (existing) {
        if (
          params.identity.roleMode !== "FOUNDER_OWNER" &&
          existing.store_id !== params.identity.storeId
        ) {
          throw new Error("Forbidden: thread belongs to another store.");
        }
        if (
          params.identity.roleMode === "PUBLIC_SHOPPER" &&
          existing.customer_id &&
          existing.customer_id !== params.identity.customerId
        ) {
          throw new Error("Forbidden: thread belongs to another customer.");
        }
        return String(existing.id);
      }
    }

    const { data, error } = await this.supabase
      .from("agent_threads")
      .insert({
        store_id:
          params.identity.roleMode === "FOUNDER_OWNER" && !params.identity.storeId
            ? null
            : params.identity.storeId,
        user_id: params.identity.userId,
        customer_id: params.identity.customerId,
        role_mode: params.identity.roleMode,
        title: params.titleSeed.slice(0, 80) || "New conversation",
        mode: params.mode,
        model_id: params.modelId,
        model_tier: params.modelTier,
        context_scope: params.identity.roleMode === "FOUNDER_OWNER" ? "founder" : "store",
      })
      .select("id")
      .single();

    if (error || !data) {
      throw new Error(error?.message || "Failed creating agent thread.");
    }
    return String(data.id);
  }

  async loadHistory(threadId: string): Promise<ConversationTurnRecord[]> {
    const { data } = await this.supabase
      .from("agent_messages")
      .select("id, role, content, cleared_summary, tool_calls, created_at")
      .eq("thread_id", threadId)
      .order("created_at", { ascending: true })
      .limit(40);

    return (data || []).map((row: Record<string, unknown>) => ({
      id: String(row.id),
      role: (row.role === "assistant" || row.role === "system" ? row.role : "user") as
        | "user"
        | "assistant"
        | "system",
      content: String(row.content || ""),
      clearedSummary: row.cleared_summary ? String(row.cleared_summary) : null,
      rawToolPayload:
        Array.isArray(row.tool_calls) && row.tool_calls.length > 0 ? row.tool_calls : undefined,
      createdAt: String(row.created_at || ""),
    }));
  }

  async loadRelevantMemories(identity: AgentIdentity): Promise<
    Array<{ key: string; title: string; content: string }>
  > {
    if (identity.roleMode === "PUBLIC_SHOPPER") return [];
    let query = this.supabase
      .from("agent_memories")
      .select("memory_key, title, value_json")
      .eq("is_active", true)
      .order("priority", { ascending: false })
      .order("updated_at", { ascending: false })
      .limit(6);

    if (identity.roleMode === "FOUNDER_OWNER") {
      query = identity.storeId
        ? query.or(`store_id.eq.${identity.storeId},store_id.is.null`)
        : query.is("store_id", null);
    } else if (identity.storeId) {
      query = query.eq("store_id", identity.storeId);
    } else {
      return [];
    }

    const { data } = await query;
    return (data || []).map((row: Record<string, unknown>) => {
      const val = (row.value_json as Record<string, unknown>) || {};
      return {
        key: String(row.memory_key || ""),
        title: String(row.title || row.memory_key || "Memory"),
        content: String(val.content || JSON.stringify(val)),
      };
    });
  }

  async executeRun(
    input: StartRunInput,
    options: { onEvent?: (ev: TypedStreamEvent) => void } = {}
  ): Promise<{
    runId: string;
    threadId: string;
    status: string;
    finalText: string;
    metrics: RunMetrics;
    approvalId?: string;
    events: TypedStreamEvent[];
  }> {
    const mode: ExecutionMode = input.executionMode || "auto";
    let effectiveMessage = input.message;
    let routing = routeAgentRequest({
      message: effectiveMessage,
      identity: input.identity,
      currentRoute: input.currentRoute,
      forceTier: input.forceTier,
      hasAttachments: Boolean(input.attachments && input.attachments.length > 0),
    });

    // Resolve saved custom Playbook triggers (e.g. `/weekly-margin`) when not handled by Tier 0
    const trimmedCmd = effectiveMessage.trim().split(/\s+/)[0]?.toLowerCase() || "";
    if (
      routing.tier !== "tier0" &&
      trimmedCmd.startsWith("/") &&
      input.identity.roleMode !== "PUBLIC_SHOPPER"
    ) {
      let pbQuery = this.supabase
        .from("agent_memories")
        .select("title, value_json")
        .eq("scope", "playbook")
        .eq("is_active", true)
        .eq("trigger_slash", trimmedCmd)
        .limit(1);

      pbQuery =
        input.identity.roleMode === "FOUNDER_OWNER"
          ? input.identity.storeId
            ? pbQuery.or(`store_id.eq.${input.identity.storeId},store_id.is.null`)
            : pbQuery.is("store_id", null)
          : pbQuery.eq("store_id", input.identity.storeId!);

      const { data: customPb } = await pbQuery.maybeSingle();
      if (customPb?.value_json) {
        const val = customPb.value_json as { content?: string };
        if (val.content) {
          const restArgs = effectiveMessage.trim().slice(trimmedCmd.length).trim();
          effectiveMessage = `[Execute Playbook: ${String(customPb.title || trimmedCmd)}]\n${val.content}${
            restArgs ? `\nParameters: ${restArgs}` : ""
          }`;
          routing = routeAgentRequest({
            message: effectiveMessage,
            identity: input.identity,
            currentRoute: input.currentRoute,
            forceTier: input.forceTier,
            hasAttachments: Boolean(input.attachments && input.attachments.length > 0),
          });
        }
      }
    }

    const threadId = await this.ensureThread({
      identity: input.identity,
      threadId: input.threadId,
      titleSeed: input.message,
      mode,
      modelId: input.modelId || "gemini-3-flash-preview",
      modelTier: routing.tier,
    });

    const storeId =
      input.identity.roleMode === "FOUNDER_OWNER" && !input.identity.storeId
        ? null
        : input.identity.storeId;

    // Save user message
    await this.supabase.from("agent_messages").insert({
      thread_id: threadId,
      store_id: storeId,
      role: "user",
      content: input.message,
      attachments: input.attachments || [],
      status: "done",
    });

    // Create durable run record
    const { data: runRow, error: runErr } = await this.supabase
      .from("agent_runs")
      .insert({
        store_id: storeId,
        thread_id: threadId,
        user_id: input.identity.userId,
        role_mode: input.identity.roleMode,
        provider_id: input.providerId || "google",
        model_id: input.modelId || "gemini-3-flash-preview",
        model_tier: routing.tier,
        mode,
        status: "RUNNING",
        goal: input.message.slice(0, 500),
      })
      .select("id")
      .single();

    if (runErr || !runRow) {
      throw new Error(runErr?.message || "Failed creating agent_runs record.");
    }

    const runId = String(runRow.id);
    const bus = new AgentStreamBus(this.supabase);
    const abortController = bus.registerRun(runId);
    const approvalMgr = new ApprovalManager(this.supabase);

    const history = await this.loadHistory(threadId);
    // Exclude the just-inserted user message from history since Engine appends current user turn with dynamic context
    const priorHistory = history.slice(0, Math.max(0, history.length - 1));
    const founderMemories = await this.loadRelevantMemories(input.identity);

    const emittedEvents: TypedStreamEvent[] = [];
    const collectedSteps: Array<Record<string, unknown>> = [];
    const collectedCards: Array<Record<string, unknown>> = [];

    const engine = new OrchestratorEngine();

    let outcome;
    try {
      outcome = await engine.run({
        runId,
        threadId,
        identity: input.identity,
        supabase: this.supabase,
        message: effectiveMessage,
        history: priorHistory,
        executionMode: mode,
        preferredProvider: input.providerId,
        preferredModelId: input.modelId,
        forceTier: input.forceTier,
        currentRoute: input.currentRoute,
        mentions: input.mentions,
        founderMemories,
        extraPageContext: input.extraPageContext,
        attachments: input.attachments,
        abortSignal: abortController.signal,
        customStepStreamer: input.customStepStreamer,
        onPersistApproval: async (pending) =>
          approvalMgr.createPendingApproval({
            runId,
            threadId,
            identity: input.identity,
            ...pending,
          }),
        onEvent: async (rawEv) => {
          const ev = await bus.emit(runId, storeId, rawEv);
          emittedEvents.push(ev);
          if (ev.type === "status.step") {
            const idx = collectedSteps.findIndex((s) => s.id === ev.stepId);
            const nextStep = {
              id: ev.stepId,
              label: ev.label,
              state: ev.state,
              durationMs: ev.durationMs,
            };
            if (idx >= 0) {
              collectedSteps[idx] = nextStep;
            } else {
              collectedSteps.push(nextStep);
            }
          } else if (ev.type === "tool.result" && ev.uiComponentType) {
            collectedCards.push({
              callId: ev.callId,
              toolName: ev.toolName,
              uiComponentType: ev.uiComponentType,
              uiPayload: ev.uiPayload,
              undoSnapshotId: ev.undoSnapshotId,
              deepLink: ev.deepLink,
            });
          } else if (ev.type === "approval.required") {
            collectedCards.push({
              callId: ev.callId,
              toolName: ev.toolName,
              uiComponentType: "approval_card",
              uiPayload: {
                approvalId: ev.approvalId,
                runId: ev.runId,
                riskTier: ev.riskTier,
                title: ev.title,
                description: ev.description,
                diff: ev.diff,
                expiresAt: ev.expiresAt,
              },
            });
          }
          options.onEvent?.(ev);
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Orchestrator execution failed.";
      const errEv = await bus.emit(runId, storeId, {
        type: "run.error",
        code: "ORCHESTRATOR_ERROR",
        message: msg,
      });
      emittedEvents.push(errEv);
      options.onEvent?.(errEv);

      await this.supabase
        .from("agent_runs")
        .update({
          status: "FAILED",
          error_message: msg,
          completed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", runId);

      bus.markClosed(runId);
      throw err;
    }

    // Update run & persist assistant message
    await Promise.all([
      this.supabase
        .from("agent_runs")
        .update({
          status: outcome.status,
          final_reply: outcome.finalText,
          token_usage: outcome.metrics as unknown as Record<string, unknown>,
          completed_at: outcome.status === "COMPLETED" ? new Date().toISOString() : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", runId),
      this.supabase.from("agent_messages").insert({
        id: crypto.randomUUID(),
        thread_id: threadId,
        store_id: storeId,
        role: "assistant",
        content: outcome.finalText,
        steps: collectedSteps,
        ui_cards: collectedCards,
        metrics: outcome.metrics as unknown as Record<string, unknown>,
        status: outcome.status === "AWAITING_APPROVAL" ? "AWAITING_APPROVAL" : "done",
      }),
      this.supabase
        .from("agent_threads")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", threadId),
      this.supabase.from("agent_usage_ledger").insert({
        run_id: runId,
        store_id: storeId,
        user_id: input.identity.userId,
        provider_id: outcome.metrics.providerId,
        model_id: outcome.metrics.modelId,
        input_tokens: outcome.metrics.inputTokens,
        cached_input_tokens: outcome.metrics.cachedTokens,
        output_tokens: outcome.metrics.outputTokens,
        reasoning_tokens: outcome.metrics.reasoningTokens,
        total_tokens: outcome.metrics.inputTokens + outcome.metrics.outputTokens,
        estimated_cost_usd: outcome.metrics.estimatedCostUsd,
        latency_ms: outcome.metrics.latencyMs,
      }),
    ]);

    if (outcome.status !== "AWAITING_APPROVAL") {
      bus.markClosed(runId);
    }

    return {
      runId,
      threadId,
      status: outcome.status,
      finalText: outcome.finalText,
      metrics: outcome.metrics,
      approvalId: outcome.approvalId,
      events: emittedEvents,
    };
  }
}
