import crypto from "node:crypto";
import type { ModelMessage } from "ai";
import type { SupabaseClient } from "@supabase/supabase-js";
import { axesToolRegistry } from "@/lib/agent/tools";
import { ToolRegistry } from "@/lib/agent/tools/registry";
import {
  buildTrailingDynamicContext,
  getImmutableSystemPrefix,
} from "@/lib/agent/context/prompt-builder";
import {
  compactConversationHistory,
  type ConversationTurnRecord,
} from "@/lib/agent/context/compactor";
import {
  resolveRuntimeModelFromVault,
  streamModelStep,
  type ResolvedModelRuntime,
} from "@/lib/agent/providers/adapter";
import { redactSecrets } from "@/lib/agent/auth/rbac";
import { CircuitBreaker } from "./circuit-breaker";
import { routeAgentRequest } from "./router";
import type {
  AgentIdentity,
  DryRunDiff,
  ExecutionMode,
  ModelTier,
  ProviderId,
  RunMetrics,
  RunStatus,
  ToolExecutionContext,
  ToolPackId,
  TypedStreamEventInput,
} from "@/lib/agent/types";

export interface OrchestratorRunRequest {
  runId: string;
  threadId: string;
  identity: AgentIdentity;
  supabase: SupabaseClient;
  message: string;
  history: ConversationTurnRecord[];
  executionMode: ExecutionMode;
  preferredProvider?: ProviderId;
  preferredModelId?: string | null;
  forceTier?: ModelTier | null;
  currentRoute?: string | null;
  mentions?: Array<{ kind: string; id: string; label: string }>;
  founderMemories?: Array<{ key: string; title: string; content: string }>;
  extraPageContext?: Record<string, unknown> | null;
  attachments?: Array<{ name: string; mimeType: string; extractedText?: string }>;
  registry?: ToolRegistry;
  abortSignal?: AbortSignal;
  customStepStreamer?: (params: {
    system: string;
    messages: ModelMessage[];
    tools: ReturnType<ToolRegistry["getVisibleTools"]>;
    onTextDelta: (delta: string) => Promise<void>;
  }) => Promise<{
    text: string;
    toolCalls: Array<{ toolCallId: string; toolName: string; input: Record<string, unknown> }>;
    metrics: RunMetrics;
  }>;
  onPersistApproval?: (pending: {
    callId: string;
    toolName: string;
    riskTier: 0 | 1 | 2 | 3;
    args: Record<string, unknown>;
    diff: DryRunDiff;
    idempotencyKey: string;
    stateSnapshot: Record<string, unknown>;
  }) => Promise<{ approvalId: string; expiresAt: string }>;
  onEvent: (event: TypedStreamEventInput) => Promise<void> | void;
}

export interface OrchestratorResumeRequest {
  runId: string;
  threadId: string;
  identity: AgentIdentity;
  supabase: SupabaseClient;
  executionMode: ExecutionMode;
  preferredProvider?: ProviderId;
  preferredModelId?: string | null;
  modelTier?: Exclude<ModelTier, "tier0">;
  stateSnapshot: {
    messages: ModelMessage[];
    activePacks: ToolPackId[];
    pendingCall: { toolCallId: string; toolName: string; input: Record<string, unknown> };
    accumulatedText?: string;
    metrics?: RunMetrics;
  };
  toolOutcome: Record<string, unknown>;
  registry?: ToolRegistry;
  abortSignal?: AbortSignal;
  customStepStreamer?: OrchestratorRunRequest["customStepStreamer"];
  onPersistApproval?: OrchestratorRunRequest["onPersistApproval"];
  onEvent: OrchestratorRunRequest["onEvent"];
}

export interface OrchestratorRunOutcome {
  status: RunStatus;
  finalText: string;
  metrics: RunMetrics;
  approvalId?: string;
}

export class OrchestratorEngine {
  async run(req: OrchestratorRunRequest): Promise<OrchestratorRunOutcome> {
    const registry = req.registry || axesToolRegistry;
    const startMs = Date.now();
    const messageId = crypto.randomUUID();

    const routing = routeAgentRequest({
      message: req.message,
      identity: req.identity,
      currentRoute: req.currentRoute,
      forceTier: req.forceTier,
      hasAttachments: Boolean(req.attachments && req.attachments.length > 0),
    });

    const activePacks = new Set<ToolPackId>(routing.initialPacks);

    // Tier 0 deterministic fast-path (0 LLM tokens)
    if (routing.tier === "tier0" && routing.tier0Match) {
      const match = routing.tier0Match;
      await req.onEvent({
        type: "run.started",
        runId: req.runId,
        threadId: req.threadId,
        mode: req.identity.roleMode,
        modelTier: "tier0",
        providerId: "deterministic",
        modelId: "tier0-fastpath",
      });

      const zeroMetrics: RunMetrics = {
        inputTokens: 0,
        cachedTokens: 0,
        outputTokens: 0,
        reasoningTokens: 0,
        latencyMs: Math.max(1, Date.now() - startMs),
        estimatedCostUsd: 0,
        cacheHitRatio: 1,
        modelTier: "tier0",
        providerId: "deterministic",
        modelId: "tier0-fastpath",
      };

      if (match.staticReply) {
        await req.onEvent({ type: "text.delta", messageId, delta: match.staticReply });
        await req.onEvent({ type: "run.metrics", metrics: zeroMetrics });
        await req.onEvent({
          type: "run.completed",
          runId: req.runId,
          threadId: req.threadId,
          finalText: match.staticReply,
        });
        return { status: "COMPLETED", finalText: match.staticReply, metrics: zeroMetrics };
      }

      if (match.toolName) {
        const callId = `t0-${crypto.randomUUID().slice(0, 8)}`;
        const stepId = `step-${callId}`;
        await req.onEvent({
          type: "status.step",
          stepId,
          label: `Running ${match.command}`,
          state: "running",
        });
        await req.onEvent({
          type: "tool.call",
          callId,
          toolName: match.toolName,
          argsSummary: JSON.stringify(match.args),
          riskTier: 0,
        });

        const toolCtx: ToolExecutionContext = {
          identity: req.identity,
          storeId: req.identity.storeId,
          supabase: req.supabase,
          runId: req.runId,
          callId,
          idempotencyKey: `${req.runId}:${callId}`,
          executionMode: req.executionMode,
          activePacks,
        };

        const execRes = await registry.executeTool(toolCtx, match.toolName, match.args);
        const durationMs = Math.max(1, Date.now() - startMs);

        if (execRes.status === "executed") {
          await req.onEvent({
            type: "status.step",
            stepId,
            label: `Completed ${match.command}`,
            state: "done",
            durationMs,
          });
          await req.onEvent({
            type: "tool.result",
            callId,
            toolName: match.toolName,
            success: execRes.envelope.success,
            summary: execRes.envelope.summary,
            uiComponentType: execRes.envelope.uiComponentType,
            uiPayload: execRes.envelope.uiPayload,
            undoSnapshotId: execRes.envelope.undoAuditId,
            deepLink: execRes.envelope.deepLink,
          });

          const reply = execRes.envelope.summary;
          await req.onEvent({ type: "text.delta", messageId, delta: reply });
          zeroMetrics.latencyMs = durationMs;
          await req.onEvent({ type: "run.metrics", metrics: zeroMetrics });
          await req.onEvent({
            type: "run.completed",
            runId: req.runId,
            threadId: req.threadId,
            finalText: reply,
          });
          return { status: "COMPLETED", finalText: reply, metrics: zeroMetrics };
        }
      }
    }

    const modelTier: Exclude<ModelTier, "tier0"> =
      routing.tier === "tier2" ? "tier2" : "tier1";

    const compaction = compactConversationHistory(req.history);
    const attachmentAppendix =
      req.attachments && req.attachments.length > 0
        ? "\n\n" +
          req.attachments
            .map(
              (a) =>
                `[Attachment: ${a.name} (${a.mimeType})]\n${a.extractedText || "(binary image)"}`
            )
            .join("\n")
        : "";

    const dynamicTail = buildTrailingDynamicContext({
      identity: req.identity,
      currentRoute: req.currentRoute,
      activePacks,
      sessionStateSummary: compaction.sessionStateBlock,
      mentions: req.mentions,
      founderMemories: req.founderMemories,
      extraPageContext: req.extraPageContext,
    });

    const messages: ModelMessage[] = [
      ...compaction.compactedMessages,
      {
        role: "user",
        content: `${req.message}${attachmentAppendix}\n\n${dynamicTail}`,
      },
    ];

    return this.executeLoop({
      runId: req.runId,
      threadId: req.threadId,
      identity: req.identity,
      supabase: req.supabase,
      executionMode: req.executionMode,
      preferredProvider: req.preferredProvider,
      preferredModelId: req.preferredModelId,
      modelTier,
      messages,
      activePacks,
      initialText: "",
      initialMetrics: undefined,
      registry,
      abortSignal: req.abortSignal,
      customStepStreamer: req.customStepStreamer,
      onPersistApproval: req.onPersistApproval,
      onEvent: req.onEvent,
      startMs,
      emitStartEvent: true,
    });
  }

  async resume(req: OrchestratorResumeRequest): Promise<OrchestratorRunOutcome> {
    const startMs = Date.now();
    const activePacks = new Set<ToolPackId>(req.stateSnapshot.activePacks || ["core"]);
    const messages: ModelMessage[] = [...(req.stateSnapshot.messages || [])];

    messages.push({
      role: "tool",
      content: [
        {
          type: "tool-result",
          toolCallId: req.stateSnapshot.pendingCall.toolCallId,
          toolName: req.stateSnapshot.pendingCall.toolName,
          output: { type: "text", value: JSON.stringify(req.toolOutcome) },
        },
      ],
    });

    return this.executeLoop({
      runId: req.runId,
      threadId: req.threadId,
      identity: req.identity,
      supabase: req.supabase,
      executionMode: req.executionMode,
      preferredProvider: req.preferredProvider,
      preferredModelId: req.preferredModelId,
      modelTier: req.modelTier || "tier1",
      messages,
      activePacks,
      initialText: req.stateSnapshot.accumulatedText || "",
      initialMetrics: req.stateSnapshot.metrics,
      registry: req.registry || axesToolRegistry,
      abortSignal: req.abortSignal,
      customStepStreamer: req.customStepStreamer,
      onPersistApproval: req.onPersistApproval,
      onEvent: req.onEvent,
      startMs,
      emitStartEvent: false,
    });
  }

  private async executeLoop(params: {
    runId: string;
    threadId: string;
    identity: AgentIdentity;
    supabase: SupabaseClient;
    executionMode: ExecutionMode;
    preferredProvider?: ProviderId;
    preferredModelId?: string | null;
    modelTier: Exclude<ModelTier, "tier0">;
    messages: ModelMessage[];
    activePacks: Set<ToolPackId>;
    initialText: string;
    initialMetrics?: RunMetrics;
    registry: ToolRegistry;
    abortSignal?: AbortSignal;
    customStepStreamer?: OrchestratorRunRequest["customStepStreamer"];
    onPersistApproval?: OrchestratorRunRequest["onPersistApproval"];
    onEvent: OrchestratorRunRequest["onEvent"];
    startMs: number;
    emitStartEvent: boolean;
  }): Promise<OrchestratorRunOutcome> {
    const breaker = new CircuitBreaker(params.identity.roleMode);
    const messageId = crypto.randomUUID();

    let runtime: ResolvedModelRuntime | null = null;
    if (!params.customStepStreamer) {
      runtime = await resolveRuntimeModelFromVault({
        supabase: params.supabase,
        identity: params.identity,
        preferredProvider: params.preferredProvider,
        preferredModelId: params.preferredModelId,
        tier: params.modelTier,
      });
    }

    if (params.emitStartEvent) {
      await params.onEvent({
        type: "run.started",
        runId: params.runId,
        threadId: params.threadId,
        mode: params.identity.roleMode,
        modelTier: params.modelTier,
        providerId: runtime?.providerId || params.preferredProvider || "google",
        modelId: runtime?.modelEntry.id || params.preferredModelId || "custom-test-model",
      });
    }

    const immutableSystemPrefix = getImmutableSystemPrefix(params.identity.roleMode);
    const aggregateMetrics: RunMetrics = params.initialMetrics
      ? { ...params.initialMetrics }
      : {
          inputTokens: 0,
          cachedTokens: 0,
          outputTokens: 0,
          reasoningTokens: 0,
          latencyMs: 0,
          estimatedCostUsd: 0,
          cacheHitRatio: 0,
          modelTier: params.modelTier,
          providerId: runtime?.providerId || params.preferredProvider || "google",
          modelId: runtime?.modelEntry.id || params.preferredModelId || "custom-test-model",
        };

    let accumulatedText = params.initialText;
    const messages = params.messages;

    while (true) {
      if (params.abortSignal?.aborted) {
        await params.onEvent({
          type: "run.error",
          code: "ABORTED",
          message: "Run aborted by user.",
        });
        return {
          status: "CANCELLED",
          finalText: accumulatedText || "Run stopped.",
          metrics: aggregateMetrics,
        };
      }

      const stepCheck = breaker.recordStepAndCheck();
      if (stepCheck.tripped) {
        await params.onEvent({
          type: "run.paused",
          runId: params.runId,
          reason: "CIRCUIT_BREAKER",
        });
        return {
          status: "PAUSED",
          finalText: `${accumulatedText}\n\n${stepCheck.reason || "Step limit reached."}`.trim(),
          metrics: aggregateMetrics,
        };
      }

      const visibleTools = params.registry.getVisibleTools(
        params.identity,
        params.activePacks
      );
      let stepRes;
      try {
        stepRes = params.customStepStreamer
          ? await params.customStepStreamer({
              system: immutableSystemPrefix,
              messages,
              tools: visibleTools,
              onTextDelta: async (delta) => {
                accumulatedText += delta;
                await params.onEvent({ type: "text.delta", messageId, delta });
              },
            })
          : await streamModelStep({
              runtime: runtime!,
              system: immutableSystemPrefix,
              messages,
              tools: visibleTools,
              abortSignal: params.abortSignal,
              onTextDelta: async (delta) => {
                accumulatedText += delta;
                await params.onEvent({ type: "text.delta", messageId, delta });
              },
            });
      } catch (err) {
        if (
          params.abortSignal?.aborted ||
          (err instanceof Error && err.name === "AbortError")
        ) {
          await params.onEvent({
            type: "run.error",
            code: "ABORTED",
            message: "Run aborted by user.",
          });
          return {
            status: "CANCELLED",
            finalText: accumulatedText || "Run stopped.",
            metrics: aggregateMetrics,
          };
        }
        throw err;
      }

      aggregateMetrics.inputTokens += stepRes.metrics.inputTokens;
      aggregateMetrics.cachedTokens += stepRes.metrics.cachedTokens;
      aggregateMetrics.outputTokens += stepRes.metrics.outputTokens;
      aggregateMetrics.reasoningTokens += stepRes.metrics.reasoningTokens;
      aggregateMetrics.estimatedCostUsd += stepRes.metrics.estimatedCostUsd;
      aggregateMetrics.latencyMs = Math.max(1, Date.now() - params.startMs);
      aggregateMetrics.cacheHitRatio =
        aggregateMetrics.inputTokens > 0
          ? Math.round((aggregateMetrics.cachedTokens / aggregateMetrics.inputTokens) * 1000) /
            1000
          : 0;

      const budgetCheck = breaker.recordUsageAndCheck(
        stepRes.metrics.inputTokens + stepRes.metrics.outputTokens,
        stepRes.metrics.estimatedCostUsd
      );
      if (budgetCheck.tripped) {
        await params.onEvent({ type: "run.metrics", metrics: aggregateMetrics });
        await params.onEvent({
          type: "run.paused",
          runId: params.runId,
          reason: "CIRCUIT_BREAKER",
        });
        return {
          status: "PAUSED",
          finalText: `${accumulatedText}\n\n${budgetCheck.reason || "Budget limit reached."}`.trim(),
          metrics: aggregateMetrics,
        };
      }

      if (stepRes.toolCalls.length === 0) {
        break;
      }

      const assistantParts: Array<
        | { type: "text"; text: string }
        | {
            type: "tool-call";
            toolCallId: string;
            toolName: string;
            input: Record<string, unknown>;
          }
      > = [];
      if (stepRes.text) {
        assistantParts.push({ type: "text", text: stepRes.text });
      }
      for (const tc of stepRes.toolCalls) {
        assistantParts.push({
          type: "tool-call",
          toolCallId: tc.toolCallId,
          toolName: tc.toolName,
          input: tc.input,
        });
      }
      messages.push({ role: "assistant", content: assistantParts });

      const toolResultsForModel: Array<{
        type: "tool-result";
        toolCallId: string;
        toolName: string;
        output: { type: "text"; value: string };
      }> = [];

      for (const tc of stepRes.toolCalls) {
        const loopCheck = breaker.recordToolCallAndCheck(tc.toolName, tc.input);
        if (loopCheck.tripped) {
          await params.onEvent({ type: "run.metrics", metrics: aggregateMetrics });
          await params.onEvent({
            type: "run.paused",
            runId: params.runId,
            reason: "CIRCUIT_BREAKER",
          });
          return {
            status: "PAUSED",
            finalText:
              accumulatedText ||
              loopCheck.reason ||
              "Halted duplicate tool loop for your safety.",
            metrics: aggregateMetrics,
          };
        }

        const toolDef = params.registry.getTool(tc.toolName);
        const riskTier = toolDef?.riskTier ?? 2;
        const stepId = `step-${tc.toolCallId}`;

        await params.onEvent({
          type: "status.step",
          stepId,
          label: `Running ${tc.toolName}`,
          state: "running",
        });
        await params.onEvent({
          type: "tool.call",
          callId: tc.toolCallId,
          toolName: tc.toolName,
          argsSummary: redactSecrets(JSON.stringify(tc.input)).slice(0, 180),
          riskTier,
        });

        const t0 = Date.now();
        const toolCtx: ToolExecutionContext = {
          identity: params.identity,
          storeId: params.identity.storeId,
          supabase: params.supabase,
          runId: params.runId,
          callId: tc.toolCallId,
          idempotencyKey: `${params.runId}:${tc.toolCallId}`,
          executionMode: params.executionMode,
          activePacks: params.activePacks,
          discoverPack: (p) => params.activePacks.add(p),
        };

        const execOutcome = await params.registry.executeTool(toolCtx, tc.toolName, tc.input);
        const durationMs = Math.max(1, Date.now() - t0);

        if (execOutcome.status === "approval_required") {
          await params.onEvent({
            type: "status.step",
            stepId,
            label: `Approval required: ${execOutcome.diff.title}`,
            state: "done",
            durationMs,
          });

          const stateSnapshot = {
            messages,
            activePacks: Array.from(params.activePacks),
            pendingCall: tc,
            accumulatedText,
            metrics: aggregateMetrics,
          };

          const persisted = params.onPersistApproval
            ? await params.onPersistApproval({
                callId: tc.toolCallId,
                toolName: tc.toolName,
                riskTier: execOutcome.tool.riskTier,
                args: execOutcome.parsedArgs,
                diff: execOutcome.diff,
                idempotencyKey: `${params.runId}:${tc.toolCallId}`,
                stateSnapshot,
              })
            : {
                approvalId: crypto.randomUUID(),
                expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
              };

          await params.onEvent({
            type: "approval.required",
            approvalId: persisted.approvalId,
            runId: params.runId,
            callId: tc.toolCallId,
            toolName: tc.toolName,
            riskTier: execOutcome.tool.riskTier,
            title: execOutcome.diff.title,
            description: execOutcome.diff.description,
            diff: execOutcome.diff,
            expiresAt: persisted.expiresAt,
          });

          await params.onEvent({ type: "run.metrics", metrics: aggregateMetrics });
          await params.onEvent({
            type: "run.paused",
            runId: params.runId,
            reason: "AWAITING_APPROVAL",
            approvalId: persisted.approvalId,
          });

          return {
            status: "AWAITING_APPROVAL",
            finalText: accumulatedText || execOutcome.diff.title,
            metrics: aggregateMetrics,
            approvalId: persisted.approvalId,
          };
        }

        const env = execOutcome.envelope;
        await params.onEvent({
          type: "status.step",
          stepId,
          label: env.summary.slice(0, 120),
          state: env.success ? "done" : "error",
          durationMs,
        });
        await params.onEvent({
          type: "tool.result",
          callId: tc.toolCallId,
          toolName: tc.toolName,
          success: env.success,
          summary: env.summary,
          uiComponentType: env.uiComponentType,
          uiPayload: env.uiPayload,
          undoSnapshotId: env.undoAuditId,
          deepLink: env.deepLink,
        });

        toolResultsForModel.push({
          type: "tool-result",
          toolCallId: tc.toolCallId,
          toolName: tc.toolName,
          output: {
            type: "text",
            value: JSON.stringify({
              success: env.success,
              summary: env.summary,
              data: env.data || {},
              error: env.error,
              jitInstructions: env.jitInstructions,
            }),
          },
        });
      }

      messages.push({ role: "tool", content: toolResultsForModel });
    }

    await params.onEvent({ type: "run.metrics", metrics: aggregateMetrics });
    await params.onEvent({
      type: "run.completed",
      runId: params.runId,
      threadId: params.threadId,
      finalText: accumulatedText,
    });

    return {
      status: "COMPLETED",
      finalText: accumulatedText,
      metrics: aggregateMetrics,
    };
  }
}
