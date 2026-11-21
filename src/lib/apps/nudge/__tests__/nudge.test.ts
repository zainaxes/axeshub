import assert from "assert";
import { NudgeService } from "../service";

function createMockClient() {
  const widgets: any[] = [];
  const sizeGuides: any[] = [];
  const events: any[] = [];
  const products: any[] = [
    {
      id: "prod-low-stock",
      store_id: "store-test-nudge-1",
      title: "Handmade Leather Wallet",
      inventory_quantity: 3,
    },
    {
      id: "prod-high-stock",
      store_id: "store-test-nudge-1",
      title: "Standard Canvas Tote",
      inventory_quantity: 45,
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
          return {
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
                  single: async () => ({ data: updatedRow, error: null }),
                }),
                then: (resolve: any) => resolve({ error: null }),
              };
            },
          };
        },
        delete: () => {
          return {
            eq: (col: string, val: any) => {
              currentFilter[col] = val;
              return {
                eq: (col2: string, val2: any) => {
                  currentFilter[col2] = val2;
                  removeRows();
                  return Promise.resolve({ error: null });
                },
                then: (resolve: any) => {
                  removeRows();
                  resolve({ error: null });
                },
              };
            },
          };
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
        if (table === "conversion_widgets") return widgets;
        if (table === "size_guides") return sizeGuides;
        if (table === "widget_events") return events;
        if (table === "products") return products;
        return [];
      }

      function removeRows() {
        const target = getTable();
        for (let i = target.length - 1; i >= 0; i--) {
          const row = target[i];
          let match = true;
          for (const [k, v] of Object.entries(currentFilter)) {
            if (row[k] !== v) match = false;
          }
          if (match) target.splice(i, 1);
        }
      }

      return chain;
    },
  } as any;
}

async function runTests() {
  console.log("1. Setting up Nudge Service Test Fixture...");
  const mockClient = createMockClient();
  const service = new NudgeService(mockClient);
  const storeId = "store-test-nudge-1";

  console.log("2. Testing Free Shipping Threshold Calculation...");
  // Create shipping bar widget with $75.00 threshold (7500 cents)
  await service.createWidget(storeId, {
    widget_type: "free_shipping_bar",
    title: "Free Shipping Goal Bar",
    settings: { threshold_cents: 7500 },
    is_enabled: true,
  });

  // Test partial cart ($50.00 = 5000 cents)
  const calc1 = await service.calculateShippingThreshold(storeId, 5000);
  assert.strictEqual(calc1.thresholdCents, 7500);
  assert.strictEqual(calc1.remainingCents, 2500);
  assert.strictEqual(calc1.progressPercent, 67);
  assert.strictEqual(calc1.isUnlocked, false);
  assert(calc1.message.includes("$25.00"));

  // Test fully unlocked cart ($80.00 = 8000 cents)
  const calc2 = await service.calculateShippingThreshold(storeId, 8000);
  assert.strictEqual(calc2.remainingCents, 0);
  assert.strictEqual(calc2.progressPercent, 100);
  assert.strictEqual(calc2.isUnlocked, true);
  assert(calc2.message.includes("unlocked"));
  console.log("   ✓ Server-authoritative shipping progress verified ($50 -> 67%, $80 -> 100%).");

  console.log("3. Testing Authentic Stock Urgency (No False Urgency)...");
  await service.createWidget(storeId, {
    widget_type: "stock_counter",
    title: "Real Stock Urgency",
    settings: { low_stock_threshold: 5 },
    is_enabled: true,
  });

  // Low stock item (inventory: 3)
  const lowStock = await service.evaluateStockStatus(storeId, "prod-low-stock");
  assert.strictEqual(lowStock.isLowStock, true);
  assert.strictEqual(lowStock.inventoryQuantity, 3);
  assert(lowStock.message?.includes("Only 3 left in stock"));

  // High stock item (inventory: 45) -> NO fake scarcity alert
  const highStock = await service.evaluateStockStatus(storeId, "prod-high-stock");
  assert.strictEqual(highStock.isLowStock, false);
  assert.strictEqual(highStock.message, null, "Must NOT show false scarcity for well-stocked products");
  console.log("   ✓ Authentic stock verification verified (Only 3 shows alert, 45 does not).");

  console.log("4. Testing Size & Fit Guide Creation...");
  const guide = await service.createSizeGuide(storeId, {
    title: "Men's Oxford Shirts",
    columns: ["Size", "Chest", "Sleeve"],
    rows: [
      { Size: "S", Chest: "38 in", Sleeve: "33 in" },
      { Size: "M", Chest: "40 in", Sleeve: "34 in" },
    ],
  });
  assert.strictEqual(guide.title, "Men's Oxford Shirts");
  assert.strictEqual(guide.columns.length, 3);
  assert.strictEqual(guide.rows.length, 2);

  const guides = await service.getSizeGuides(storeId);
  assert.strictEqual(guides.length, 1);
  console.log("   ✓ Size guide creation and retrieval verified.");

  console.log("5. Testing Telemetry & Conversion Interaction Rates...");
  await service.recordEvent(storeId, null, "impression");
  await service.recordEvent(storeId, null, "impression");
  await service.recordEvent(storeId, null, "interaction");

  const analytics = await service.getNudgeAnalytics(storeId);
  assert.strictEqual(analytics.totalImpressions, 2);
  assert.strictEqual(analytics.totalInteractions, 1);
  assert.strictEqual(analytics.interactionRate, 50.0);
  console.log("   ✓ Widget engagement telemetry verified.");

  console.log("ALL NUDGE APP TESTS PASSED!");
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
