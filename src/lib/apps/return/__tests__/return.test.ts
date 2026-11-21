import assert from "assert";
import {
  ReturnService,
  ReturnCase,
  ReturnPolicy,
  ReturnLine,
  ReturnEvent,
} from "../service";

function createMockClient() {
  const policies: ReturnPolicy[] = [];
  const cases: ReturnCase[] = [];
  const lines: ReturnLine[] = [];
  const events: ReturnEvent[] = [];

  return {
    from: (table: string) => {
      let currentFilter: any = {};
      let orderField: string | null = null;
      let orderAscending = true;
      let limitCount: number | null = null;
      let updatePayload: any = null;

      const getTable = (): any[] => {
        if (table === "return_policies") return policies;
        if (table === "return_cases") return cases;
        if (table === "return_lines") return lines;
        if (table === "return_events") return events;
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

async function runReturnTests() {
  console.log("=== RUNNING RETURN APP VALIDATION SUITE ===");
  const storeId = "store-return-test-01";
  const mockClient = createMockClient();
  const service = new ReturnService(mockClient as any);

  // 1. Initialize Policy
  console.log("\n[Test 1] Return Policy Initialization...");
  const policy = await service.getOrCreatePolicy(storeId);
  assert.strictEqual(policy.window_days, 30);
  assert.strictEqual(policy.allow_refund_original, true);
  console.log("✓ Return policy initialized with 30-day window");

  // 2. Server-side Eligibility: Order Age Guard
  console.log("\n[Test 2] Order Age Window Eligibility Guard...");
  const fiftyDaysAgo = new Date(Date.now() - 50 * 24 * 60 * 60 * 1000).toISOString();
  try {
    await service.createReturnCase(storeId, {
      orderId: "order-old-50d",
      orderCreatedAt: fiftyDaysAgo,
      resolutionType: "store_credit",
      lines: [{ title: "Linen Shirt", quantity: 1, reasonCode: "wrong_size", itemCondition: "opened", unitPriceCents: 6000 }],
    });
    assert.fail("Should have rejected return outside 30-day window");
  } catch (err: any) {
    assert.match(err.message, /30-day return eligibility window/);
    console.log("✓ Lapsed order return rejected: " + err.message);
  }

  // 3. Server-side Eligibility: Return Quantity Guard
  console.log("\n[Test 3] Return Quantity Exceeding Purchased Guard...");
  try {
    await service.createReturnCase(storeId, {
      orderId: "order-qty-test",
      orderCreatedAt: new Date().toISOString(),
      resolutionType: "store_credit",
      lines: [
        {
          title: "Winter Parka",
          quantity: 2,
          purchasedQuantity: 1, // Only 1 purchased!
          reasonCode: "changed_mind",
          itemCondition: "unopened",
          unitPriceCents: 15000,
        },
      ],
    });
    assert.fail("Should have rejected excess return quantity");
  } catch (err: any) {
    assert.match(err.message, /Only 1 were purchased/);
    console.log("✓ Excessive quantity rejected: " + err.message);
  }

  // 4. Valid Return Request Creation (RMA Generation)
  console.log("\n[Test 4] Valid Return Case & RMA Generation...");
  const returnCase = await service.createReturnCase(storeId, {
    orderId: "order-valid-101",
    customerId: "cust-elena",
    orderCreatedAt: new Date().toISOString(),
    resolutionType: "store_credit",
    customerNote: "Fit was slightly too loose",
    lines: [
      {
        title: "Cashmere Sweater",
        quantity: 1,
        purchasedQuantity: 1,
        reasonCode: "wrong_size",
        itemCondition: "opened",
        unitPriceCents: 12000, // $120.00
      },
    ],
  });

  assert.ok(returnCase.id, "Return case has an ID");
  assert.ok(returnCase.rma_number.startsWith("RMA-"), "RMA number format RMA-XXXX-YYYY");
  assert.strictEqual(returnCase.status, "requested");
  assert.strictEqual(returnCase.refund_amount_cents, 12000);
  assert.strictEqual(returnCase.lines?.length, 1);
  assert.strictEqual(returnCase.events?.length, 1);
  console.log(`✓ Return case created with RMA: ${returnCase.rma_number}`);

  // 5. Lifecycle Transitions & Restock Disposition
  console.log("\n[Test 5] Lifecycle Transitions (Requested -> Approved -> Received -> Resolved)...");
  // Step A: Approve
  const approved = await service.transitionCaseStatus(storeId, returnCase.id, {
    nextStatus: "approved",
    merchantNote: "Approved return. Prepaid return label generated.",
  });
  assert.strictEqual(approved.status, "approved");

  // Step B: Received
  const received = await service.transitionCaseStatus(storeId, returnCase.id, {
    nextStatus: "received",
    merchantNote: "Parcel scanned at return center",
  });
  assert.strictEqual(received.status, "received");

  // Step C: Resolved with inventory restock disposition
  const resolved = await service.transitionCaseStatus(storeId, returnCase.id, {
    nextStatus: "resolved",
    restockDisposition: "restock",
    merchantNote: "Item inspected in pristine condition. Restocked to sellable inventory.",
  });
  assert.strictEqual(resolved.status, "resolved");
  assert.strictEqual(resolved.restock_disposition, "restock");
  assert.ok(resolved.events && resolved.events.length >= 4);
  console.log("✓ Return lifecycle traversed cleanly to 'resolved' with 'restock' disposition");

  // 6. Public Safe RMA Inquiry
  console.log("\n[Test 6] Public Storefront RMA Inquiry...");
  const publicRMA = await service.lookupRMA(storeId, returnCase.rma_number);
  assert.ok(publicRMA);
  assert.strictEqual(publicRMA.rma_number, returnCase.rma_number);
  assert.strictEqual(publicRMA.status, "resolved");
  console.log("✓ Customer portal lookup verified");

  // 7. Analytics
  console.log("\n[Test 7] Return Analytics...");
  const analytics = await service.getReturnAnalytics(storeId);
  assert.strictEqual(analytics.totalCasesCount, 1);
  assert.strictEqual(analytics.resolvedCount, 1);
  assert.strictEqual(analytics.totalRefundedCents, 12000);
  assert.strictEqual(analytics.reasonsBreakdown["wrong_size"], 1);
  console.log("✓ Return analytics verified");

  console.log("\n🎉 ALL RETURN TESTS PASSED WITH 100% SUCCESS!");
}

runReturnTests().catch((err) => {
  console.error("Return test failed:", err);
  process.exit(1);
});
