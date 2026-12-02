import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AgentAuthError } from "../auth/rbac";
import { AgentStreamBus } from "../events/stream-bus";
import { ApprovalError, ApprovalManager } from "../hitl/approval-manager";
import { tryHandleHitlSlashCommand } from "../hitl/slash-commands";
import { AgentRunService } from "../runtime/run-service";
import { OrchestratorEngine } from "../orchestrator/engine";
import { axesToolRegistry } from "../tools";
import type { AgentIdentity, ToolPackId, TypedStreamEvent } from "../types";

const STORE_A = "11111111-1111-4111-8111-111111111111";
const STORE_B = "99999999-9999-4999-8999-999999999999";
const PROD_1 = "22222222-2222-4222-8222-222222222222";
const CLIENT_STORE = "77777777-7777-4777-8777-777777777777";

const merchantA: AgentIdentity = {
  roleMode: "PUBLIC_MERCHANT",
  userId: "33333333-3333-4333-8333-333333333333",
  userEmail: "merchant-a@axes.test",
  customerId: null,
  customerEmail: null,
  storeId: STORE_A,
  storeName: "Alpha Goods",
  storeSlug: "alpha-goods",
  isSuperAdmin: false,
  founderMfaVerified: false,
  merchantRole: "owner",
  authSource: "cookie",
};

const merchantB: AgentIdentity = {
  ...merchantA,
  userId: "44444444-4444-4444-8444-444444444444",
  userEmail: "merchant-b@axes.test",
  storeId: STORE_B,
  storeName: "Beta Shop",
  storeSlug: "beta-shop",
};

const founderOwner: AgentIdentity = {
  roleMode: "FOUNDER_OWNER",
  userId: "55555555-5555-4555-8555-555555555555",
  userEmail: "info.zainaxes@gmail.com",
  customerId: null,
  customerEmail: null,
  storeId: null,
  storeName: "Axes Hub Master Control",
  storeSlug: "master",
  isSuperAdmin: true,
  founderMfaVerified: true,
  authSource: "cookie",
};

type Row = Record<string, unknown>;

function createStatefulSupabase() {
  const db: Record<string, Row[]> = {
    stores: [
      { id: STORE_A, name: "Alpha Goods", slug: "alpha-goods", created_at: new Date().toISOString() },
      { id: CLIENT_STORE, name: "Demo Client", slug: "demo-client", created_at: new Date().toISOString() },
    ],
    products: [
      {
        id: PROD_1,
        store_id: STORE_A,
        name: "Classic Weight Hoodie",
        slug: "classic-weight-hoodie",
        price: 2500,
        sale_price: null,
        description: "Heavy cotton fleece",
        category_id: null,
        stock_quantity: 14,
        status: "published",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ],
    agent_threads: [],
    agent_messages: [],
    agent_runs: [],
    agent_run_events: [],
    agent_approvals: [],
    agent_audit_logs: [],
    agent_usage_ledger: [],
    agent_memories: [],
    agent_provider_credentials: [],
  };

  function makeQuery(table: string) {
    let op: "select" | "insert" | "update" | "upsert" | "delete" = "select";
    let payload: Row | Row[] | null = null;
    const filters: Array<(r: Row) => boolean> = [];
    let orderKey: string | null = null;
    let orderAsc = true;
    let limitNum: number | null = null;
    let isSingle = false;
    let isMaybeSingle = false;

    const applyFilters = (rows: Row[]) =>
      rows.filter((r) => filters.every((fn) => fn(r)));

    const execute = (): { data: unknown; error: { message: string } | null; count?: number } => {
      const tbl = db[table] || (db[table] = []);

      if (op === "insert") {
        const items = (Array.isArray(payload) ? payload : [payload!]).map((item) => ({
          id: item.id || crypto.randomUUID(),
          created_at: item.created_at || new Date().toISOString(),
          ...item,
        }));
        tbl.push(...items);
        const out = isSingle || isMaybeSingle ? items[0] : items;
        return { data: out, error: null };
      }

      if (op === "upsert") {
        const items = Array.isArray(payload) ? payload : [payload!];
        const inserted: Row[] = [];
        for (const raw of items) {
          const id = raw.id || crypto.randomUUID();
          const idx = tbl.findIndex((r) => r.id === id);
          const next = { created_at: new Date().toISOString(), ...raw, id };
          if (idx >= 0) tbl[idx] = next;
          else tbl.push(next);
          inserted.push(next);
        }
        return { data: isSingle || isMaybeSingle ? inserted[0] : inserted, error: null };
      }

      if (op === "update") {
        const matching = applyFilters(tbl);
        const patch = (payload || {}) as Row;
        for (const r of matching) {
          Object.assign(r, patch);
        }
        const out = isSingle || isMaybeSingle ? matching[0] || null : matching;
        return { data: out, error: null };
      }

      if (op === "delete") {
        const matching = applyFilters(tbl);
        const ids = new Set(matching);
        db[table] = tbl.filter((r) => !ids.has(r));
        return { data: matching, error: null };
      }

      let rows = [...applyFilters(tbl)];
      if (orderKey) {
        const k = orderKey;
        rows.sort((a, b) => {
          const va = a[k] ?? "";
          const vb = b[k] ?? "";
          if (va === vb) return 0;
          return (va < vb ? -1 : 1) * (orderAsc ? 1 : -1);
        });
      }
      if (limitNum !== null) rows = rows.slice(0, limitNum);

      if (isSingle) {
        return rows[0]
          ? { data: structuredClone(rows[0]), error: null }
          : { data: null, error: { message: "Row not found" } };
      }
      if (isMaybeSingle) {
        return { data: rows[0] ? structuredClone(rows[0]) : null, error: null };
      }
      return { data: structuredClone(rows), error: null, count: rows.length };
    };

    const builder: Record<string, unknown> = {
      select() {
        return builder;
      },
      insert(data: Row | Row[]) {
        op = "insert";
        payload = data;
        return builder;
      },
      upsert(data: Row | Row[]) {
        op = "upsert";
        payload = data;
        return builder;
      },
      update(data: Row) {
        op = "update";
        payload = data;
        return builder;
      },
      delete() {
        op = "delete";
        return builder;
      },
      eq(col: string, val: unknown) {
        filters.push((r) => r[col] === val);
        return builder;
      },
      neq(col: string, val: unknown) {
        filters.push((r) => r[col] !== val);
        return builder;
      },
      gt(col: string, val: unknown) {
        filters.push((r) => Number(r[col] ?? 0) > Number(val));
        return builder;
      },
      is(col: string, val: unknown) {
        filters.push((r) => (val === null ? r[col] === null || r[col] === undefined : r[col] === val));
        return builder;
      },
      in(col: string, vals: unknown[]) {
        filters.push((r) => vals.includes(r[col]));
        return builder;
      },
      order(col: string, opts?: { ascending?: boolean }) {
        orderKey = col;
        orderAsc = opts?.ascending !== false;
        return builder;
      },
      limit(n: number) {
        limitNum = n;
        return builder;
      },
      single() {
        isSingle = true;
        return builder;
      },
      maybeSingle() {
        isMaybeSingle = true;
        return builder;
      },
      then(
        onFulfilled?: (v: unknown) => unknown,
        onRejected?: (e: unknown) => unknown
      ) {
        return Promise.resolve(execute()).then(onFulfilled, onRejected);
      },
    };

    return builder;
  }

  const client = {
    from: (table: string) => makeQuery(table),
  } as unknown as SupabaseClient;

  return { client, db };
}

test("Phase 3: AgentStreamBus SSE wire format, secret redaction & reconnect replay (afterSeq)", async () => {
  const { client } = createStatefulSupabase();
  const bus = new AgentStreamBus(client);
  const runId = crypto.randomUUID();
  bus.registerRun(runId);

  await bus.emit(runId, STORE_A, {
    type: "run.started",
    runId,
    threadId: "t-1",
    mode: "PUBLIC_MERCHANT",
    modelTier: "tier1",
    providerId: "google",
    modelId: "gemini-3-flash-preview",
  });

  const leakedEvent = await bus.emit(runId, STORE_A, {
    type: "text.delta",
    messageId: "m-1",
    delta: "Never print sk-proj-supersecretkey1234567890 here",
  });
  assert.equal(
    leakedEvent.type === "text.delta" && !leakedEvent.delta.includes("sk-proj-supersecret"),
    true,
    "SSE stream events must strip secret tokens before delivery or persistence"
  );

  await bus.emit(runId, STORE_A, {
    type: "status.step",
    stepId: "s-1",
    label: "Checking product",
    state: "done",
    durationMs: 12,
  });

  await bus.emit(runId, STORE_A, {
    type: "run.completed",
    runId,
    threadId: "t-1",
    finalText: "All done.",
  });
  bus.markClosed(runId);

  // Reconnect with afterSeq = 2 -> must replay ONLY seq 3 & seq 4
  const stream = bus.createReplayStream({ runId, afterSeq: 2 });
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let rawSse = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    rawSse += decoder.decode(value, { stream: true });
  }

  assert.equal(rawSse.includes("id: 1\n"), false);
  assert.equal(rawSse.includes("id: 2\n"), false);
  assert.equal(rawSse.includes("id: 3\nevent: status.step\n"), true);
  assert.equal(rawSse.includes("id: 4\nevent: run.completed\n"), true);
});

test("Phase 3: Tier 1 execution -> Audit snapshot -> /undo deterministic rollback", async () => {
  const { client, db } = createStatefulSupabase();
  const service = new AgentRunService(client);

  let stepCount = 0;
  const runResult = await service.executeRun({
    identity: merchantA,
    supabase: client,
    message: "Set Classic Weight Hoodie price to 3500",
    executionMode: "auto",
    customStepStreamer: async ({ onTextDelta }) => {
      stepCount++;
      if (stepCount === 1) {
        return {
          text: "",
          toolCalls: [
            {
              toolCallId: "call-price-1",
              toolName: "catalog_update_product",
              input: { productId: PROD_1, price: 3500 },
            },
          ],
          metrics: {
            inputTokens: 150,
            cachedTokens: 80,
            outputTokens: 30,
            reasoningTokens: 0,
            latencyMs: 120,
            estimatedCostUsd: 0.0001,
            cacheHitRatio: 0.53,
            modelTier: "tier1",
            providerId: "google",
            modelId: "gemini-3-flash-preview",
          },
        };
      }
      await onTextDelta("Updated Classic Weight Hoodie price to 3,500.");
      return {
        text: "Updated Classic Weight Hoodie price to 3,500.",
        toolCalls: [],
        metrics: {
          inputTokens: 120,
          cachedTokens: 90,
          outputTokens: 15,
          reasoningTokens: 0,
          latencyMs: 90,
          estimatedCostUsd: 0.00005,
          cacheHitRatio: 0.75,
          modelTier: "tier1",
          providerId: "google",
          modelId: "gemini-3-flash-preview",
        },
      };
    },
  });

  assert.equal(runResult.status, "COMPLETED");
  assert.equal(db.products[0].price, 3500);
  assert.equal(db.agent_audit_logs.length, 1);
  assert.equal(db.agent_audit_logs[0].rollback_status, "AVAILABLE");

  // Invoke /undo slash command in same thread
  const undoRes = await tryHandleHitlSlashCommand({
    message: "/undo",
    identity: merchantA,
    supabase: client,
    threadId: runResult.threadId,
  });

  assert.ok(undoRes?.handled);
  assert.equal(undoRes?.command, "undo");
  assert.equal(db.products[0].price, 2500, "Rollback must restore exact prior price");
  assert.equal(db.agent_audit_logs[0].rollback_status, "ROLLED_BACK");

  // Running /undo again should not roll back an already rolled-back entry
  const secondUndo = await tryHandleHitlSlashCommand({
    message: "/undo",
    identity: merchantA,
    supabase: client,
    threadId: runResult.threadId,
  });
  assert.equal(
    secondUndo?.finalText.includes("No rollback-eligible action"),
    true
  );
});

test("Phase 3: Tier 2 AWAITING_APPROVAL -> Cross-Tenant Block -> /approve Frozen Args & Resume", async () => {
  const { client, db } = createStatefulSupabase();
  const service = new AgentRunService(client);

  const runResult = await service.executeRun({
    identity: merchantA,
    supabase: client,
    message: `Delete product ${PROD_1}`,
    executionMode: "auto",
    customStepStreamer: async () => ({
      text: "",
      toolCalls: [
        {
          toolCallId: "call-del-1",
          toolName: "catalog_delete_product",
          input: { productId: PROD_1 },
        },
      ],
      metrics: {
        inputTokens: 200,
        cachedTokens: 0,
        outputTokens: 40,
        reasoningTokens: 0,
        latencyMs: 140,
        estimatedCostUsd: 0.0002,
        cacheHitRatio: 0,
        modelTier: "tier1",
        providerId: "google",
        modelId: "gemini-3-flash-preview",
      },
    }),
  });

  assert.equal(runResult.status, "AWAITING_APPROVAL");
  assert.ok(runResult.approvalId);
  assert.equal(db.products.length, 1, "Product must NOT be deleted before approval");
  assert.equal(db.agent_approvals[0].status, "PENDING");

  // Cross-tenant attacker (merchantB) tries to approve merchantA's action -> must throw 403
  const mgr = new ApprovalManager(client);
  await assert.rejects(
    async () => {
      await mgr.approveAndResume({
        runId: runResult.runId,
        approvalId: runResult.approvalId,
        identity: merchantB,
      });
    },
    (err: unknown) =>
      (err instanceof AgentAuthError || err instanceof ApprovalError) && err.status === 403
  );

  // Legitimate merchantA approves via ApprovalManager & resumes cleanly
  const streamedEvents: TypedStreamEvent[] = [];
  const approveRes = await mgr.approveAndResume({
    runId: runResult.runId,
    approvalId: runResult.approvalId,
    identity: merchantA,
    onEvent: (ev) => streamedEvents.push(ev),
    customStepStreamer: async ({ onTextDelta }) => {
      await onTextDelta("Confirmed: deleted Classic Weight Hoodie with undo snapshot saved.");
      return {
        text: "Confirmed: deleted Classic Weight Hoodie with undo snapshot saved.",
        toolCalls: [],
        metrics: {
          inputTokens: 180,
          cachedTokens: 100,
          outputTokens: 20,
          reasoningTokens: 0,
          latencyMs: 100,
          estimatedCostUsd: 0.0001,
          cacheHitRatio: 0.55,
          modelTier: "tier1",
          providerId: "google",
          modelId: "gemini-3-flash-preview",
        },
      };
    },
  });

  assert.equal(approveRes.status, "COMPLETED");
  assert.equal(db.products.length, 0, "Frozen Tier 2 action must execute upon approval");
  assert.equal(db.agent_approvals[0].status, "EXECUTED");
  assert.equal(db.agent_runs[0].status, "COMPLETED");
  assert.ok(approveRes.undoAuditId);
  assert.ok(streamedEvents.some((e) => e.type === "tool.result"));
  assert.ok(streamedEvents.some((e) => e.type === "run.completed"));

  // Even after Tier 2 deletion, 1-click Undo restores the deleted product!
  const restoreRes = await mgr.undoAuditLog({
    auditId: approveRes.undoAuditId!,
    identity: merchantA,
  });
  assert.equal(restoreRes.success, true);
  assert.equal(db.products.length, 1);
  assert.equal(db.products[0].id, PROD_1);
});

test("Phase 3: /reject cancels pending approval without mutating data; Tier 3 enforces typed confirmation", async () => {
  const { client, db } = createStatefulSupabase();
  const service = new AgentRunService(client);
  const mgr = new ApprovalManager(client);

  // 1. Tier 2 -> /reject
  const pausedRun = await service.executeRun({
    identity: merchantA,
    supabase: client,
    message: `Remove ${PROD_1}`,
    executionMode: "auto",
    customStepStreamer: async () => ({
      text: "",
      toolCalls: [
        {
          toolCallId: "call-del-reject",
          toolName: "catalog_delete_product",
          input: { productId: PROD_1 },
        },
      ],
      metrics: {
        inputTokens: 100,
        cachedTokens: 0,
        outputTokens: 20,
        reasoningTokens: 0,
        latencyMs: 50,
        estimatedCostUsd: 0.0001,
        cacheHitRatio: 0,
        modelTier: "tier1",
        providerId: "google",
        modelId: "gemini-3-flash-preview",
      },
    }),
  });

  const rejectRes = await tryHandleHitlSlashCommand({
    message: "/reject Changed my mind",
    identity: merchantA,
    supabase: client,
    threadId: pausedRun.threadId,
  });
  assert.equal(rejectRes?.status, "CANCELLED");
  assert.equal(db.products.length, 1, "Rejected action must leave product intact");

  // 2. Tier 3 founder_purge_store -> requires exact typed confirmation `DELETE demo-client`
  const founderRunId = crypto.randomUUID();
  const founderThreadId = crypto.randomUUID();
  db.agent_threads.push({
    id: founderThreadId,
    store_id: null,
    user_id: founderOwner.userId,
    role_mode: "FOUNDER_OWNER",
  });
  db.agent_runs.push({
    id: founderRunId,
    thread_id: founderThreadId,
    store_id: null,
    user_id: founderOwner.userId,
    role_mode: "FOUNDER_OWNER",
    mode: "turbo",
    status: "RUNNING",
  });

  const diff = await axesToolRegistry
    .getTool("founder_purge_store")!
    .buildDryRunDiff!(
    {
      identity: founderOwner,
      storeId: null,
      supabase: client,
      runId: founderRunId,
      callId: "c-t3",
      idempotencyKey: "k-t3",
      executionMode: "turbo",
      activePacks: new Set<ToolPackId>(["founder_ops"]),
    },
    { targetStoreId: CLIENT_STORE, reason: "Abandoned test tenant" }
  );

  const { approvalId: t3Id } = await mgr.createPendingApproval({
    runId: founderRunId,
    threadId: founderThreadId,
    identity: founderOwner,
    callId: "c-t3",
    toolName: "founder_purge_store",
    riskTier: 3,
    args: { targetStoreId: CLIENT_STORE, reason: "Abandoned test tenant" },
    diff,
    idempotencyKey: "k-t3",
    stateSnapshot: {
      messages: [],
      activePacks: ["core", "founder_ops"],
      pendingCall: {
        toolCallId: "c-t3",
        toolName: "founder_purge_store",
        input: { targetStoreId: CLIENT_STORE, reason: "Abandoned test tenant" },
      },
    },
  });

  // Wrong phrase throws 400
  await assert.rejects(
    async () => {
      await mgr.approveAndResume({
        runId: founderRunId,
        approvalId: t3Id,
        identity: founderOwner,
        typedConfirmation: "yes delete it",
      });
    },
    (err: unknown) => err instanceof ApprovalError && err.status === 400
  );
  assert.equal(db.stores.some((s) => s.id === CLIENT_STORE), true);

  // Exact confirmation phrase succeeds
  const purgeRes = await mgr.approveAndResume({
    runId: founderRunId,
    approvalId: t3Id,
    identity: founderOwner,
    typedConfirmation: "DELETE demo-client",
    customStepStreamer: async () => ({
      text: "Client store purged.",
      toolCalls: [],
      metrics: {
        inputTokens: 100,
        cachedTokens: 0,
        outputTokens: 10,
        reasoningTokens: 0,
        latencyMs: 50,
        estimatedCostUsd: 0.0001,
        cacheHitRatio: 0,
        modelTier: "tier2",
        providerId: "google",
        modelId: "gemini-3.1-pro-preview",
      },
    }),
  });
  assert.equal(purgeRes.status, "COMPLETED");
  assert.equal(db.stores.some((s) => s.id === CLIENT_STORE), false);
});

test("Phase 3: Mid-run abort signal cancels cleanly", async () => {
  const { client } = createStatefulSupabase();
  const bus = new AgentStreamBus(client);
  const runId = crypto.randomUUID();
  const controller = bus.registerRun(runId);

  const events: Array<{ type: string }> = [];
  const engine = new OrchestratorEngine();

  const runPromise = engine.run({
    runId,
    threadId: "t-abort",
    identity: merchantA,
    supabase: client,
    message: "Audit my whole store carefully",
    history: [],
    executionMode: "auto",
    abortSignal: controller.signal,
    customStepStreamer: async () => {
      bus.abortRun(runId);
      const err = new Error("Aborted");
      err.name = "AbortError";
      throw err;
    },
    onEvent: (ev) => {
      events.push(ev);
    },
  });

  const outcome = await runPromise;
  assert.equal(outcome.status, "CANCELLED");
  assert.equal(events.some((e) => e.type === "run.error"), true);
});
