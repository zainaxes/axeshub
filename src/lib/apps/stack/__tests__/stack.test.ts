import assert from "assert";
import { StackService } from "../service";

function createMockClient() {
  const offers: any[] = [];
  const rules: any[] = [];
  const items: any[] = [];
  const redemptions: any[] = [];
  const events: any[] = [];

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
          let target = getHydratedTable();
          for (const [k, v] of Object.entries(currentFilter)) {
            target = target.filter((item) => item[k] === v);
          }
          return { data: target[0] || null, error: null };
        },
        single: async () => {
          let target = getHydratedTable();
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
          const target = getRawTable();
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
              const target = getRawTable();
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
          let target = [...getHydratedTable()];
          for (const [k, v] of Object.entries(currentFilter)) {
            target = target.filter((item) => item[k] === v);
          }
          if (orderField) {
            target.sort((a, b) => {
              const va = a[orderField!];
              const vb = b[orderField!];
              if (va < vb) return orderAscending ? -1 : 1;
              if (va > vb) return orderAscending ? 1 : -1;
              return 0;
            });
          }
          if (isHeadCount) {
            resolve({ count: target.length, error: null });
          } else {
            resolve({ data: target, error: null });
          }
        },
      };

      function getRawTable(): any[] {
        if (table === "stack_offers") return offers;
        if (table === "stack_offer_rules") return rules;
        if (table === "stack_offer_items") return items;
        if (table === "stack_offer_redemptions") return redemptions;
        if (table === "stack_offer_events") return events;
        return [];
      }

      function getHydratedTable(): any[] {
        const raw = getRawTable();
        if (table === "stack_offers") {
          return raw.map((o) => ({
            ...o,
            rules: rules.filter((r) => r.offer_id === o.id),
            items: items.filter((i) => i.offer_id === o.id),
          }));
        }
        return raw;
      }

      function removeRows() {
        const target = getRawTable();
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
  console.log("1. Setting up Stack Service Test Fixture...");
  const mockClient = createMockClient();
  const service = new StackService(mockClient);
  const storeId = "store-test-stack-1";

  console.log("2. Testing Quantity Breaks Offer Creation & Calculation...");
  // Create quantity break offer: Buy 3+ get 15% off
  const qbOffer = await service.createOffer(storeId, {
    title: "Buy 3+ Save 15%",
    offer_type: "quantity_breaks",
    status: "active",
    priority: 10,
    combinable: false,
    rules: [
      {
        rule_type: "tier_discount",
        discount_type: "percentage",
        discount_value: 15,
        min_quantity: 3,
      },
    ],
    items: [], // Storewide
  });
  assert.strictEqual(qbOffer.title, "Buy 3+ Save 15%");
  assert.strictEqual(qbOffer.rules?.length, 1);

  // Cart: 3 items of $50 (5000 cents each) -> Subtotal 15000 cents ($150.00)
  // Expected discount: 15% of 15000 = 2250 cents ($22.50)
  const calc1 = await service.calculateCartDiscounts(storeId, [
    {
      productId: "prod-shirt",
      quantity: 3,
      unitPriceCents: 5000,
    },
  ]);
  assert.strictEqual(calc1.originalSubtotalCents, 15000);
  assert.strictEqual(calc1.totalDiscountCents, 2250);
  assert.strictEqual(calc1.finalSubtotalCents, 12750);
  console.log("   ✓ Quantity breaks percentage calculation verified ($150 -> $127.50).");

  console.log("3. Testing Fixed Bundle Offer...");
  // Fixed Bundle: Watch (prod-watch) + Strap (prod-strap) = 20% off
  const bundleOffer = await service.createOffer(storeId, {
    title: "Watch & Strap Bundle",
    offer_type: "fixed_bundle",
    status: "active",
    priority: 20, // Higher priority than quantity break
    combinable: false,
    rules: [
      {
        rule_type: "bundle_price",
        discount_type: "percentage",
        discount_value: 20,
        min_quantity: 1,
      },
    ],
    items: [
      { product_id: "prod-watch", is_required: true },
      { product_id: "prod-strap", is_required: true },
    ],
  });

  // Test with both items present: Watch ($200.00 = 20000 cents) + Strap ($50.00 = 5000 cents)
  // Total = 25000 cents ($250.00). 20% bundle discount = 5000 cents ($50.00)
  const calcBundle = await service.calculateCartDiscounts(storeId, [
    { productId: "prod-watch", quantity: 1, unitPriceCents: 20000 },
    { productId: "prod-strap", quantity: 1, unitPriceCents: 5000 },
  ]);
  assert.strictEqual(calcBundle.originalSubtotalCents, 25000);
  assert.strictEqual(calcBundle.totalDiscountCents, 5000);
  assert.strictEqual(calcBundle.finalSubtotalCents, 20000);
  console.log("   ✓ Fixed bundle discount calculated accurately.");

  console.log("4. Testing BOGO (Buy 2 Get 1 Free)...");
  // BOGO on Socks: Buy 2 get 1 free
  await service.createOffer(storeId, {
    title: "Socks BOGO",
    offer_type: "bogo",
    status: "active",
    priority: 30, // High priority product promotion
    combinable: false,
    rules: [
      {
        rule_type: "buy_x_get_y",
        discount_type: "fixed_amount",
        discount_value: 0,
        min_quantity: 2,
      },
    ],
    items: [{ product_id: "prod-socks", is_required: true }],
  });

  // Cart: 3 socks at $10.00 (1000 cents each) -> 1 free ($10.00 = 1000 cents discount)
  const calcBogo = await service.calculateCartDiscounts(storeId, [
    { productId: "prod-socks", quantity: 3, unitPriceCents: 1000 },
  ]);
  assert.strictEqual(calcBogo.originalSubtotalCents, 3000);
  assert.strictEqual(calcBogo.totalDiscountCents, 1000);
  assert.strictEqual(calcBogo.finalSubtotalCents, 2000);
  console.log("   ✓ BOGO discount calculated accurately (3 pairs for price of 2).");

  console.log("5. Testing Redemption Recording...");
  await service.recordRedemption(storeId, {
    offerId: qbOffer.id,
    orderId: "ord-test-123",
    discountCents: 2250,
  });

  const analytics = await service.getStackAnalytics(storeId);
  assert.strictEqual(analytics.totalRedemptions, 1);
  assert.strictEqual(analytics.totalDiscountsGrantedCents, 2250);
  console.log("   ✓ Redemption counter and concession metrics verified.");

  console.log("ALL STACK APP TESTS PASSED!");
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
