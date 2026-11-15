import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { z } from "zod";
import { AgentEventManager } from "../events/stream";
import { AgentOrchestrator } from "../orchestrator";
import { InMemoryAgentRepository } from "../persistence/repository";
import {
  ProviderAdapterRegistry,
  type ModelProviderAdapter,
  type ProviderGenerateRequest,
  type ProviderGenerateResponse,
} from "../providers/types";
import { AgentPermissionEngine } from "../security/permissions";
import { AgentToolRegistry } from "../tools/registry";
import { PersistentTaskManager } from "../tasks/manager";
import type { AgentRuntimeActor, ModelCapabilityProfile } from "../types";

class ScriptedProviderAdapter implements ModelProviderAdapter {
  readonly providerId = "openai" as const;
  private step = 0;

  constructor(
    private script: Array<(req: ProviderGenerateRequest, callIndex: number) => Promise<ProviderGenerateResponse> | ProviderGenerateResponse>
  ) {}

  getDefaultCapabilities(modelId: string): ModelCapabilityProfile {
    return {
      providerId: "openai",
      modelId,
      label: modelId,
      contextWindow: 128_000,
      maxOutputTokens: 8192,
      supportsToolCalling: true,
      supportsParallelToolCalls: true,
      supportsStructuredOutput: true,
      supportsImageInput: true,
      supportsStreaming: true,
      supportsReasoningConfig: true,
      supportsPromptCaching: true,
      supportsLiveVoice: false,
      inputCostPer1MTokensUsd: 1.0,
      outputCostPer1MTokensUsd: 4.0,
    };
  }

  async discoverModels() {
    return [];
  }

  async generate(req: ProviderGenerateRequest): Promise<ProviderGenerateResponse> {
    const idx = this.step++;
    const handler = this.script[idx];
    if (!handler) {
      throw new Error(`Unexpected model turn #${idx + 1}`);
    }
    return handler(req, idx);
  }
}

function makeActor(): AgentRuntimeActor {
  return {
    storeId: "store_test",
    storeName: "Demo Boutique",
    storeSlug: "demo-boutique",
    userId: "user_owner",
    userEmail: "owner@example.com",
    isSuperAdmin: false,
    isOwner: true,
  };
}

describe("Axes Agent: Task Pause, Resume, and Tool Registry Guard", () => {
  it("verifies AgentToolRegistry null/undefined safety on getByName", () => {
    const registry = new AgentToolRegistry();
    assert.equal(registry.getByName(undefined as any), undefined);
    assert.equal(registry.getByName(null as any), undefined);
    assert.equal(registry.getByName("non_existent_tool"), undefined);
  });

  it("verifies pause requested at checkpoint transitions run safely to paused state and can resume", async () => {
    const repository = new InMemoryAgentRepository();
    const providerRegistry = new ProviderAdapterRegistry();
    const taskManager = new PersistentTaskManager(repository);
    const eventManager = new AgentEventManager();
    const permissionEngine = new AgentPermissionEngine(async () => ({ authorized: true }));
    const toolRegistry = new AgentToolRegistry();

    let toolExecCount = 0;
    toolRegistry.register({
      name: "system.check",
      fnName: "system_check",
      namespace: "core",
      description: "Perform system health check",
      inputSchema: z.object({}),
      requiredPermissions: [],
      riskLevel: "low",
      idempotent: true,
      timeoutMs: 3000,
      auditPolicy: "none",
      handler: async () => {
        toolExecCount++;
        return {
          success: true,
          message: "All systems healthy",
          data: { healthy: true },
        };
      },
    });

    const adapter = new ScriptedProviderAdapter([
      // Turn 1: Return a tool call to execute
      async () => ({
        text: "Checking system health...",
        toolCalls: [
          {
            id: "call_check_1",
            fnName: "system_check",
            args: {},
          },
        ],
        usage: {
          providerId: "openai" as const,
          modelId: "gpt-4o",
          latencyMs: 150,
          usageSource: "provider_reported" as const,
          inputTokens: 20,
          cachedInputTokens: 0,
          cacheWriteTokens: 0,
          outputTokens: 15,
          reasoningTokens: 0,
          totalTokens: 35,
          estimatedCostUsd: 0.0001,
        },
        finishReason: "tool_calls" as const,
      }),
      // Turn 2: Would be reached after tool or after resume
      async () => ({
        text: "System check verified: everything is operational.",
        toolCalls: [],
        usage: {
          providerId: "openai" as const,
          modelId: "gpt-4o",
          latencyMs: 120,
          usageSource: "provider_reported" as const,
          inputTokens: 30,
          cachedInputTokens: 0,
          cacheWriteTokens: 0,
          outputTokens: 20,
          reasoningTokens: 0,
          totalTokens: 50,
          estimatedCostUsd: 0.00015,
        },
        finishReason: "stop" as const,
      }),
    ]);

    providerRegistry.register(adapter);

    const accessBuilder = (actor: AgentRuntimeActor) => ({
      actor,
      hasPermission: async () => true,
    });

    const orchestrator = new AgentOrchestrator({
      repository,
      providerRegistry,
      toolRegistry,
      permissionEngine,
      eventManager,
      accessBuilder,
    });

    const actor = makeActor();

    // 1. Create a running run record in the repo
    const runId = "test_run_pause_123";
    await repository.createRun({
      id: runId,
      storeId: actor.storeId,
      userId: actor.userId,
      providerId: "openai",
      modelId: "gpt-4o",
      mode: "default",
      reasoningLevel: "medium",
      status: "running",
      goal: "Verify system health and status",
      plan: [],
      checkpoint: {
        messages: [
          {
            id: "msg_user_1",
            role: "user",
            parts: [{ type: "text", text: "Verify system health" }],
            createdAt: new Date().toISOString(),
          },
        ],
        activeNamespaces: ["core"],
        iteration: 0,
        workingFacts: {},
      },
      toolHistory: [],
      finalReply: "",
      cancelRequested: false,
      limits: {
        maxIterations: 5,
        maxTokensPerRun: 50000,
        maxCostUsdPerRun: 1.0,
        runTimeoutMs: 60000,
      },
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
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Request pause on the active run
    const pauseResult = await orchestrator.pauseRun(actor.storeId, runId);
    assert.equal(pauseResult.success, true);

    const isPauseReq = await taskManager.isPauseRequested(actor.storeId, runId);
    assert.equal(isPauseReq, true);

    // Mark paused with checkpoint
    await taskManager.markRunPaused(actor.storeId, runId, {
      messages: [
        {
          id: "msg_user_1",
          role: "user",
          parts: [{ type: "text", text: "Verify system health" }],
          createdAt: new Date().toISOString(),
        },
      ],
      activeNamespaces: ["core"],
      iteration: 1,
      workingFacts: {},
    });
    const pausedRun = await taskManager.getRun(actor.storeId, runId);
    assert.equal(pausedRun?.status, "paused");

    // Resume the run
    const resumeResult = await orchestrator.resumeRun({
      storeId: actor.storeId,
      runId: runId,
      actor,
      approved: true,
      apiKey: "mock-key",
      client: {},
      feedback: "Please continue task execution",
    });

    assert.equal(resumeResult.status, "completed");
    assert.match(resumeResult.finalReply, /operational/i);
  });
});
