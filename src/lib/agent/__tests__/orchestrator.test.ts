import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { z } from "zod";
import { AgentEventManager, createSseResponseStream } from "../events/stream";
import { AgentOrchestrator } from "../orchestrator";
import { InMemoryAgentRepository } from "../persistence/repository";
import {
  ProviderAdapterRegistry,
  type ModelProviderAdapter,
  type ProviderGenerateRequest,
  type ProviderGenerateResponse,
} from "../providers/types";
import { AgentPermissionEngine } from "../security/permissions";
import { AgentToolRegistry, createToolsDiscoverTool } from "../tools/registry";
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

function buildHarness(adapter: ModelProviderAdapter) {
  const repository = new InMemoryAgentRepository();
  const providerRegistry = new ProviderAdapterRegistry();
  providerRegistry.register(adapter);

  const permissionEngine = new AgentPermissionEngine(async () => ({ authorized: true }));
  const toolRegistry = new AgentToolRegistry();
  const eventManager = new AgentEventManager();

  const accessBuilder = (actor: AgentRuntimeActor) => ({
    actor,
    hasPermission: async () => true,
  });

  toolRegistry.register(
    createToolsDiscoverTool(toolRegistry, (storeId, userId, isSuperAdmin, isOwner) => ({
      actor: {
        storeId,
        storeName: "Demo Boutique",
        storeSlug: "demo-boutique",
        userId,
        userEmail: "owner@example.com",
        isSuperAdmin,
        isOwner,
      },
      hasPermission: async () => true,
    }))
  );

  toolRegistry.register({
    name: "catalog.count",
    fnName: "catalog_count",
    namespace: "commerce.catalog",
    description: "Count active catalog products",
    inputSchema: z.object({}),
    requiredPermissions: [],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 3000,
    auditPolicy: "none",
    handler: async () => ({
      success: true,
      message: "Found 42 active products",
      data: { total: 42 },
    }),
  });

  toolRegistry.register({
    name: "orders.refund",
    fnName: "orders_refund",
    namespace: "commerce.orders",
    description: "Refund a customer order",
    inputSchema: z.object({ orderId: z.string(), amount: z.number().positive() }),
    requiredPermissions: ["orders.refund"],
    riskLevel: "high",
    idempotent: false,
    timeoutMs: 3000,
    auditPolicy: "always",
    handler: async (args) => ({
      success: true,
      mutated: true,
      message: `Refunded ${args.amount} on ${args.orderId}`,
      data: { orderId: args.orderId, refunded: args.amount },
    }),
  });

  const orchestrator = new AgentOrchestrator({
    repository,
    providerRegistry,
    toolRegistry,
    permissionEngine,
    eventManager,
    accessBuilder,
  });

  return { orchestrator, repository, eventManager };
}

function makeUsage(totalTokens = 100) {
  return {
    providerId: "openai" as const,
    modelId: "gpt-4.1",
    inputTokens: Math.floor(totalTokens * 0.7),
    cachedInputTokens: 0,
    cacheWriteTokens: 0,
    outputTokens: Math.ceil(totalTokens * 0.3),
    reasoningTokens: 0,
    totalTokens,
    estimatedCostUsd: 0.002,
    latencyMs: 25,
    usageSource: "provider_reported" as const,
  };
}

describe("Phase 1 AgentOrchestrator End-to-End", () => {
  it("runs progressive discovery + tool inspection + verified completion and records usage", async () => {
    const adapter = new ScriptedProviderAdapter([
      // Turn 1: prompt initially matched 'core', so model activates 'commerce.catalog' via tools_discover
      async () => ({
        text: "",
        thinking: "Activating catalog tools",
        toolCalls: [
          {
            id: "tc_1",
            fnName: "tools_discover",
            args: { activateNamespaces: ["commerce.catalog"] },
          },
        ],
        finishReason: "tool_calls",
        usage: makeUsage(120),
      }),
      // Turn 2: schema catalog_count is now visible; model calls it
      async (req) => {
        assert.ok(req.tools.some((t) => t.name === "catalog_count"));
        return {
          text: "",
          thinking: "",
          toolCalls: [{ id: "tc_2", fnName: "catalog_count", args: {} }],
          finishReason: "tool_calls",
          usage: makeUsage(150),
        };
      },
      // Turn 3: model inspects tool result and returns verified final reply
      async () => ({
        text: "Your store currently has 42 active products.",
        thinking: "",
        toolCalls: [],
        finishReason: "stop",
        usage: makeUsage(90),
      }),
    ]);

    const { orchestrator, repository } = buildHarness(adapter);
    const run = await orchestrator.startRun({
      actor: makeActor(),
      prompt: "Check store metrics cleanly",
      providerId: "openai",
      modelId: "gpt-4.1",
      apiKey: "test-key",
      mode: "auto",
      client: null,
    });

    assert.equal(run.status, "completed");
    assert.equal(run.iterationsUsed, 3);
    assert.equal(run.toolHistory.length, 2);
    assert.equal(run.finalReply, "Your store currently has 42 active products.");
    assert.equal(run.usage.totalTokens, 360);

    const events = await repository.listEvents("store_test", run.id);
    assert.ok(events.some((e) => e.type === "run.started"));
    assert.ok(events.some((e) => e.type === "tool.result"));
    assert.ok(events.some((e) => e.type === "run.completed"));
  });

  it("pauses for high-risk approval, executes after approval, and re-enters model verification loop", async () => {
    const adapter = new ScriptedProviderAdapter([
      // Turn 1: propose high-risk refund
      async () => ({
        text: "I will process the refund once approved.",
        thinking: "",
        toolCalls: [
          {
            id: "tc_refund",
            fnName: "orders_refund",
            args: { orderId: "ORD-1001", amount: 50 },
          },
        ],
        finishReason: "tool_calls",
        usage: makeUsage(100),
      }),
      // Turn 2 (after approval + execution): verify executed refund result
      async (req) => {
        const lastMsg = req.messages[req.messages.length - 1];
        assert.equal(lastMsg.role, "tool");
        assert.equal(lastMsg.parts[0].toolResult?.success, true);
        return {
          text: "Verified: refunded $50 on order ORD-1001.",
          thinking: "",
          toolCalls: [],
          finishReason: "stop",
          usage: makeUsage(80),
        };
      },
    ]);

    const { orchestrator } = buildHarness(adapter);
    const paused = await orchestrator.startRun({
      actor: makeActor(),
      prompt: "Refund order ORD-1001 for $50",
      providerId: "openai",
      modelId: "gpt-4.1",
      apiKey: "test-key",
      mode: "auto",
      requireHighRiskConfirmation: true,
      client: null,
    });

    assert.equal(paused.status, "waiting_approval");
    assert.equal(paused.pendingApproval?.calls[0]?.toolName, "orders.refund");
    assert.equal(paused.toolHistory.length, 0);

    const resumed = await orchestrator.resumeRun({
      storeId: "store_test",
      runId: paused.id,
      approved: true,
      apiKey: "test-key",
      actor: makeActor(),
      client: null,
    });

    assert.equal(resumed.status, "completed");
    assert.equal(resumed.toolHistory.length, 1);
    assert.equal(resumed.finalReply, "Verified: refunded $50 on order ORD-1001.");
  });

  it("handles approval rejection cleanly without executing pending mutation", async () => {
    const adapter = new ScriptedProviderAdapter([
      async () => ({
        text: "",
        thinking: "",
        toolCalls: [
          { id: "tc_r", fnName: "orders_refund", args: { orderId: "ORD-2", amount: 25 } },
        ],
        finishReason: "tool_calls",
        usage: makeUsage(100),
      }),
    ]);

    const { orchestrator } = buildHarness(adapter);
    const paused = await orchestrator.startRun({
      actor: makeActor(),
      prompt: "Refund ORD-2",
      providerId: "openai",
      modelId: "gpt-4.1",
      apiKey: "test-key",
      mode: "auto",
      client: null,
    });
    assert.equal(paused.status, "waiting_approval");

    const rejected = await orchestrator.resumeRun({
      storeId: "store_test",
      runId: paused.id,
      approved: false,
      apiKey: "test-key",
      actor: makeActor(),
      client: null,
    });
    assert.equal(rejected.status, "completed");
    assert.equal(rejected.toolHistory.length, 0);
    assert.ok(rejected.finalReply.toLowerCase().includes("skipped"));
  });

  it("stops bounded autonomous loops at maxIterations and supports cooperative cancellation + SSE stream close", async () => {
    const loopingAdapter = new ScriptedProviderAdapter(
      Array.from({ length: 5 }, (_, i) => async () => ({
        text: "",
        thinking: "",
        toolCalls: [{ id: `tc_${i}`, fnName: "catalog_count", args: {} }],
        finishReason: "tool_calls" as const,
        usage: makeUsage(50),
      }))
    );

    const { orchestrator } = buildHarness(loopingAdapter);
    const bounded = await orchestrator.startRun({
      actor: makeActor(),
      prompt: "Keep checking products",
      providerId: "openai",
      modelId: "gpt-4.1",
      apiKey: "test-key",
      mode: "auto",
      limits: { maxIterations: 2 },
      client: null,
    });
    assert.equal(bounded.status, "completed");
    assert.equal(bounded.iterationsUsed, 2);
    assert.ok(bounded.finalReply.includes("iteration limit"));

    // Cancellation during an active turn
    const slowAdapter = new ScriptedProviderAdapter([
      async (req) => {
        await new Promise((resolve, reject) => {
          const timer = setTimeout(resolve, 2000);
          req.signal?.addEventListener(
            "abort",
            () => {
              clearTimeout(timer);
              reject(new Error("Aborted"));
            },
            { once: true }
          );
        });
        return {
          text: "never",
          thinking: "",
          toolCalls: [],
          finishReason: "stop",
          usage: makeUsage(10),
        };
      },
    ]);

    const cancelHarness = buildHarness(slowAdapter);
    const stream = createSseResponseStream({
      runId: "run_cancel_1",
      eventManager: cancelHarness.eventManager,
    });

    const runPromise = cancelHarness.orchestrator.startRun({
      runId: "run_cancel_1",
      actor: makeActor(),
      prompt: "Run slow task",
      providerId: "openai",
      modelId: "gpt-4.1",
      apiKey: "test-key",
      mode: "auto",
      client: null,
    });

    await new Promise((r) => setTimeout(r, 30));
    await cancelHarness.orchestrator.taskManager.requestCancel("store_test", "run_cancel_1");
    const cancelled = await runPromise;
    assert.equal(cancelled.status, "cancelled");

    // Verify SSE stream emitted run.cancelled and closed cleanly
    const reader = stream.getReader();
    let ssePayload = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      ssePayload += new TextDecoder().decode(value);
    }
    assert.ok(ssePayload.includes("event: run.cancelled"));
  });
});
