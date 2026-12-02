import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  buildTrailingDynamicContext,
  computeSystemPrefixHash,
  getImmutableSystemPrefix,
} from "../context/prompt-builder";
import {
  clearStaleToolResults,
  compactConversationHistory,
  type ConversationTurnRecord,
} from "../context/compactor";
import { CircuitBreaker } from "../orchestrator/circuit-breaker";
import { routeAgentRequest } from "../orchestrator/router";
import { OrchestratorEngine } from "../orchestrator/engine";
import { resolveModelForTier } from "../providers/catalog";
import { axesToolRegistry } from "../tools";
import type { AgentIdentity, ToolExecutionContext, TypedStreamEventInput } from "../types";

const STORE_ID = "11111111-1111-4111-8111-111111111111";
const PROD_1 = "22222222-2222-4222-8222-222222222222";

const merchantIdentity: AgentIdentity = {
  roleMode: "PUBLIC_MERCHANT",
  userId: "33333333-3333-4333-8333-333333333333",
  userEmail: "merchant@axes.test",
  customerId: null,
  customerEmail: null,
  storeId: STORE_ID,
  storeName: "Test Store",
  storeSlug: "test-store",
  isSuperAdmin: false,
  founderMfaVerified: false,
  merchantRole: "owner",
  authSource: "cookie",
};

const founderIdentity: AgentIdentity = {
  ...merchantIdentity,
  roleMode: "FOUNDER_OWNER",
  userEmail: "info.zainaxes@gmail.com",
  isSuperAdmin: true,
  founderMfaVerified: true,
};

function createTestSupabase(): SupabaseClient {
  const orders = [
    {
      id: "ord-1",
      store_id: STORE_ID,
      order_code: "#1001",
      total_price: 5200,
      fulfillment_status: "unfulfilled",
      payment_status: "unpaid",
      payment_method: "cod",
      city: "Lahore",
      created_at: new Date().toISOString(),
    },
    {
      id: "ord-2",
      store_id: STORE_ID,
      order_code: "#1002",
      total_price: 2800,
      fulfillment_status: "fulfilled",
      payment_status: "paid",
      payment_method: "card",
      city: "Karachi",
      created_at: new Date().toISOString(),
    },
  ];
  const products = [
    {
      id: PROD_1,
      store_id: STORE_ID,
      name: "Classic Tee",
      price: 2500,
      sale_price: 3000, // invalid sale price >= price
      stock_quantity: 0, // out of stock published
      stock_tracking_enabled: true,
      status: "published",
      seo_title: null,
      seo_description: null,
    },
  ];

  const makeBuilder = (table: string) => {
    let isSingle = false;
    const builder: Record<string, unknown> = {
      select: () => builder,
      eq: () => builder,
      in: () => builder,
      gte: () => builder,
      lte: () => builder,
      gt: () => builder,
      ilike: () => builder,
      or: () => builder,
      order: () => builder,
      limit: () => builder,
      insert: (payload: Record<string, unknown>) => ({
        select: () => ({
          maybeSingle: async () => ({ data: { id: crypto.randomUUID(), ...payload }, error: null }),
        }),
      }),
      single: () => {
        isSingle = true;
        return builder;
      },
      maybeSingle: () => {
        isSingle = true;
        return builder;
      },
      then: (cb: (res: { data: unknown; error: null }) => unknown) => {
        const rows = table === "orders" ? orders : table === "products" ? products : [];
        return Promise.resolve({ data: isSingle ? rows[0] || null : rows, error: null }).then(cb);
      },
    };
    return builder;
  };

  return { from: (t: string) => makeBuilder(t) } as unknown as SupabaseClient;
}

test("Phase 2 Cache Prefix: Static system prefix stays byte-identical across turns and contexts", () => {
  const hashTurn1 = computeSystemPrefixHash("PUBLIC_MERCHANT");
  const hashTurn2 = computeSystemPrefixHash("PUBLIC_MERCHANT");
  assert.equal(hashTurn1, hashTurn2);

  const prefix = getImmutableSystemPrefix("FOUNDER_OWNER");
  assert.ok(!prefix.includes(STORE_ID));
  assert.ok(!prefix.includes("2026-"));

  const tailTurn1 = buildTrailingDynamicContext({
    identity: merchantIdentity,
    currentRoute: "/dashboard/orders",
    activePacks: new Set(["core", "orders_cod"]),
    nowIso: "2026-12-02T10:00:00Z",
  });
  const tailTurn2 = buildTrailingDynamicContext({
    identity: merchantIdentity,
    currentRoute: "/dashboard/products",
    activePacks: new Set(["core", "catalog"]),
    nowIso: "2026-12-02T10:05:00Z",
  });
  assert.notEqual(tailTurn1, tailTurn2);
  assert.equal(computeSystemPrefixHash("FOUNDER_OWNER"), computeSystemPrefixHash("FOUNDER_OWNER"));
});

test("Phase 2 Compaction: Tool-result clearing and rolling compaction shrink stale payloads", () => {
  const bigJson = { rows: Array.from({ length: 80 }, (_, i) => ({ id: i, sku: `SKU-${i}`, note: "verbose" })) };
  const turns: ConversationTurnRecord[] = [];
  for (let i = 0; i < 6; i++) {
    turns.push({
      id: `u-${i}`,
      role: "user",
      content: `Check batch ${i} for product 11111111-1111-4111-8111-111111111111`,
    });
    turns.push({
      id: `a-${i}`,
      role: "assistant",
      content: `Analyzed batch ${i}.`,
      toolSummary: `Fetched 80 rows for batch ${i}`,
      rawToolPayload: bigJson,
    });
  }

  const cleared = clearStaleToolResults(turns, 3);
  assert.equal(cleared[1].rawToolPayload, undefined);
  assert.match(cleared[1].clearedSummary || "", /^\[Cleared:/);
  // Recent 3 turns stay intact
  assert.ok(cleared[cleared.length - 1].rawToolPayload !== undefined);

  const compacted = compactConversationHistory(turns, {
    recentTurnsKeepFull: 2,
    maxTokenBudget: 600,
    compactionTriggerRatio: 0.5,
  });
  assert.equal(compacted.didCompact, true);
  assert.ok(compacted.sessionStateBlock && compacted.sessionStateBlock.includes("turns_compacted:"));
  assert.ok(compacted.estimatedTokensAfter < compacted.estimatedTokensBefore);
});

test("Phase 2 Router & Provider Catalog: 3-Tier routing and BYOK fast/frontier resolution", () => {
  const t0 = routeAgentRequest({
    message: "/stats 7d",
    identity: merchantIdentity,
    currentRoute: "/dashboard",
  });
  assert.equal(t0.tier, "tier0");
  assert.equal(t0.tier0Match?.toolName, "analytics_store_digest");

  const t1 = routeAgentRequest({
    message: "Show me today's latest orders",
    identity: merchantIdentity,
    currentRoute: "/dashboard/orders",
  });
  assert.equal(t1.tier, "tier1");

  const t2 = routeAgentRequest({
    message: "Audit all products, design a new hero section HTML, and run a bulk campaign strategy.",
    identity: merchantIdentity,
    currentRoute: "/dashboard",
  });
  assert.equal(t2.tier, "tier2");

  assert.equal(resolveModelForTier("google", "tier1").id, "gemini-3-flash-preview");
  assert.equal(resolveModelForTier("google", "tier2").id, "gemini-3.1-pro-preview");
  assert.equal(resolveModelForTier("openai", "tier1").id, "gpt-4o-mini");
  assert.equal(resolveModelForTier("openai", "tier2").id, "gpt-4o");
  assert.equal(resolveModelForTier("anthropic", "tier1").id, "claude-3-5-haiku-latest");
  assert.equal(resolveModelForTier("anthropic", "tier2").id, "claude-3-7-sonnet-latest");
});

test("Phase 2 CircuitBreaker: Enforces role step caps and halts 2x duplicate tool calls", () => {
  const pubBreaker = new CircuitBreaker("PUBLIC_MERCHANT");
  assert.equal(pubBreaker.config.maxStepsPerTurn, 8);
  for (let i = 0; i < 8; i++) assert.equal(pubBreaker.recordStepAndCheck().tripped, false);
  assert.equal(pubBreaker.recordStepAndCheck().tripped, true);

  const founderBreaker = new CircuitBreaker("FOUNDER_OWNER");
  assert.equal(founderBreaker.config.maxStepsPerTurn, 20);

  // Canonical arg ordering ensures {a:1,b:2} and {b:2,a:1} trip duplicate detector
  assert.equal(
    founderBreaker.recordToolCallAndCheck("catalog_search_products", { a: 1, b: 2 }).tripped,
    false
  );
  const dup = founderBreaker.recordToolCallAndCheck("catalog_search_products", { b: 2, a: 1 });
  assert.equal(dup.tripped, true);
  assert.equal(dup.code, "DUPLICATE_LOOP");
});

test("Phase 2 Orchestrator & Batch Tools: Tier 0 executes with 0 tokens, JIT discover activates pack, Tier 2 pauses", async () => {
  const supabase = createTestSupabase();
  const engine = new OrchestratorEngine();

  // 1. Tier 0 fast-path
  const t0Events: TypedStreamEventInput[] = [];
  const t0Outcome = await engine.run({
    runId: "99999999-9999-4999-8999-999999999999",
    threadId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    identity: merchantIdentity,
    supabase,
    message: "/stats 7d",
    history: [],
    executionMode: "auto",
    onEvent: (ev) => {
      t0Events.push(ev);
    },
  });
  assert.equal(t0Outcome.status, "COMPLETED");
  assert.equal(t0Outcome.metrics.modelTier, "tier0");
  assert.equal(t0Outcome.metrics.inputTokens, 0);
  assert.ok(t0Events.some((e) => e.type === "tool.result"));

  // 2. Dynamic JIT discover_tools -> batch_validate_products -> Tier 2 pause
  let stepIndex = 0;
  const multiEvents: TypedStreamEventInput[] = [];
  const multiOutcome = await engine.run({
    runId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    threadId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    identity: founderIdentity,
    supabase,
    message: "Validate products and then fix pricing in bulk",
    history: [],
    executionMode: "auto",
    customStepStreamer: async ({ tools, onTextDelta }) => {
      stepIndex += 1;
      if (stepIndex === 1) {
        await onTextDelta("Checking catalog health...");
        return {
          text: "Checking catalog health...",
          toolCalls: [{ toolCallId: "c1", toolName: "discover_tools", input: { query: "catalog" } }],
          metrics: {
            inputTokens: 400,
            cachedTokens: 320,
            outputTokens: 30,
            reasoningTokens: 0,
            latencyMs: 90,
            estimatedCostUsd: 0.0001,
            cacheHitRatio: 0.8,
            modelTier: "tier1",
            providerId: "google",
            modelId: "gemini-3-flash-preview",
          },
        };
      }
      if (stepIndex === 2) {
        // Verify catalog pack tools are now visible dynamically!
        assert.ok(tools.some((t) => t.name === "batch_validate_products"));
        return {
          text: "",
          toolCalls: [{ toolCallId: "c2", toolName: "batch_validate_products", input: { limit: 10 } }],
          metrics: {
            inputTokens: 450,
            cachedTokens: 360,
            outputTokens: 25,
            reasoningTokens: 0,
            latencyMs: 85,
            estimatedCostUsd: 0.0001,
            cacheHitRatio: 0.8,
            modelTier: "tier1",
            providerId: "google",
            modelId: "gemini-3-flash-preview",
          },
        };
      }
      return {
        text: "Found invalid sale price. Proposing bulk price fix:",
        toolCalls: [
          {
            toolCallId: "c3",
            toolName: "catalog_bulk_update_prices",
            input: { updates: [{ productId: PROD_1, newPrice: 2200 }] },
          },
        ],
        metrics: {
          inputTokens: 500,
          cachedTokens: 400,
          outputTokens: 40,
          reasoningTokens: 0,
          latencyMs: 110,
          estimatedCostUsd: 0.0002,
          cacheHitRatio: 0.8,
          modelTier: "tier1",
          providerId: "google",
          modelId: "gemini-3-flash-preview",
        },
      };
    },
    onEvent: (ev) => {
      multiEvents.push(ev);
    },
  });

  assert.equal(multiOutcome.status, "AWAITING_APPROVAL");
  assert.ok(multiOutcome.metrics.cachedTokens > 0);
  assert.ok(multiEvents.some((e) => e.type === "approval.required"));

  // 3. Direct batch_analyze_orders verification
  const toolCtx: ToolExecutionContext = {
    identity: merchantIdentity,
    storeId: STORE_ID,
    supabase,
    runId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    callId: "b1",
    idempotencyKey: "batch:1",
    executionMode: "auto",
    activePacks: new Set(["core", "analytics"]),
  };
  const batchRes = await axesToolRegistry.executeTool(toolCtx, "batch_analyze_orders", {
    days: 30,
    groupBy: "payment_method",
  });
  assert.equal(batchRes.status, "executed");
  assert.equal(batchRes.envelope.data?.totalScanned, 2);
  assert.equal(batchRes.envelope.data?.grandTotal, 8000);
});
