import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AgentAuthError } from "../auth/rbac";
import { FounderMemoryService } from "../founder/memory-service";
import { generateProactiveStarterCards } from "../founder/starter-cards";
import { AgentJobQueue } from "../jobs/queue";
import { AgentRunService } from "../runtime/run-service";
import { routeAgentRequest } from "../orchestrator/router";
import type { AgentIdentity } from "../types";

const STORE_A = "11111111-1111-4111-8111-111111111111";
const STORE_B = "99999999-9999-4999-8999-999999999999";
const MERCHANT_UID = "33333333-3333-4333-8333-333333333333";
const FOUNDER_UID = "55555555-5555-4555-8555-555555555555";

const merchantA: AgentIdentity = {
  roleMode: "PUBLIC_MERCHANT",
  userId: MERCHANT_UID,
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
};

const founderOwner: AgentIdentity = {
  roleMode: "FOUNDER_OWNER",
  userId: FOUNDER_UID,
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

const shopperIdentity: AgentIdentity = {
  roleMode: "PUBLIC_SHOPPER",
  userId: null,
  userEmail: null,
  customerId: null,
  customerEmail: null,
  storeId: STORE_A,
  storeName: "Alpha Goods",
  storeSlug: "alpha-goods",
  isSuperAdmin: false,
  founderMfaVerified: false,
  authSource: "anonymous_storefront",
};

type Row = Record<string, unknown>;

function createStatefulSupabase() {
  const db: Record<string, Row[]> = {
    stores: [
      { id: STORE_A, name: "Alpha Goods", slug: "alpha-goods", created_at: new Date().toISOString() },
    ],
    products: [
      { id: "p-1", store_id: STORE_A, name: "Tee", stock_quantity: 2, status: "published", price: 1200 },
    ],
    orders: [
      { id: "o-1", store_id: STORE_A, fulfillment_status: "unfulfilled", total_price: 2400 },
    ],
    store_errors: [
      { id: "e-1", store_slug: "alpha-goods", severity: "critical", is_resolved: false },
    ],
    agent_approvals: [],
    agent_memories: [],
    agent_jobs: [],
    agent_threads: [],
    agent_messages: [],
    agent_runs: [],
    agent_run_events: [],
    agent_usage_ledger: [],
    axes_agent_notifications: [],
  };

  function makeQuery(table: string) {
    let op: "select" | "insert" | "update" | "delete" = "select";
    let payload: Row | Row[] | null = null;
    const filters: Array<(r: Row) => boolean> = [];
    let orderKey: string | null = null;
    let orderAsc = true;
    let limitNum: number | null = null;
    let isSingle = false;
    let isMaybeSingle = false;

    const applyFilters = (rows: Row[]) => rows.filter((r) => filters.every((fn) => fn(r)));

    const execute = () => {
      const tbl = db[table] || (db[table] = []);
      if (op === "insert") {
        const items = (Array.isArray(payload) ? payload : [payload!]).map((item) => ({
          id: item.id || crypto.randomUUID(),
          created_at: item.created_at || new Date().toISOString(),
          attempts: item.attempts ?? 0,
          max_attempts: item.max_attempts ?? 3,
          ...item,
        }));
        tbl.push(...items);
        return { data: isSingle || isMaybeSingle ? structuredClone(items[0]) : structuredClone(items), error: null };
      }
      if (op === "update") {
        const matching = applyFilters(tbl);
        for (const r of matching) Object.assign(r, payload || {});
        return {
          data: isSingle || isMaybeSingle ? (matching[0] ? structuredClone(matching[0]) : null) : structuredClone(matching),
          error: null,
        };
      }
      if (op === "delete") {
        const matching = applyFilters(tbl);
        const set = new Set(matching);
        db[table] = tbl.filter((r) => !set.has(r));
        return { data: structuredClone(matching), error: null };
      }

      let rows = [...applyFilters(tbl)];
      if (orderKey) {
        const k = orderKey;
        rows.sort((a, b) => {
          const va = a[k] ?? "";
          const vb = b[k] ?? "";
          return va === vb ? 0 : (va < vb ? -1 : 1) * (orderAsc ? 1 : -1);
        });
      }
      if (limitNum !== null) rows = rows.slice(0, limitNum);
      if (isSingle) {
        return rows[0] ? { data: structuredClone(rows[0]), error: null } : { data: null, error: { message: "Not found" } };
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
      insert(d: Row | Row[]) {
        op = "insert";
        payload = d;
        return builder;
      },
      update(d: Row) {
        op = "update";
        payload = d;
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
      lte(col: string, val: unknown) {
        filters.push((r) => {
          const v = r[col];
          if (typeof val === "number") return Number(v ?? 0) <= val;
          return String(v ?? "") <= String(val);
        });
        return builder;
      },
      gte(col: string, val: unknown) {
        filters.push((r) => String(r[col] ?? "") >= String(val));
        return builder;
      },
      is(col: string, val: unknown) {
        filters.push((r) => (val === null ? r[col] === null || r[col] === undefined : r[col] === val));
        return builder;
      },
      or(expr: string) {
        filters.push((r) => {
          if (expr.includes("store_id.is.null") && (r.store_id === null || r.store_id === undefined)) {
            return true;
          }
          const eqMatch = expr.match(/store_id\.eq\.([0-9a-f-]+)/i);
          if (eqMatch && r.store_id === eqMatch[1]) return true;
          return false;
        });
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
      then(onFulfilled?: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) {
        return Promise.resolve(execute()).then(onFulfilled, onRejected);
      },
    };
    return builder;
  }

  const client = {
    from: (table: string) => makeQuery(table),
    auth: {
      admin: {
        getUserById: async (uid: string) => ({
          data: {
            user:
              uid === FOUNDER_UID
                ? { id: uid, email: "info.zainaxes@gmail.com" }
                : { id: uid, email: "merchant-a@axes.test" },
          },
          error: null,
        }),
      },
    },
  } as unknown as SupabaseClient;

  return { client, db };
}

test("Phase 5: Builtin + Custom Playbooks, RBAC Scope & Slash Trigger Expansion", async () => {
  const { client } = createStatefulSupabase();
  const memSvc = new FounderMemoryService(client);

  // Builtin Founder playbooks exist out-of-the-box & Tier 0 matches all 4
  const founderItems = await memSvc.list(founderOwner);
  const founderTriggers = new Set(founderItems.map((i) => i.triggerSlash));
  for (const cmd of ["/briefing", "/cod-sweep", "/store-audit", "/launch-check"]) {
    assert.equal(founderTriggers.has(cmd), true, `Missing founder playbook ${cmd}`);
    const decision = routeAgentRequest({ message: cmd, identity: founderOwner });
    assert.equal(decision.tier, "tier0", `Expected Tier 0 route for ${cmd}`);
  }

  // Public merchant CANNOT create founder-scoped memory
  await assert.rejects(
    async () => {
      await memSvc.upsert(merchantA, {
        scope: "founder",
        memoryKey: "escalated_rule",
        title: "Hack",
        content: "Should fail",
      });
    },
    (err: unknown) => err instanceof AgentAuthError && err.status === 403
  );

  // Store A creates custom playbook `/margin-check` -> executes via AgentRunService
  const savedPb = await memSvc.upsert(merchantA, {
    scope: "playbook",
    memoryKey: "margin_check",
    title: "Weekly Margin Check",
    content: "Inspect top SKUs and summarize low-margin products.",
    triggerSlash: "margin-check",
  });
  assert.equal(savedPb.triggerSlash, "/margin-check");

  // Store B cannot delete Store A memory
  await assert.rejects(
    async () => {
      await memSvc.remove(merchantB, savedPb.id);
    },
    (err: unknown) => err instanceof AgentAuthError && err.status === 403
  );

  let seenPrompt = "";
  const runner = new AgentRunService(client);
  const runOutcome = await runner.executeRun({
    identity: merchantA,
    supabase: client,
    message: "/margin-check last 7 days",
    customStepStreamer: async ({ messages }) => {
      seenPrompt = String(messages[messages.length - 1]?.content || "");
      return {
        text: "Margin report complete.",
        toolCalls: [],
        metrics: {
          inputTokens: 100,
          cachedTokens: 50,
          outputTokens: 15,
          reasoningTokens: 0,
          latencyMs: 50,
          estimatedCostUsd: 0.0001,
          cacheHitRatio: 0.5,
          modelTier: "tier1",
          providerId: "google",
          modelId: "gemini-3-flash-preview",
        },
      };
    },
  });

  assert.equal(runOutcome.status, "COMPLETED");
  assert.equal(seenPrompt.includes("Execute Playbook: Weekly Margin Check"), true);
  assert.equal(seenPrompt.includes("Parameters: last 7 days"), true);
});

test("Phase 5: Proactive Starter Cards telemetry scoping for Founder, Merchant & Shopper", async () => {
  const { client } = createStatefulSupabase();

  const founderCards = await generateProactiveStarterCards(client, founderOwner);
  assert.equal(founderCards.some((c) => c.prompt === "/errors" && c.severity === "critical"), true);
  assert.equal(founderCards.some((c) => c.prompt === "/briefing"), true);

  const merchantCards = await generateProactiveStarterCards(client, merchantA);
  assert.equal(merchantCards.some((c) => c.prompt === "/low-stock"), true);
  assert.equal(merchantCards.some((c) => c.prompt === "/cod-risk"), true);

  const shopperCards = await generateProactiveStarterCards(client, shopperIdentity);
  assert.equal(shopperCards.every((c) => !c.prompt.startsWith("/errors") && !c.prompt.startsWith("/briefing")), true);
});

test("Phase 5: AgentJobQueue recurring schedule, notification & creator privilege re-verification", async () => {
  const { client, db } = createStatefulSupabase();
  const queue = new AgentJobQueue(client);

  const job = await queue.enqueue(merchantA, {
    title: "Daily Digest Automation",
    prompt: "/digest",
    playbookSlug: "merchant_daily_digest",
    scheduleCron: "@daily",
    delayMinutes: 0,
  });
  assert.equal(job.status, "PENDING");

  // Cross-tenant cancel must throw 403
  await assert.rejects(
    async () => {
      await queue.cancel(merchantB, job.id);
    },
    (err: unknown) => err instanceof AgentAuthError && err.status === 403
  );

  // Poisoned row attempting FOUNDER_OWNER under merchantA's userId must be downgraded safely!
  db.agent_jobs.push({
    id: crypto.randomUUID(),
    store_id: STORE_A,
    created_by: MERCHANT_UID,
    role_mode: "FOUNDER_OWNER",
    job_type: "task",
    title: "Attempted privilege escalation cron",
    prompt: "/errors",
    schedule_cron: null,
    status: "PENDING",
    attempts: 0,
    max_attempts: 3,
    next_run_at: new Date(Date.now() - 1000).toISOString(),
    created_at: new Date().toISOString(),
  });

  const processed = await queue.processDueJobs({
    limit: 5,
    customStepStreamer: async ({ tools }) => {
      const names = tools.map((t) => t.name);
      assert.equal(
        names.some((n) => n.startsWith("founder_")),
        false,
        "Poisoned non-founder cron job must NEVER receive founder_* tools"
      );
      return {
        text: "Checked store status safely without founder privileges.",
        toolCalls: [],
        metrics: {
          inputTokens: 40,
          cachedTokens: 0,
          outputTokens: 10,
          reasoningTokens: 0,
          latencyMs: 25,
          estimatedCostUsd: 0.0001,
          cacheHitRatio: 0,
          modelTier: "tier1",
          providerId: "google",
          modelId: "gemini-3-flash-preview",
        },
      };
    },
  });

  assert.equal(processed.processed, 2);
  const digestJobRow = db.agent_jobs.find((j) => j.id === job.id);
  assert.equal(digestJobRow?.status, "PENDING", "Recurring @daily job reschedules back to PENDING");
  assert.ok(digestJobRow?.result_json);
  assert.equal(db.axes_agent_notifications.length, 2);
});
