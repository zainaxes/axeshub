import assert from "assert";
import {
  CohortService,
  CustomerSegment,
  SegmentSnapshot,
  SegmentMembership,
  CustomerEvaluationData,
} from "../service";

function createMockClient() {
  const segments: CustomerSegment[] = [];
  const snapshots: SegmentSnapshot[] = [];
  const memberships: SegmentMembership[] = [];
  const runs: any[] = [];

  return {
    from: (table: string) => {
      let currentFilter: any = {};
      let orderField: string | null = null;
      let orderAscending = true;
      let limitCount: number | null = null;
      let updatePayload: any = null;

      const getTable = (): any[] => {
        if (table === "customer_segments") return segments;
        if (table === "segment_snapshots") return snapshots;
        if (table === "segment_memberships") return memberships;
        if (table === "segment_runs") return runs;
        return [];
      };

      const chain: any = {
        select: (cols = "*") => {
          return chain;
        },
        eq: (col: string, val: any) => {
          currentFilter[col] = val;
          return chain;
        },
        order: (col: string, opts?: { ascending?: boolean }) => {
          orderField = col;
          orderAscending = opts?.ascending !== false;
          return chain;
        },
        limit: (n: number) => {
          limitCount = n;
          return chain;
        },
        insert: (records: any | any[]) => {
          const recs = Array.isArray(records) ? records : [records];
          const target = getTable();
          const insertedRows: any[] = [];
          for (const rec of recs) {
            const row = {
              id: rec.id || `gen-${Math.random().toString(36).substring(2, 9)}`,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
              ...rec,
            };
            target.push(row);
            insertedRows.push(row);
          }
          return {
            select: () => ({
              single: async () => ({ data: insertedRows[0], error: null }),
            }),
            then: (resolve: any) => resolve({ data: insertedRows, error: null }),
          };
        },
        update: (payload: any) => {
          updatePayload = payload;
          return chain;
        },
        delete: () => {
          return {
            eq: (col1: string, val1: any) => ({
              eq: (col2: string, val2: any) => {
                const target = getTable();
                for (let i = target.length - 1; i >= 0; i--) {
                  if (target[i][col1] === val1 && target[i][col2] === val2) {
                    target.splice(i, 1);
                  }
                }
                return Promise.resolve({ error: null });
              },
            }),
          };
        },
        maybeSingle: async () => {
          let target = getTable();
          for (const [k, v] of Object.entries(currentFilter)) {
            target = target.filter((item: any) => item[k] === v);
          }
          if (updatePayload) {
            for (const item of target) {
              Object.assign(item, updatePayload, { updated_at: new Date().toISOString() });
            }
          }
          return { data: target[0] || null, error: null };
        },
        single: async () => {
          let target = getTable();
          for (const [k, v] of Object.entries(currentFilter)) {
            target = target.filter((item: any) => item[k] === v);
          }
          if (updatePayload) {
            for (const item of target) {
              Object.assign(item, updatePayload, { updated_at: new Date().toISOString() });
            }
          }
          if (!target[0]) {
            return { data: null, error: new Error("Row not found") };
          }
          return { data: target[0], error: null };
        },
        then: (resolve: any) => {
          let target = getTable();
          for (const [k, v] of Object.entries(currentFilter)) {
            target = target.filter((item: any) => item[k] === v);
          }
          if (orderField) {
            target = [...target].sort((a: any, b: any) => {
              if (orderAscending) return a[orderField!] > b[orderField!] ? 1 : -1;
              return a[orderField!] < b[orderField!] ? 1 : -1;
            });
          }
          if (limitCount) {
            target = target.slice(0, limitCount);
          }
          if (updatePayload) {
            for (const item of target) {
              Object.assign(item, updatePayload, { updated_at: new Date().toISOString() });
            }
            return resolve({ data: target, error: null });
          }
          return resolve({ data: target, error: null });
        },
      };

      return chain;
    },
  };
}

async function runCohortTests() {
  console.log("=== RUNNING COHORT APP VALIDATION SUITE ===");
  const storeId = "store-cohort-test-01";
  const mockClient = createMockClient();
  const service = new CohortService(mockClient as any);

  // 1. Pure Rule Evaluation Engine
  console.log("\n[Test 1] Pure Rule Evaluation Engine...");
  const customerAlice: CustomerEvaluationData = {
    id: "cust-alice",
    email: "alice@test.local",
    order_count: 4,
    total_spend_cents: 45000, // $450.00
    last_order_days_ago: 12,
    avg_order_value_cents: 11250, // $112.50
    marketing_consent: true,
  };

  const customerBob: CustomerEvaluationData = {
    id: "cust-bob",
    email: "bob@test.local",
    order_count: 1,
    total_spend_cents: 3500, // $35.00
    last_order_days_ago: 120, // 120 days ago (lapsed)
    avg_order_value_cents: 3500,
    marketing_consent: false,
  };

  // Rule: Champions (orders >= 3 AND spend >= $300 AND last order <= 30 days)
  const championsTemplate = CohortService.getRFMTemplates().find((t) => t.rfm_category === "champions")!;
  const aliceChampionsResult = CohortService.evaluateCustomer(customerAlice, championsTemplate.rules);
  assert.strictEqual(aliceChampionsResult.matches, true, "Alice qualifies as Champion");
  assert.strictEqual(aliceChampionsResult.reasons.length, 3);

  const bobChampionsResult = CohortService.evaluateCustomer(customerBob, championsTemplate.rules);
  assert.strictEqual(bobChampionsResult.matches, false, "Bob does not qualify as Champion");
  console.log("✓ Rule engine evaluated Champions criteria correctly");

  // Rule: At Risk (orders >= 1 AND last order > 90 days)
  const atRiskTemplate = CohortService.getRFMTemplates().find((t) => t.rfm_category === "at_risk")!;
  const bobAtRiskResult = CohortService.evaluateCustomer(customerBob, atRiskTemplate.rules);
  assert.strictEqual(bobAtRiskResult.matches, true, "Bob qualifies as At-Risk customer");

  const aliceAtRiskResult = CohortService.evaluateCustomer(customerAlice, atRiskTemplate.rules);
  assert.strictEqual(aliceAtRiskResult.matches, false, "Alice is recent buyer, not at risk");
  console.log("✓ Rule engine evaluated At-Risk criteria correctly");

  // 2. Create Segment and Snapshot Computation
  console.log("\n[Test 2] Segment Creation & Snapshot Recomputation...");
  const segment = await service.createSegment(storeId, {
    name: "Champions Segment",
    description: "Our most valuable high-frequency recent buyers",
    rfmCategory: "champions",
    rules: championsTemplate.rules,
  });

  assert.ok(segment.id, "Segment created with unique ID");
  assert.strictEqual(segment.name, "Champions Segment");
  assert.strictEqual(segment.status, "active");

  // Recompute against test customer dataset
  const recomputeRes = await service.recomputeSegmentMembers(storeId, segment.id, [
    customerAlice,
    customerBob,
  ]);

  assert.strictEqual(recomputeRes.memberCount, 1, "Only Alice qualifies");
  assert.deepStrictEqual(recomputeRes.matchingCustomerIds, ["cust-alice"]);
  assert.strictEqual(recomputeRes.snapshotVersion, 1, "First snapshot version is 1");
  console.log("✓ Snapshot recomputed with 1 qualifying member and versioned state");

  // 3. Second Recomputation with customer dataset change
  console.log("\n[Test 3] Snapshot Versioning on Subsequent Runs...");
  const customerCharlie: CustomerEvaluationData = {
    id: "cust-charlie",
    email: "charlie@test.local",
    order_count: 5,
    total_spend_cents: 60000,
    last_order_days_ago: 5,
    avg_order_value_cents: 12000,
    marketing_consent: true,
  };

  const recomputeRes2 = await service.recomputeSegmentMembers(storeId, segment.id, [
    customerAlice,
    customerBob,
    customerCharlie,
  ]);

  assert.strictEqual(recomputeRes2.memberCount, 2, "Alice and Charlie qualify");
  assert.strictEqual(recomputeRes2.snapshotVersion, 2, "Subsequent snapshot version incremented to 2");
  console.log("✓ Snapshot version incremented to v2 on subsequent run");

  // 4. Analytics & RFM Breakdown
  console.log("\n[Test 4] Analytics & RFM Category Breakdown...");
  const analytics = await service.getCohortAnalytics(storeId);
  assert.strictEqual(analytics.totalSegmentsCount, 1);
  assert.strictEqual(analytics.totalSegmentedMembers, 2);
  assert.strictEqual(analytics.rfmBreakdown["champions"], 2);
  console.log("✓ Aggregated cohort analytics verified");

  console.log("\n🎉 ALL COHORT TESTS PASSED WITH 100% SUCCESS!");
}

runCohortTests().catch((err) => {
  console.error("Cohort test failed:", err);
  process.exit(1);
});
