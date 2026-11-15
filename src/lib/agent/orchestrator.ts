import crypto from "crypto";
import { AgentApprovalManager } from "./approval/manager";
import { TraceAndAuditManager, redactSecrets } from "./audit/trace";
import { buildPromptContext } from "./context/manager";
import { AgentEventManager } from "./events/stream";
import { AgentExecutionEngine } from "./execution/engine";
import { CommerceKnowledgeEngine, formatKnowledgePromptDigest } from "./knowledge/retrieval";
import { AgentMemoryManager, InMemoryMemoryRepository, type MemoryRepository } from "./memory/manager";
import { advancePlanProgress, assessTaskAndPlan } from "./planner";
import type { AgentPersistenceRepository } from "./persistence/repository";
import { ProviderAdapterRegistry } from "./providers/types";
import { AgentRecoveryManager } from "./recovery/retry";
import { AgentPermissionEngine } from "./security/permissions";
import { PersistentTaskManager } from "./tasks/manager";
import type { ToolAccessCheckInput } from "./tools/registry";
import { AgentToolRegistry } from "./tools/registry";
import type {
  AgentAttachment,
  AgentExecutionMode,
  AgentProviderId,
  AgentReasoningLevel,
  AgentRole,
  AgentRunRecord,
  AgentRuntimeActor,
  AgentToolExecutionContext,
  AgentToolResult,
  CanonicalMessage,
  CanonicalMessagePart,
  ExecutedToolRecord,
  PlannedToolCall,
  RunSpendLimits,
  StoreBusinessProfile,
  ToolNamespace,
} from "./types";
import { UsageAndCostManager } from "./usage/ledger";

export interface StartRunInput {
  runId?: string;
  actor: AgentRuntimeActor;
  agentRole?: AgentRole;
  conversationId?: string | null;
  prompt: string;
  history?: CanonicalMessage[];
  attachments?: AgentAttachment[];
  providerId: AgentProviderId;
  modelId: string;
  apiKey: string;
  customBaseUrl?: string;
  mode?: AgentExecutionMode;
  reasoningLevel?: AgentReasoningLevel;
  requireHighRiskConfirmation?: boolean;
  customSystemInstructions?: string;
  activeSkillsSummary?: string;
  volatileContextBlock?: string;
  inBuilder?: boolean;
  hasMcpTools?: boolean;
  storeProfile?: StoreBusinessProfile | null;
  limits?: Partial<RunSpendLimits>;
  initialWorkingMemory?: Record<string, unknown>;
  client: any;
}

export interface ResumeRunInput {
  storeId: string;
  runId: string;
  approved: boolean;
  apiKey: string;
  customBaseUrl?: string;
  actor: AgentRuntimeActor;
  agentRole?: AgentRole;
  client: any;
  feedback?: string;
  requireHighRiskConfirmation?: boolean;
  customSystemInstructions?: string;
  activeSkillsSummary?: string;
  storeProfile?: StoreBusinessProfile | null;
}

export interface OrchestratorDeps {
  repository: AgentPersistenceRepository;
  providerRegistry: ProviderAdapterRegistry;
  toolRegistry: AgentToolRegistry;
  permissionEngine: AgentPermissionEngine;
  eventManager?: AgentEventManager;
  memoryRepository?: MemoryRepository;
  runControllers?: Map<string, AbortController>;
  accessBuilder: (actor: AgentRuntimeActor, profile?: StoreBusinessProfile | null, role?: AgentRole) => ToolAccessCheckInput;
}

const DEFAULT_LIMITS: RunSpendLimits = {
  maxIterations: 10,
  maxTokensPerRun: 250_000,
  maxCostUsdPerRun: 5.0,
  runTimeoutMs: 120_000,
};

/**
 * Core Agent Orchestrator tying together all 14 runtime subsystems:
 * Intent -> Context -> Capabilities -> Plan -> Permission Check -> Execute -> Inspect -> Adjust/Verify -> Persist.
 */
export class AgentOrchestrator {
  readonly eventManager: AgentEventManager;
  readonly taskManager: PersistentTaskManager;
  readonly executionEngine: AgentExecutionEngine;
  readonly approvalManager: AgentApprovalManager;
  readonly traceManager: TraceAndAuditManager;
  readonly recoveryManager: AgentRecoveryManager;
  readonly usageManager: UsageAndCostManager;

  constructor(private deps: OrchestratorDeps) {
    this.eventManager = deps.eventManager || new AgentEventManager();
    this.taskManager = new PersistentTaskManager(deps.repository, deps.runControllers);
    this.executionEngine = new AgentExecutionEngine({
      permissionEngine: deps.permissionEngine,
    });
    this.approvalManager = new AgentApprovalManager();
    this.traceManager = new TraceAndAuditManager(deps.repository, this.eventManager);
    this.recoveryManager = new AgentRecoveryManager();
    this.usageManager = new UsageAndCostManager(deps.repository);
  }

  async startRun(input: StartRunInput): Promise<AgentRunRecord> {
    const mode: AgentExecutionMode = input.mode || "auto";
    const reasoningLevel: AgentReasoningLevel = input.reasoningLevel || "medium";

    const role: AgentRole = input.agentRole || (input.inBuilder ? "builder" : "dashboard");

    const assessment = assessTaskAndPlan({
      prompt: input.prompt,
      mode,
      agentRole: role,
      inBuilder: input.inBuilder,
      hasMcpTools: input.hasMcpTools,
      defaultMaxIterations: input.limits?.maxIterations,
    });

    const limits: RunSpendLimits = {
      ...DEFAULT_LIMITS,
      ...input.limits,
      maxIterations: input.limits?.maxIterations ?? assessment.suggestedMaxIterations,
    };

    const initialUserParts: CanonicalMessagePart[] = [{ type: "text", text: input.prompt }];
    for (const att of input.attachments || []) {
      if (att.mimeType.startsWith("image/") && att.dataUrl?.includes(",")) {
        initialUserParts.push({
          type: "image",
          mimeType: att.mimeType,
          base64Data: att.dataUrl.split(",")[1],
        });
      } else if (att.textPreview) {
        initialUserParts.push({
          type: "text",
          text: `[Attachment: ${att.name}]\n${att.textPreview.slice(0, 8000)}`,
        });
      }
    }

    const messages: CanonicalMessage[] = [
      ...(input.history || []),
      {
        id: crypto.randomUUID(),
        role: "user",
        parts: initialUserParts,
        createdAt: new Date().toISOString(),
      },
    ];

    const now = new Date().toISOString();
    const run: AgentRunRecord = {
      id: input.runId || crypto.randomUUID(),
      storeId: input.actor.storeId,
      conversationId: input.conversationId || null,
      userId: input.actor.userId,
      providerId: input.providerId,
      modelId: input.modelId,
      mode,
      reasoningLevel,
      status: "running",
      goal: input.prompt,
      plan: assessment.initialPlan,
      checkpoint: {
        messages,
        activeNamespaces: assessment.activatedNamespaces,
        iteration: 0,
        workingFacts: {
          activatedNamespaces: assessment.activatedNamespaces,
          ...(input.storeProfile ? { storeProfile: input.storeProfile } : {}),
          ...(input.initialWorkingMemory || {}),
        },
      },
      pendingApproval: null,
      toolHistory: [],
      finalReply: "",
      cancelRequested: false,
      limits,
      iterationsUsed: 0,
      usage: {
        inputTokens: 0,
        cachedInputTokens: 0,
        cacheWriteTokens: 0,
        outputTokens: 0,
        reasoningTokens: 0,
        totalTokens: 0,
        estimatedCostUsd: 0,
      },
      startedAt: now,
      updatedAt: now,
    };

    await this.taskManager.createRun(run);
    await this.traceManager.emitTraceEvent(run.id, run.storeId, "run.started", {
      providerId: run.providerId,
      modelId: run.modelId,
      mode: run.mode,
      complexity: assessment.complexity,
      activatedNamespaces: assessment.activatedNamespaces,
    });
    await this.traceManager.emitTraceEvent(run.id, run.storeId, "plan.updated", {
      plan: run.plan,
    });

    return this.executeLoop(run, {
      actor: input.actor,
      agentRole: role,
      apiKey: input.apiKey,
      customBaseUrl: input.customBaseUrl,
      requireHighRiskConfirmation: input.requireHighRiskConfirmation ?? true,
      customSystemInstructions: input.customSystemInstructions,
      activeSkillsSummary: input.activeSkillsSummary,
      volatileContextBlock: input.volatileContextBlock,
      storeProfile: input.storeProfile,
      client: input.client,
    });
  }

  async pauseRun(storeId: string, runId: string): Promise<{ success: boolean; run: AgentRunRecord | null }> {
    const run = await this.taskManager.requestPause(storeId, runId);
    if (run) {
      await this.traceManager.emitTraceEvent(runId, storeId, "status.phase", {
        phase: "pausing",
        message: "Pause requested by user. Pausing safely at next checkpoint.",
      });
    }
    return { success: Boolean(run), run };
  }

  /**
   * Resumes a paused run (or run waiting after user approval/rejection) AND re-enters the model verification loop!
   */
  async resumeRun(input: ResumeRunInput): Promise<AgentRunRecord> {
    const existing = await this.taskManager.getRun(input.storeId, input.runId);
    if (!existing) {
      throw new Error(`Run ${input.runId} not found.`);
    }

    // Handle paused run resumption
    if (existing.status === "paused" && existing.checkpoint) {
      await this.taskManager.resumeRunExecution(existing.storeId, existing.id);
      const resumedRecord = { ...existing, status: "running" as const, pauseRequested: false };
      await this.traceManager.emitTraceEvent(existing.id, existing.storeId, "run.resumed", {
        message: input.feedback || "Resuming paused task from checkpoint.",
      });
      return this.executeLoop(resumedRecord, {
        actor: input.actor,
        apiKey: input.apiKey,
        customBaseUrl: input.customBaseUrl,
        requireHighRiskConfirmation: input.requireHighRiskConfirmation ?? true,
        customSystemInstructions: input.customSystemInstructions,
        activeSkillsSummary: input.activeSkillsSummary,
        storeProfile: input.storeProfile,
        client: input.client,
      });
    }

    if (existing.status !== "waiting_approval" || !existing.pendingApproval || !existing.checkpoint) {
      throw new Error(`Run ${input.runId} is not paused or waiting for approval.`);
    }

    if (this.approvalManager.isCheckpointExpired(existing.pendingApproval)) {
      const failed = await this.taskManager.updateRun(existing.storeId, existing.id, {
        status: "failed",
        errorMessage: "Approval checkpoint expired.",
        pendingApproval: null,
        completedAt: new Date().toISOString(),
      });
      await this.traceManager.emitTraceEvent(existing.id, existing.storeId, "run.error", {
        error: "Approval checkpoint expired.",
      });
      return failed || existing;
    }

    if (!input.approved) {
      const cancelled = await this.taskManager.updateRun(existing.storeId, existing.id, {
        status: "completed",
        finalReply: "Understood — I skipped the pending action. Tell me how you'd like to adjust the plan.",
        pendingApproval: null,
        plan: advancePlanProgress(existing.plan, {
          phase: "completed",
          detail: "Pending action declined by user",
        }),
        completedAt: new Date().toISOString(),
      });
      await this.traceManager.emitTraceEvent(existing.id, existing.storeId, "run.completed", {
        reply: cancelled?.finalReply,
      });
      return cancelled || existing;
    }

    const controller = this.taskManager.registerController(existing.id);
    const run = { ...existing, status: "running" as const, pendingApproval: null };
    await this.taskManager.updateRun(run.storeId, run.id, {
      status: "running",
      pendingApproval: null,
    });

    try {
      const batchCalls = existing.checkpoint.pendingToolCalls || existing.pendingApproval.calls;
      const execResult = await this.executeToolCallsBatch({
        run,
        calls: batchCalls,
        actor: input.actor,
        client: input.client,
        signal: controller.signal,
        workingFacts: existing.checkpoint.workingFacts,
      });

      run.toolHistory.push(...execResult.records);
      run.checkpoint = {
        ...existing.checkpoint,
        pendingToolCalls: undefined,
        messages: [...existing.checkpoint.messages, execResult.toolResultMessage],
        workingFacts: execResult.workingFacts,
        activeNamespaces: Array.from(
          new Set<ToolNamespace>([
            ...existing.checkpoint.activeNamespaces,
            ...((execResult.workingFacts.activatedNamespaces as ToolNamespace[]) || []),
          ])
        ),
      };
      run.plan = advancePlanProgress(run.plan, {
        phase: "running_tools",
        detail: `Executed ${batchCalls.map((c) => c.toolName).join(", ")}`,
      });
      await this.taskManager.updateRun(run.storeId, run.id, {
        checkpoint: run.checkpoint,
        toolHistory: run.toolHistory,
        plan: run.plan,
      });
      await this.traceManager.emitTraceEvent(run.id, run.storeId, "plan.updated", {
        plan: run.plan,
      });
    } finally {
      this.taskManager.releaseController(run.id);
    }

    // Re-enter the model loop so the agent inspects the executed results, handles follow-ups, and verifies completion!
    return this.executeLoop(run, {
      actor: input.actor,
      agentRole: input.agentRole,
      apiKey: input.apiKey,
      customBaseUrl: input.customBaseUrl,
      requireHighRiskConfirmation: input.requireHighRiskConfirmation ?? true,
      customSystemInstructions: input.customSystemInstructions,
      activeSkillsSummary: input.activeSkillsSummary,
      storeProfile: input.storeProfile,
      client: input.client,
    });
  }

  private async executeLoop(
    run: AgentRunRecord,
    cfg: {
      actor: AgentRuntimeActor;
      agentRole?: AgentRole;
      apiKey: string;
      customBaseUrl?: string;
      requireHighRiskConfirmation: boolean;
      customSystemInstructions?: string;
      activeSkillsSummary?: string;
      volatileContextBlock?: string;
      storeProfile?: StoreBusinessProfile | null;
      client: any;
    }
  ): Promise<AgentRunRecord> {
    const adapter = this.deps.providerRegistry.get(run.providerId);
    if (!adapter) {
      return this.failRun(run, `Provider adapter "${run.providerId}" is not registered.`);
    }

    const capabilities = adapter.getDefaultCapabilities(run.modelId);
    if (!capabilities.supportsToolCalling) {
      return this.failRun(
        run,
        `Selected model "${run.modelId}" does not support tool calling required by the agent runtime.`
      );
    }

    const controller = this.taskManager.registerController(run.id);
    const runTimeout = setTimeout(() => {
      controller.abort(new Error(`Run timed out after ${run.limits.runTimeoutMs}ms`));
    }, run.limits.runTimeoutMs);

    const memory = new AgentMemoryManager(
      this.deps.memoryRepository || new InMemoryMemoryRepository()
    );

    const checkpoint = run.checkpoint || {
      messages: [],
      activeNamespaces: ["core"] as ToolNamespace[],
      iteration: 0,
      workingFacts: {},
    };
    const thinkingLog: string[] = [];
    if (run.thinkingSummary) thinkingLog.push(run.thinkingSummary);

    if (cfg.storeProfile && !checkpoint.workingFacts.storeProfile) {
      checkpoint.workingFacts.storeProfile = cfg.storeProfile;
    }

    // Pre-compute compact domain knowledge digest once before loop to preserve prompt prefix cache
    const knowledgeEngine = new CommerceKnowledgeEngine();
    const knowledgeRes = knowledgeEngine.retrieve({
      query: run.goal,
      storeProfile: cfg.storeProfile,
      topK: 2,
    });
    const knowledgeDigest = formatKnowledgePromptDigest(knowledgeRes);

    try {
      while (checkpoint.iteration < run.limits.maxIterations) {
        if (await this.taskManager.isCancelRequested(run.storeId, run.id)) {
          return this.cancelRun(run);
        }

        const budgetCheck = await this.usageManager.assertWithinBudget({
          storeId: run.storeId,
          currentRunTokens: run.usage.totalTokens,
          currentRunCostUsd: run.usage.estimatedCostUsd,
          limits: run.limits,
        });
        if (!budgetCheck.ok) {
          return this.failRun(run, budgetCheck.reason);
        }

        // Check if pause was requested before starting the next turn/tool
        if (await this.taskManager.isPauseRequested(run.storeId, run.id)) {
          run.status = "paused";
          run.pauseRequested = false;
          run.checkpoint = checkpoint;
          run.thinkingSummary = thinkingLog.join("\n\n").trim() || undefined;
          run.finalReply = "Task paused at checkpoint by user request.";
          run.plan = advancePlanProgress(run.plan, { phase: "paused" as any });
          await this.taskManager.markRunPaused(run.storeId, run.id, checkpoint as any);
          await this.traceManager.emitTraceEvent(run.id, run.storeId, "run.paused", {
            checkpoint,
            iterationsUsed: run.iterationsUsed,
          });
          return run;
        }

        checkpoint.iteration += 1;
        run.iterationsUsed = checkpoint.iteration;

        await this.traceManager.emitTraceEvent(run.id, run.storeId, "status.phase", {
          phase: "reasoning",
          iteration: checkpoint.iteration,
          maxIterations: run.limits.maxIterations,
        });

        const access = this.deps.accessBuilder(cfg.actor, cfg.storeProfile, cfg.agentRole);
        const { schemas } = await this.deps.toolRegistry.getActiveSchemasForModel({
          activeNamespaces: checkpoint.activeNamespaces,
          access,
        });

        // Include tenant-scoped recalled memories into stable domain context if present
        const recalled = await memory.recall(run.storeId);
        const memorySummary =
          recalled.length > 0
            ? `VERIFIED STORE MEMORY:\n${recalled
                .slice(0, 8)
                .map((m) => `- [${m.scope}:${m.key}] ${JSON.stringify(m.value)}`)
                .join("\n")}`
            : "";

        let assembled = buildPromptContext({
          actor: cfg.actor,
          agentRole: cfg.agentRole,
          mode: run.mode,
          reasoningLevel: run.reasoningLevel,
          storeProfile: cfg.storeProfile,
          customSystemInstructions: cfg.customSystemInstructions,
          activeSkillsSummary: [cfg.activeSkillsSummary, knowledgeDigest, memorySummary]
            .filter(Boolean)
            .join("\n\n"),
          messages: checkpoint.messages,
          toolSchemas: schemas,
          volatileContextBlock:
            checkpoint.iteration === 1 ? cfg.volatileContextBlock : undefined,
          modelContextWindow: capabilities.contextWindow,
          reservedOutputTokens: Math.min(capabilities.maxOutputTokens, 8192),
        });

        if (assembled.condensation.didCondense) {
          checkpoint.messages = assembled.messages;
          await this.traceManager.emitTraceEvent(run.id, run.storeId, "context.condensed", {
            beforeTokens: assembled.condensation.estimatedTokensBefore,
            afterTokens: assembled.condensation.estimatedTokensAfter,
            compactedCount: assembled.condensation.compactedMessagesCount,
          });
        }

        const response = await this.recoveryManager.executeWithRecovery(
          () =>
            adapter.generate({
              modelId: run.modelId,
              apiKey: cfg.apiKey,
              customBaseUrl: cfg.customBaseUrl,
              staticSystemPrompt: assembled.staticSystemPrompt,
              stableDomainContext: assembled.stableDomainContext,
              messages: assembled.messages,
              tools: schemas,
              reasoningLevel: run.reasoningLevel,
              maxOutputTokens: Math.min(capabilities.maxOutputTokens, 8192),
              signal: controller.signal,
              onDelta: (delta) => {
                if (delta.thinking) {
                  void this.traceManager.emitTraceEvent(run.id, run.storeId, "thinking.delta", {
                    delta: delta.thinking,
                  });
                }
                if (delta.text) {
                  void this.traceManager.emitTraceEvent(run.id, run.storeId, "text.delta", {
                    delta: delta.text,
                  });
                }
              },
            }),
          {
            providerId: run.providerId,
            modelId: run.modelId,
            signal: controller.signal,
          },
          {
            maxAttempts: 3,
            baseDelayMs: 350,
            maxDelayMs: 4000,
            onRetry: async ({ attempt, error, delayMs }) => {
              await this.traceManager.emitTraceEvent(run.id, run.storeId, "status.phase", {
                phase: "retrying",
                attempt,
                kind: error.kind,
                delayMs,
              });
            },
            onContextOverflow: async () => {
              // Force aggressive deterministic condensation on overflow
              assembled = buildPromptContext({
                actor: cfg.actor,
                mode: run.mode,
                reasoningLevel: run.reasoningLevel,
                storeProfile: cfg.storeProfile,
                customSystemInstructions: cfg.customSystemInstructions,
                activeSkillsSummary: cfg.activeSkillsSummary,
                messages: checkpoint.messages,
                toolSchemas: schemas,
                modelContextWindow: Math.floor(capabilities.contextWindow * 0.5),
              });
              checkpoint.messages = assembled.messages;
              return assembled.condensation.didCondense;
            },
          }
        );

        // Update token & cost ledger immediately
        run.usage.inputTokens += response.usage.inputTokens;
        run.usage.cachedInputTokens += response.usage.cachedInputTokens;
        run.usage.cacheWriteTokens += response.usage.cacheWriteTokens;
        run.usage.outputTokens += response.usage.outputTokens;
        run.usage.reasoningTokens += response.usage.reasoningTokens;
        run.usage.totalTokens += response.usage.totalTokens;
        run.usage.estimatedCostUsd = Number(
          (run.usage.estimatedCostUsd + response.usage.estimatedCostUsd).toFixed(6)
        );
        await this.usageManager.recordTurnUsage({
          runId: run.id,
          storeId: run.storeId,
          userId: run.userId,
          providerId: run.providerId,
          modelId: run.modelId,
          usage: response.usage,
        });
        await this.traceManager.emitTraceEvent(run.id, run.storeId, "usage.updated", {
          turnUsage: response.usage,
          totalUsage: run.usage,
        });

        if (response.thinking) {
          thinkingLog.push(response.thinking);
        }

        // If no tool calls, verify and finish run
        if (response.toolCalls.length === 0) {
          const reply = response.text.trim() || "Completed.";
          checkpoint.messages.push({
            id: crypto.randomUUID(),
            role: "assistant",
            parts: [{ type: "text", text: reply }],
            createdAt: new Date().toISOString(),
          });

          run.status = "completed";
          run.finalReply = reply;
          run.thinkingSummary = thinkingLog.join("\n\n").trim() || undefined;
          run.checkpoint = checkpoint;
          run.plan = advancePlanProgress(run.plan, { phase: "completed" });
          run.completedAt = new Date().toISOString();

          await this.taskManager.updateRun(run.storeId, run.id, run);
          await this.traceManager.emitTraceEvent(run.id, run.storeId, "plan.updated", {
            plan: run.plan,
          });
          await this.traceManager.emitTraceEvent(run.id, run.storeId, "run.completed", {
            reply: run.finalReply,
            iterationsUsed: run.iterationsUsed,
            usage: run.usage,
          });
          return run;
        }

        // Record assistant tool_call turn in canonical history
        const assistantParts: CanonicalMessagePart[] = [];
        if (response.text) {
          thinkingLog.push(response.text);
          assistantParts.push({ type: "text", text: response.text });
        }
        for (const tc of response.toolCalls) {
          assistantParts.push({
            type: "tool_call",
            toolCallId: tc.id,
            toolName: tc.fnName,
            toolArgs: tc.args,
            thoughtSignature: tc.thoughtSignature,
          });
        }
        checkpoint.messages.push({
          id: crypto.randomUUID(),
          role: "assistant",
          parts: assistantParts,
          createdAt: new Date().toISOString(),
        });

        // Resolve tools and evaluate permissions + approval checkpoints BEFORE executing batch
        const resolvedCalls: Array<{
          call: PlannedToolCall;
          tool?: ReturnType<AgentToolRegistry["getByName"]>;
          requiresManagerOverride?: boolean;
        }> = [];

        for (const tc of response.toolCalls) {
          const tool = this.deps.toolRegistry.getByName(tc.fnName);
          let requiresManagerOverride = false;
          if (tool) {
            const pCheck = await this.deps.permissionEngine.checkToolPermission(
              tool,
              cfg.actor
            );
            requiresManagerOverride = pCheck.requiresManagerApproval;
          }
          resolvedCalls.push({
            call: {
              id: tc.id,
              toolName: tool?.name || tc.fnName,
              fnName: tc.fnName,
              args: tc.args,
              riskLevel: tool?.riskLevel || "medium",
            },
            tool,
            requiresManagerOverride,
          });
        }

        const toolCtxPreview: AgentToolExecutionContext = {
          runId: run.id,
          actor: cfg.actor,
          mode: run.mode,
          client: cfg.client,
          signal: controller.signal,
          workingMemory: checkpoint.workingFacts,
        };

        const approvalCheck = this.approvalManager.evaluateBatch({
          mode: run.mode,
          requireHighRiskConfirmation: cfg.requireHighRiskConfirmation,
          calls: resolvedCalls
            .filter((r) => Boolean(r.tool))
            .map((r) => ({
              id: r.call.id,
              tool: r.tool!,
              args: r.call.args,
              requiresManagerOverride: r.requiresManagerOverride,
            })),
          ctx: toolCtxPreview,
        });

        if (approvalCheck.needsApproval && approvalCheck.checkpoint) {
          checkpoint.pendingToolCalls = resolvedCalls.map((r) => r.call);
          run.status = "waiting_approval";
          run.pendingApproval = approvalCheck.checkpoint;
          run.checkpoint = checkpoint;
          run.thinkingSummary = thinkingLog.join("\n\n").trim() || undefined;
          run.finalReply = `Awaiting approval to run: ${approvalCheck.checkpoint.summary}`;
          run.plan = advancePlanProgress(run.plan, {
            phase: "waiting_approval",
            toolName: approvalCheck.checkpoint.calls[0]?.toolName,
            detail: approvalCheck.checkpoint.actionTitle,
          });

          await this.taskManager.updateRun(run.storeId, run.id, run);
          await this.traceManager.emitTraceEvent(run.id, run.storeId, "plan.updated", {
            plan: run.plan,
          });
          await this.traceManager.emitTraceEvent(run.id, run.storeId, "approval.required", {
            checkpoint: approvalCheck.checkpoint,
          });
          return run;
        }

        // Execute batch in parallel
        const batchOut = await this.executeToolCallsBatch({
          run,
          calls: resolvedCalls.map((r) => r.call),
          actor: cfg.actor,
          client: cfg.client,
          signal: controller.signal,
          workingFacts: checkpoint.workingFacts,
        });

        run.toolHistory.push(...batchOut.records);
        checkpoint.workingFacts = batchOut.workingFacts;
        checkpoint.activeNamespaces = Array.from(
          new Set<ToolNamespace>([
            ...checkpoint.activeNamespaces,
            ...((batchOut.workingFacts.activatedNamespaces as ToolNamespace[]) || []),
          ])
        );
        checkpoint.messages.push(batchOut.toolResultMessage);
        run.plan = advancePlanProgress(run.plan, {
          phase: "running_tools",
          toolName: resolvedCalls[0]?.call.toolName,
          detail: batchOut.records.map((r) => `${r.toolName}: ${r.success ? "ok" : "err"}`).join("; "),
        });

        await this.taskManager.updateRun(run.storeId, run.id, {
          checkpoint,
          toolHistory: run.toolHistory,
          plan: run.plan,
          iterationsUsed: run.iterationsUsed,
        });
        await this.traceManager.emitTraceEvent(run.id, run.storeId, "plan.updated", {
          plan: run.plan,
        });
      }

      // Max iterations reached cleanly without infinite loop
      const summaryReply =
        run.toolHistory.length > 0
          ? `Reached configured iteration limit (${run.limits.maxIterations}). Verified steps completed:\n` +
            run.toolHistory.map((t) => `- ${t.toolName}: ${t.message}`).join("\n")
          : `Reached configured iteration limit (${run.limits.maxIterations}).`;

      run.status = "completed";
      run.finalReply = summaryReply;
      run.thinkingSummary = thinkingLog.join("\n\n").trim() || undefined;
      run.checkpoint = checkpoint;
      run.plan = advancePlanProgress(run.plan, { phase: "completed" });
      run.completedAt = new Date().toISOString();
      await this.taskManager.updateRun(run.storeId, run.id, run);
      await this.traceManager.emitTraceEvent(run.id, run.storeId, "run.completed", {
        reply: run.finalReply,
        limitReached: true,
        usage: run.usage,
      });
      return run;
    } catch (err) {
      if (controller.signal.aborted || (await this.taskManager.isCancelRequested(run.storeId, run.id))) {
        return this.cancelRun(run);
      }
      const message = redactSecrets(err instanceof Error ? err.message : String(err));
      return this.failRun(run, message);
    } finally {
      clearTimeout(runTimeout);
      this.taskManager.releaseController(run.id);
    }
  }

  private async executeToolCallsBatch(params: {
    run: AgentRunRecord;
    calls: PlannedToolCall[];
    actor: AgentRuntimeActor;
    client: any;
    signal: AbortSignal;
    workingFacts: Record<string, unknown>;
  }): Promise<{
    records: ExecutedToolRecord[];
    toolResultMessage: CanonicalMessage;
    workingFacts: Record<string, unknown>;
  }> {
    const workingFacts = { ...params.workingFacts };
    const ctx: AgentToolExecutionContext = {
      runId: params.run.id,
      actor: params.actor,
      mode: params.run.mode,
      client: params.client,
      signal: params.signal,
      workingMemory: workingFacts,
    };

    const records: ExecutedToolRecord[] = [];
    const resultParts: CanonicalMessagePart[] = [];

    const executions = await Promise.all(
      params.calls.map(async (call) => {
        await this.traceManager.emitTraceEvent(params.run.id, params.run.storeId, "tool.start", {
          toolCallId: call.id,
          toolName: call.toolName,
          args: call.args,
        });

        const tool = this.deps.toolRegistry.getByName(call.toolName) || this.deps.toolRegistry.getByName(call.fnName);
        if (!tool) {
          const notFoundResult: AgentToolResult = {
            success: false,
            message: `Unknown tool "${call.toolName}". Call tools_discover first to inspect available tools.`,
            errorCode: "NOT_FOUND",
          };
          return {
            call,
            tool: undefined,
            durationMs: 0,
            idempotencyKey: undefined,
            result: notFoundResult,
          };
        }

        const out = await this.executionEngine.execute(tool, call.args, ctx);
        await this.traceManager.auditToolExecution({
          runId: params.run.id,
          actor: params.actor,
          tool,
          args: call.args,
          result: out.result,
          providerId: params.run.providerId,
          modelId: params.run.modelId,
          durationMs: out.durationMs,
        });

        return { call, tool, ...out };
      })
    );

    for (const item of executions) {
      await this.traceManager.emitTraceEvent(params.run.id, params.run.storeId, "tool.result", {
        toolCallId: item.call.id,
        toolName: item.call.toolName,
        success: item.result.success,
        message: item.result.message,
        errorCode: item.result.errorCode,
        durationMs: item.durationMs,
      });

      records.push({
        id: item.call.id,
        toolName: item.call.toolName,
        fnName: item.call.fnName,
        args: redactSecrets(item.call.args),
        success: item.result.success,
        message: item.result.message,
        errorCode: item.result.errorCode,
        durationMs: item.durationMs,
        idempotencyKey: item.idempotencyKey,
        mutated: item.result.mutated,
        dataSummary: item.result.data,
        executedAt: new Date().toISOString(),
      });

      // Cline/Roo-Code style Self-Healing Error Reflection:
      // When a tool fails, synthesize an actionable diagnostic reflection hint
      // so the LLM immediately fixes its arguments or tries the right tool on the next turn.
      let messageContent = item.result.message;
      if (!item.result.success) {
        const failureReason = item.result.errorCode || "EXECUTION_FAILURE";
        messageContent = `[TOOL ERROR - ${failureReason} in "${item.call.toolName}"]: ${item.result.message}\n` +
          `DIAGNOSTIC ADVICE: Please review the tool parameters, verify that IDs exist, check permissions/active screen context, and self-correct on this next turn.`;
      }

      resultParts.push({
        type: "tool_result",
        toolCallId: item.call.id,
        toolName: item.call.fnName,
        toolResult: {
          success: item.result.success,
          message: messageContent,
          data: item.result.data,
          errorCode: item.result.errorCode,
        },
      });
    }

    return {
      records,
      workingFacts,
      toolResultMessage: {
        id: crypto.randomUUID(),
        role: "tool",
        parts: resultParts,
        createdAt: new Date().toISOString(),
      },
    };
  }

  private async cancelRun(run: AgentRunRecord): Promise<AgentRunRecord> {
    const completedAt = new Date().toISOString();
    const updated =
      (await this.taskManager.updateRun(run.storeId, run.id, {
        status: "cancelled",
        cancelRequested: true,
        completedAt,
      })) || { ...run, status: "cancelled" as const, cancelRequested: true, completedAt };

    await this.traceManager.emitTraceEvent(run.id, run.storeId, "run.cancelled", {
      iterationsUsed: run.iterationsUsed,
      usage: run.usage,
    });
    return updated;
  }

  private async failRun(run: AgentRunRecord, errorMessage: string): Promise<AgentRunRecord> {
    const safeError = redactSecrets(errorMessage);
    const completedAt = new Date().toISOString();
    const failedPlan = advancePlanProgress(run.plan, {
      phase: "failed",
      detail: safeError,
    });

    const updated =
      (await this.taskManager.updateRun(run.storeId, run.id, {
        status: "failed",
        errorMessage: safeError,
        finalReply: safeError,
        plan: failedPlan,
        completedAt,
      })) || {
        ...run,
        status: "failed" as const,
        errorMessage: safeError,
        finalReply: safeError,
        plan: failedPlan,
        completedAt,
      };

    await this.traceManager.emitTraceEvent(run.id, run.storeId, "run.error", {
      error: safeError,
      usage: run.usage,
    });
    return updated;
  }
}
