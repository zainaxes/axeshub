import assert from "assert";
import { RestockService } from "../service";

function createMockClient() {
  const subscriptions: any[] = [];
  const cycles: any[] = [];
  const products: any[] = [
    {
      id: "prod-sold-out-watch",
      store_id: "store-test-restock-1",
      title: "Limited Edition Pilot Watch",
      inventory_quantity: 0,
    },
  ];

  return {
    from: (table: string) => {
      let currentFilter: any = {};
      let orderField: string | null = null;
      let orderAscending = true;
      let isHeadCount = false;

      const chain: any = {
        select: (columns = "*", options?: any) => {
          if (options?.head && options?.count === "exact") {
            isHeadCount = true;
          }
          return chain;
        },
        eq: (col: string, val: any) => {
          currentFilter[col] = val;
          return chain;
        },
        is: (col: string, val: any) => {
          currentFilter[col] = val;
          return chain;
        },
        in: (col: string, values: any[]) => {
          return {
            then: (resolve: any) => {
              const target = getTable();
              for (const row of target) {
                if (values.includes(row[col])) {
                  // Apply any pending updates
                }
              }
              resolve({ error: null });
            },
          };
        },
        order: (col: string, opts?: { ascending?: boolean }) => {
          orderField = col;
          orderAscending = opts?.ascending !== false;
          return chain;
        },
        maybeSingle: async () => {
          let target = getTable();
          for (const [k, v] of Object.entries(currentFilter)) {
            target = target.filter((item) => item[k] === v);
          }
          return { data: target[0] || null, error: null };
        },
        single: async () => {
          let target = getTable();
          for (const [k, v] of Object.entries(currentFilter)) {
            target = target.filter((item) => item[k] === v);
          }
          if (target.length === 0) {
            return { data: null, error: new Error("Record not found") };
          }
          return { data: target[0], error: null };
        },
        insert: (data: any) => {
          const rows = Array.isArray(data) ? data : [data];
          const target = getTable();
          const createdRows = rows.map((r) => ({
            id: r.id || `mock-id-${Date.now()}-${Math.random().toString(36).substring(7)}`,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            ...r,
          }));
          target.push(...createdRows);

          return {
            select: () => ({
              single: async () => ({ data: createdRows[0], error: null }),
            }),
            then: (resolve: any) => resolve({ data: createdRows, error: null }),
          };
        },
        update: (updates: any) => {
          const updateChain: any = {
            eq: (col: string, val: any) => {
              currentFilter[col] = val;
              const target = getTable();
              let updatedRow: any = null;
              for (const row of target) {
                if (row[col] === val) {
                  Object.assign(row, updates);
                  updatedRow = row;
                }
              }
              return {
                select: () => ({
                  maybeSingle: async () => ({ data: updatedRow, error: null }),
                  single: async () => ({ data: updatedRow, error: null }),
                }),
                then: (resolve: any) => resolve({ error: null }),
              };
            },
            in: (col: string, values: any[]) => {
              const target = getTable();
              for (const row of target) {
                if (values.includes(row[col])) {
                  Object.assign(row, updates);
                }
              }
              return Promise.resolve({ error: null });
            },
          };
          return updateChain;
        },
        then: (resolve: any) => {
          let target = [...getTable()];
          for (const [k, v] of Object.entries(currentFilter)) {
            target = target.filter((item) => item[k] === v);
          }
          if (isHeadCount) {
            resolve({ count: target.length, error: null });
          } else {
            resolve({ data: target, error: null });
          }
        },
      };

      function getTable(): any[] {
        if (table === "restock_subscriptions") return subscriptions;
        if (table === "restock_cycles") return cycles;
        if (table === "products") return products;
        return [];
      }

      return chain;
    },
  } as any;
}

async function runTests() {
  console.log("1. Setting up Restock Service Test Fixture...");
  const mockClient = createMockClient();
  const service = new RestockService(mockClient);
  const storeId = "store-test-restock-1";

  console.log("2. Testing Waitlist Subscription & Idempotency...");
  const sub1 = await service.subscribe(storeId, {
    productId: "prod-sold-out-watch",
    email: "customer1@example.com",
    channel: "email",
  });
  assert.strictEqual(sub1.email, "customer1@example.com");
  assert.strictEqual(sub1.status, "pending");
  assert(sub1.unsubscribe_token.length >= 24);

  // Duplicate signup with same email & product
  const sub1Repeat = await service.subscribe(storeId, {
    productId: "prod-sold-out-watch",
    email: "customer1@example.com",
  });
  assert.strictEqual(sub1Repeat.id, sub1.id, "Duplicate signup must return existing subscription");

  // 2nd subscriber
  await service.subscribe(storeId, {
    productId: "prod-sold-out-watch",
    email: "customer2@example.com",
  });
  console.log("   ✓ Subscription idempotency verified.");

  console.log("3. Testing Unsubscribe Token Handler...");
  const unsubSuccess = await service.unsubscribe(sub1.unsubscribe_token);
  assert.strictEqual(unsubSuccess, true, "Unsubscribe must succeed with valid token");
  console.log("   ✓ Revocable unsubscribe token verified.");

  console.log("4. Testing Zero-Inventory Guard (No False Alarms)...");
  // Trigger cycle with 0 inventory -> should NOT notify
  const zeroResult = await service.triggerRestockCycle(storeId, "prod-sold-out-watch", null, 0);
  assert.strictEqual(zeroResult.notifiedCount, 0);
  assert.strictEqual(zeroResult.cycleId, null);
  console.log("   ✓ Zero-inventory false alarm protection verified.");

  console.log("5. Testing Restock Cycle Execution...");
  // Trigger restock with 15 units available
  // Note: sub1 was unsubscribed; only sub2 is pending
  const restockResult = await service.triggerRestockCycle(storeId, "prod-sold-out-watch", null, 15);
  assert.strictEqual(restockResult.notifiedCount, 1);
  assert(restockResult.cycleId !== null);

  // Re-running cycle immediately should notify 0 (already notified)
  const repeatCycle = await service.triggerRestockCycle(storeId, "prod-sold-out-watch", null, 15);
  assert.strictEqual(repeatCycle.notifiedCount, 0, "Already notified subscribers must not be alerted again");
  console.log("   ✓ Restock cycle execution and duplicate suppression verified.");

  console.log("6. Testing Analytics & Waitlist Metrics...");
  const analytics = await service.getRestockAnalytics(storeId);
  assert.strictEqual(analytics.totalNotified, 1);
  assert.strictEqual(analytics.totalCycles, 1);
  console.log("   ✓ Restock analytics and demand tracking verified.");

  console.log("ALL RESTOCK APP TESTS PASSED!");
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
