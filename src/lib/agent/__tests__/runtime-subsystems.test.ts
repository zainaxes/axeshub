import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { z } from "zod";
import { AgentApprovalManager } from "../approval/manager";
import { TraceAndAuditManager, redactSecrets } from "../audit/trace";
import { condenseConversationMessages } from "../context/condenser";
import { STATIC_AGENT_SYSTEM_CORE, buildPromptContext } from "../context/manager";
import { AgentExecutionEngine, boundToolOutput } from "../execution/engine";
import { AgentMemoryManager, InMemoryMemoryRepository } from "../memory/manager";
import { InMemoryAgentRepository } from "../persistence/repository";
import { assessTaskAndPlan } from "../planner";
import { NormalizedProviderError, toProviderJsonSchema } from "../providers/types";
import { AgentRecoveryManager } from "../recovery/retry";
import { AgentPermissionEngine, normalizePermissionKey, validateExternalUrl } from "../security/permissions";
import { AgentToolRegistry, createToolsDiscoverTool } from "../tools/registry";
import type { AgentRuntimeActor, AgentToolDefinition, AgentToolExecutionContext, CanonicalMessage } from "../types";
import { UsageAndCostManager, estimateUsageCostUsd } from "../usage/ledger";
import { AgentEventManager } from "../events/stream";

function makeActor(overrides: Partial<AgentRuntimeActor> = {}): AgentRuntimeActor {
  return {
    storeId: "store_1",
    storeName: "Test Store",
    storeSlug: "test-store",
    userId: "user_1",
    userEmail: "staff@example.com",
    isSuperAdmin: false,
    isOwner: false,
    ...overrides,
  };
}

function makeDummyTool(overrides: Partial<AgentToolDefinition> = {}): AgentToolDefinition {
  return {
    name: "products.list",
    fnName: "products_list",
    namespace: "commerce.catalog",
    description: "List products in store.",
    inputSchema: z.object({ limit: z.number().int().min(1).max(50).default(10) }),
    requiredPermissions: ["products.view"],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 2000,
    auditPolicy: "mutations_only",
    keywords: ["catalog", "products"],
    handler: async () => ({ success: true, message: "ok", data: { count: 1 } }),
    ...overrides,
  };
}

describe("Phase 1 Core Subsystems", () => {
  it("normalizes legacy permission keys to real RBAC catalog keys and guards SSRF URLs", async () => {
    assert.equal(normalizePermissionKey("orders.edit"), "orders.manage_all_locations");
    assert.equal(normalizePermissionKey("discounts.edit"), "discounts.custom");

    const engine = new AgentPermissionEngine(async (_storeId, _userId, key) => {
      if (key === "orders.manage_all_locations") {
        return { authorized: false, requiresManagerApproval: true, error: "Needs manager" };
      }
      if (key === "orders.cancel") {
        return { authorized: false, error: "Forbidden" };
      }
      return { authorized: true };
    });

    const mgrCheck = await engine.checkToolPermission(
      { name: "orders.update", requiredPermissions: ["orders.edit"] },
      makeActor()
    );
    assert.equal(mgrCheck.authorized, true);
    assert.equal(mgrCheck.requiresManagerApproval, true);

    const denied = await engine.checkToolPermission(
      { name: "orders.cancel", requiredPermissions: ["orders.cancel"] },
      makeActor()
    );
    assert.equal(denied.authorized, false);
    assert.equal(denied.deniedPermission, "orders.cancel");

    assert.equal(validateExternalUrl("https://127.0.0.1/admin").valid, false);
    assert.equal(validateExternalUrl("http://169.254.169.254/latest/meta-data", true).valid, false);
    assert.equal(validateExternalUrl("https://10.0.0.8/secret").valid, false);
    assert.equal(validateExternalUrl("https://user:pass@example.com").valid, false);
    assert.equal(validateExternalUrl("http://example.com").valid, false);
    assert.equal(validateExternalUrl("https://docs.stripe.com/api").valid, true);
  });

  it("filters tools by RBAC and features, sorts schemas canonically, and discovers namespaces progressively", async () => {
    const registry = new AgentToolRegistry();
    const listTool = makeDummyTool();
    const refundTool = makeDummyTool({
      name: "orders.refund",
      fnName: "orders_refund",
      namespace: "commerce.orders",
      requiredPermissions: ["orders.refund"],
      riskLevel: "high",
      idempotent: false,
      keywords: ["refund", "order"],
    });
    const b2bTool = makeDummyTool({
      name: "b2b.quotes",
      fnName: "b2b_quotes",
      namespace: "commerce.advanced",
      requiredPermissions: [],
      requiredFeatures: ["b2b_wholesale"],
    });

    registry.registerMany([refundTool, listTool, b2bTool]);
    registry.register(
      createToolsDiscoverTool(registry, () => ({
        actor: makeActor(),
        hasPermission: async (key) => key !== "orders.refund",
      }))
    );

    const access = {
      actor: makeActor(),
      profile: {
        storeId: "store_1",
        storeName: "Test",
        storeSlug: "test",
        businessModels: ["b2c_ecommerce"],
        enabledFeatures: ["storefront"],
        primaryCurrency: "USD",
        jurisdictions: ["US"],
        updatedAt: new Date().toISOString(),
      },
      hasPermission: async (key: string) => key !== "orders.refund",
    };

    const { tools, schemas } = await registry.getActiveSchemasForModel({
      activeNamespaces: ["commerce.catalog", "commerce.orders", "commerce.advanced"],
      access,
    });

    // orders_refund denied by RBAC, b2b_quotes filtered by missing feature
    assert.deepEqual(
      tools.map((t) => t.fnName),
      ["products_list", "tools_discover"]
    );
    assert.deepEqual(
      schemas.map((s) => s.name),
      ["products_list", "tools_discover"]
    );
    assert.equal("$schema" in schemas[0].jsonSchema, false);

    // tools_discover activates commerce.catalog when queried
    const discoverTool = registry.getByName("tools_discover")!;
    const workingMemory: Record<string, unknown> = {};
    const res = await discoverTool.handler(
      { query: "catalog" },
      {
        runId: "r1",
        actor: makeActor(),
        mode: "auto",
        client: null,
        signal: new AbortController().signal,
        workingMemory,
      }
    );
    assert.equal(res.success, true);
    assert.ok((workingMemory.activatedNamespaces as string[]).includes("commerce.catalog"));
  });

  it("produces valid provider JSON schema from Zod v4 schemas without unsupported $schema keyword", () => {
    const jsonSchema = toProviderJsonSchema(
      z.object({
        title: z.string().min(1),
        price: z.number().nonnegative(),
        tags: z.array(z.string()).optional(),
      })
    );
    assert.equal(jsonSchema.type, "object");
    assert.equal("$schema" in jsonSchema, false);
    assert.equal("additionalProperties" in jsonSchema, false);
  });

  it("classifies complexity deterministically and routes relevant namespaces", () => {
    const simple = assessTaskAndPlan({ prompt: "List 5 products", mode: "auto" });
    assert.equal(simple.complexity, "simple");
    assert.ok(simple.activatedNamespaces.includes("commerce.catalog"));

    const critical = assessTaskAndPlan({
      prompt: "Issue a full refund for order #1042 and cancel shipment immediately",
      mode: "auto",
    });
    assert.equal(critical.complexity, "critical");
    assert.ok(critical.activatedNamespaces.includes("commerce.orders"));
  });

  it("condenses stale tool payloads deterministically and keeps stable cache prefix", () => {
    const messages: CanonicalMessage[] = [
      { id: "m0", role: "user", parts: [{ type: "text", text: "Analyze catalog prices" }], createdAt: "t0" },
    ];
    for (let i = 1; i <= 10; i++) {
      messages.push({
        id: `m_tool_${i}`,
        role: "tool",
        parts: [
          {
            type: "tool_result",
            toolCallId: `c${i}`,
            toolName: "products_list",
            toolResult: {
              success: true,
              message: `Page ${i}`,
              data: { items: Array.from({ length: 40 }, (_, k) => ({ id: k, desc: "x".repeat(80) })) },
            },
          },
        ],
        createdAt: `t${i}`,
      });
    }

    const condensed = condenseConversationMessages(messages, {
      maxInputTokens: 2500,
      preserveRecentMessages: 4,
      preserveToolResultTurns: 2,
    });
    assert.equal(condensed.didCondense, true);
    assert.ok(condensed.estimatedTokensAfter < condensed.estimatedTokensBefore);
    assert.equal(condensed.messages[0].parts[0].text, "Analyze catalog prices");

    const assembled = buildPromptContext({
      actor: makeActor(),
      mode: "auto",
      reasoningLevel: "medium",
      messages,
      toolSchemas: [],
      volatileContextBlock: "Current URL: /dashboard/products",
      modelContextWindow: 128000,
    });
    assert.equal(assembled.staticSystemPrompt, STATIC_AGENT_SYSTEM_CORE);
  });

  it("isolates tenant persistent memory and deduplicates repeat reads/fetches", async () => {
    const repo = new InMemoryMemoryRepository();
    const memory = new AgentMemoryManager(repo);

    await memory.remember("store_A", "catalog", "brand_tone", "minimalist luxury");
    await memory.remember("store_B", "catalog", "brand_tone", "streetwear drop");

    const listA = await memory.recall("store_A");
    const listB = await memory.recall("store_B");
    assert.equal(listA.length, 1);
    assert.equal(listA[0].value, "minimalist luxury");
    assert.equal(listB[0].value, "streetwear drop");

    assert.equal(memory.recordFileRead("src/a.ts", "hash1"), false);
    assert.equal(memory.recordFileRead("src/a.ts", "hash1"), true);
    memory.invalidateFileRead("src/a.ts");
    assert.equal(memory.recordFileRead("src/a.ts", "hash1"), false);

    memory.recordUrlFetch("https://example.com", "Summary");
    assert.equal(memory.getRecentUrlFetch("https://example.com"), "Summary");
  });

  it("enforces Zod validation, RBAC, idempotency replay, timeouts, and output truncation in ExecutionEngine", async () => {
    let calls = 0;
    const permEngine = new AgentPermissionEngine(async (_s, _u, key) =>
      key === "orders.cancel"
        ? { authorized: false, error: "Forbidden cancel" }
        : { authorized: true }
    );
    const engine = new AgentExecutionEngine({ permissionEngine: permEngine, maxResultChars: 200 });

    const createTool = makeDummyTool({
      name: "products.create",
      fnName: "products_create",
      inputSchema: z.object({ title: z.string().min(2) }),
      requiredPermissions: ["products.edit"],
      idempotent: false,
      handler: async (args) => {
        calls += 1;
        const { title } = args as { title: string };
        return { success: true, mutated: true, message: `Created ${title}` };
      },
    });

    const ctx: AgentToolExecutionContext = {
      runId: "run_1",
      actor: makeActor(),
      mode: "auto",
      client: null,
      signal: new AbortController().signal,
    };

    // Validation error
    const bad = await engine.execute(createTool, { title: "A" }, ctx);
    assert.equal(bad.result.success, false);
    assert.equal(bad.result.errorCode, "VALIDATION_ERROR");

    // Idempotent replay on second identical mutation call inside same run
    const first = await engine.execute(createTool, { title: "Leather Jacket" }, ctx);
    const second = await engine.execute(createTool, { title: "Leather Jacket" }, ctx);
    assert.equal(first.result.success, true);
    assert.equal(second.result.success, true);
    assert.ok(second.result.message.includes("[Idempotent Replay]"));
    assert.equal(calls, 1);

    // RBAC denial at execution layer
    const cancelTool = makeDummyTool({
      name: "orders.cancel",
      fnName: "orders_cancel",
      inputSchema: z.object({}),
      requiredPermissions: ["orders.cancel"],
    });
    const denied = await engine.execute(cancelTool, {}, ctx);
    assert.equal(denied.result.errorCode, "PERMISSION_DENIED");

    // Timeout enforcement
    const slowTool = makeDummyTool({
      name: "slow.op",
      fnName: "slow_op",
      inputSchema: z.object({}),
      requiredPermissions: [],
      timeoutMs: 30,
      handler: async () => {
        await new Promise((r) => setTimeout(r, 200));
        return { success: true, message: "never" };
      },
    });
    const timedOut = await engine.execute(slowTool, {}, ctx);
    assert.equal(timedOut.result.success, false);
    assert.equal(timedOut.result.errorCode, "TIMEOUT");

    // Payload truncation
    const truncated = boundToolOutput(
      { success: true, message: "ok", data: { text: "z".repeat(500) } },
      120
    );
    assert.ok(truncated.message.includes("Output truncated"));
    assert.ok((truncated.artifacts || []).length > 0);
  });

  it("enforces mode-based approval checkpoints and manager overrides", () => {
    const mgr = new AgentApprovalManager();
    const lowTool = makeDummyTool({ riskLevel: "low", idempotent: true });
    const medTool = makeDummyTool({
      name: "products.update",
      fnName: "products_update",
      riskLevel: "medium",
      idempotent: false,
    });
    const highTool = makeDummyTool({
      name: "orders.refund",
      fnName: "orders_refund",
      riskLevel: "high",
      idempotent: false,
    });

    const ctx: AgentToolExecutionContext = {
      runId: "r1",
      actor: makeActor(),
      mode: "review",
      client: null,
      signal: new AbortController().signal,
    };

    // Review mode gates medium mutation
    const rev = mgr.evaluateBatch({
      mode: "review",
      requireHighRiskConfirmation: true,
      calls: [{ id: "1", tool: medTool, args: {} }],
      ctx,
    });
    assert.equal(rev.needsApproval, true);

    // Auto mode passes low & medium, gates high
    const autoMed = mgr.evaluateBatch({
      mode: "auto",
      requireHighRiskConfirmation: true,
      calls: [
        { id: "1", tool: lowTool, args: {} },
        { id: "2", tool: medTool, args: {} },
      ],
      ctx,
    });
    assert.equal(autoMed.needsApproval, false);

    const autoHigh = mgr.evaluateBatch({
      mode: "auto",
      requireHighRiskConfirmation: true,
      calls: [{ id: "3", tool: highTool, args: {} }],
      ctx,
    });
    assert.equal(autoHigh.needsApproval, true);
    assert.equal(autoHigh.checkpoint?.riskLevel, "high");

    // Turbo still gates manager override
    const turboMgr = mgr.evaluateBatch({
      mode: "turbo",
      requireHighRiskConfirmation: false,
      calls: [{ id: "4", tool: lowTool, args: {}, requiresManagerOverride: true }],
      ctx,
    });
    assert.equal(turboMgr.needsApproval, true);
    assert.equal(turboMgr.checkpoint?.requiresManagerOverride, true);
  });

  it("retries transient errors strictly within the same provider/model and triggers overflow condensation", async () => {
    const recovery = new AgentRecoveryManager(async () => {});
    let attempts = 0;
    let overflowCalled = false;

    const ok = await recovery.executeWithRecovery(
      async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("HTTP 429 rate limit exceeded");
        }
        if (attempts === 2) {
          throw new Error("maximum context length exceeded");
        }
        return {
          text: "Recovered",
          thinking: "",
          toolCalls: [],
          finishReason: "stop",
          usage: {
            providerId: "openai",
            modelId: "gpt-4.1",
            inputTokens: 100,
            cachedInputTokens: 0,
            cacheWriteTokens: 0,
            outputTokens: 20,
            reasoningTokens: 0,
            totalTokens: 120,
            estimatedCostUsd: 0.001,
            latencyMs: 10,
            usageSource: "provider_reported",
          },
        };
      },
      { providerId: "openai", modelId: "gpt-4.1" },
      {
        maxAttempts: 4,
        baseDelayMs: 1,
        maxDelayMs: 5,
        onContextOverflow: async () => {
          overflowCalled = true;
          return true;
        },
      }
    );

    assert.equal(ok.text, "Recovered");
    assert.equal(attempts, 3);
    assert.equal(overflowCalled, true);

    // auth_invalid must NOT retry
    let authAttempts = 0;
    await assert.rejects(
      () =>
        recovery.executeWithRecovery(
          async () => {
            authAttempts += 1;
            throw new NormalizedProviderError({
              message: "401 Unauthorized invalid api key",
              kind: "auth_invalid",
              providerId: "openai",
              modelId: "gpt-4.1",
              retryable: false,
            });
          },
          { providerId: "openai", modelId: "gpt-4.1" },
          { maxAttempts: 3, baseDelayMs: 1, maxDelayMs: 5 }
        ),
      /Unauthorized/
    );
    assert.equal(authAttempts, 1);
  });

  it("redacts secrets in traces/audit logs and enforces run & daily spend caps", async () => {
    const cleaned = redactSecrets({
      apiKey: "AIzaSyFakeKeyValue1234567890123456789",
      note: "Used token sk-ant-api03-abcdef123456789012 and Bearer abcdefghijklmnopqrstuvwxyz",
      safe: "hello",
    });
    assert.equal(cleaned.apiKey, "[REDACTED]");
    assert.equal(cleaned.note.includes("sk-ant-"), false);
    assert.equal(cleaned.note.includes("Bearer abcd"), false);
    assert.equal(cleaned.safe, "hello");

    const repo = new InMemoryAgentRepository();
    const events = new AgentEventManager();
    const logged: Array<{ eventType: string; description: string }> = [];
    const tracer = new TraceAndAuditManager(repo, events, async (entry) => {
      logged.push({ eventType: entry.eventType, description: entry.description });
    });

    await tracer.auditToolExecution({
      runId: "r1",
      actor: makeActor(),
      tool: makeDummyTool({ auditPolicy: "always" }),
      args: { apiKey: "AIzaSyFakeKeyValue1234567890123456789" },
      result: { success: true, message: "Done" },
      providerId: "gemini",
      modelId: "gemini-2.5-flash",
      durationMs: 15,
    });
    assert.equal(logged.length, 1);
    assert.equal(logged[0].eventType, "agent.products.list");

    const usageMgr = new UsageAndCostManager(repo);
    const cost = estimateUsageCostUsd({
      inputTokens: 1_000_000,
      cachedInputTokens: 500_000,
      outputTokens: 100_000,
    });
    assert.ok(cost > 0);

    await usageMgr.recordTurnUsage({
      runId: "r1",
      storeId: "store_1",
      userId: "user_1",
      providerId: "gemini",
      modelId: "gemini-2.5-flash",
      usage: {
        providerId: "gemini",
        modelId: "gemini-2.5-flash",
        inputTokens: 1000,
        cachedInputTokens: 200,
        cacheWriteTokens: 0,
        outputTokens: 500,
        reasoningTokens: 0,
        totalTokens: 1500,
        estimatedCostUsd: 1.5,
        latencyMs: 100,
        usageSource: "provider_reported",
      },
    });

    const dailyBlocked = await usageMgr.assertWithinBudget({
      storeId: "store_1",
      currentRunTokens: 100,
      currentRunCostUsd: 0.1,
      limits: {
        maxIterations: 5,
        maxTokensPerRun: 10000,
        maxCostUsdPerRun: 5,
        dailyStoreCostLimitUsd: 1.0,
        runTimeoutMs: 10000,
      },
    });
    assert.equal(dailyBlocked.ok, false);
  });
});
