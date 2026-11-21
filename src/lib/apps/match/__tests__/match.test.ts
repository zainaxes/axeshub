import assert from "assert";
import { MatchService } from "../service";

function createMockClient() {
  const rules: any[] = [];
  const coPurchasePairs: any[] = [];
  const events: any[] = [];
  const orderItems: any[] = [];
  const products: any[] = [
    {
      id: "prod-watch",
      store_id: "store-test-match-1",
      title: "Automatic Chronograph Watch",
      price: 25000,
      category_id: "cat-watches",
      thumbnail: "/images/watch.png",
    },
    {
      id: "prod-strap",
      store_id: "store-test-match-1",
      title: "Genuine Leather Watch Strap",
      price: 4500,
      category_id: "cat-accessories",
      thumbnail: "/images/strap.png",
    },
    {
      id: "prod-cleaner",
      store_id: "store-test-match-1",
      title: "Watch Polishing Cloth",
      price: 1500,
      category_id: "cat-accessories",
      thumbnail: "/images/cleaner.png",
    },
    {
      id: "prod-box",
      store_id: "store-test-match-1",
      title: "Hardwood Watch Collector Box",
      price: 8500,
      category_id: "cat-accessories",
      thumbnail: "/images/box.png",
    },
  ];

  return {
    from: (table: string) => {
      let currentFilter: any = {};
      let orderField: string | null = null;
      let orderAscending = true;
      let isHeadCount = false;
      let limitNum: number | null = null;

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
        limit: (n: number) => {
          limitNum = n;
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
        upsert: (data: any) => {
          const target = getRawTable();
          let existingIndex = -1;
          if (table === "co_purchase_pairs") {
            existingIndex = target.findIndex(
              (x) =>
                x.store_id === data.store_id &&
                x.product_a_id === data.product_a_id &&
                x.product_b_id === data.product_b_id
            );
          } else if (data.id) {
            existingIndex = target.findIndex((x) => x.id === data.id);
          }

          if (existingIndex >= 0) {
            target[existingIndex] = {
              ...target[existingIndex],
              ...data,
              updated_at: new Date().toISOString(),
            };
            return Promise.resolve({ data: target[existingIndex], error: null });
          } else {
            const newRow = {
              id: data.id || `mock-id-${Date.now()}-${Math.random().toString(36).substring(7)}`,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
              ...data,
            };
            target.push(newRow);
            return Promise.resolve({ data: newRow, error: null });
          }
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
          if (limitNum) {
            target = target.slice(0, limitNum);
          }
          if (isHeadCount) {
            resolve({ count: target.length, error: null });
          } else {
            resolve({ data: target, error: null });
          }
        },
      };

      function getRawTable(): any[] {
        if (table === "recommendation_rules") return rules;
        if (table === "co_purchase_pairs") return coPurchasePairs;
        if (table === "recommendation_events") return events;
        if (table === "order_items") return orderItems;
        if (table === "products") return products;
        return [];
      }

      function getHydratedTable(): any[] {
        const raw = getRawTable();
        if (table === "co_purchase_pairs") {
          return raw.map((pair) => ({
            ...pair,
            product: products.find((p) => p.id === pair.product_b_id),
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
  console.log("1. Setting up Match Service Test Fixture...");
  const mockClient = createMockClient();
  const service = new MatchService(mockClient);
  const storeId = "store-test-match-1";

  console.log("2. Testing Recommendation Rule Creation...");
  const rule = await service.createRule(storeId, {
    title: "Product Detail Cross-Sells",
    placement_type: "product_page_related",
    strategy: "co_purchase",
    pinned_product_ids: ["prod-box"], // Pinned item
    excluded_product_ids: ["prod-cleaner"], // Excluded item
    limit_count: 3,
    is_active: true,
  });
  assert.strictEqual(rule.title, "Product Detail Cross-Sells");
  assert.strictEqual(rule.limit_count, 3);
  console.log("   ✓ Recommendation rule created successfully.");

  console.log("3. Testing Co-Purchase Matrix Computation from Order Items...");
  // Seed historical order lines where prod-watch and prod-strap were bought together
  await mockClient.from("order_items").insert([
    { order_id: "ord-1", product_id: "prod-watch", store_id: storeId },
    { order_id: "ord-1", product_id: "prod-strap", store_id: storeId },
    { order_id: "ord-2", product_id: "prod-watch", store_id: storeId },
    { order_id: "ord-2", product_id: "prod-strap", store_id: storeId },
  ]);

  const indexResult = await service.rebuildCoPurchaseMatrix(storeId);
  assert(indexResult.pairsIndexed >= 2, "Must index co-purchase pairs in both directions");
  console.log("   ✓ Co-purchase matrix successfully computed without external AI.");

  console.log("4. Testing Recommendation Retrieval with Pinned, Co-Purchase & Exclusions...");
  const recommendations = await service.getRecommendations(storeId, {
    currentProductId: "prod-watch",
    placementType: "product_page_related",
    limit: 3,
  });

  // 1st should be pinned prod-box
  assert.strictEqual(recommendations[0].id, "prod-box");
  assert.strictEqual(recommendations[0].recommendationSource, "pinned");

  // 2nd should be co-purchased prod-strap
  assert.strictEqual(recommendations[1].id, "prod-strap");
  assert.strictEqual(recommendations[1].recommendationSource, "co_purchase");

  // prod-watch itself must NOT be in recommendations
  assert(!recommendations.some((r) => r.id === "prod-watch"), "Current product must be excluded");

  // prod-cleaner must NOT be in recommendations because it was excluded by merchant rule
  assert(!recommendations.some((r) => r.id === "prod-cleaner"), "Excluded product must not appear");
  console.log("   ✓ Pinned priority, co-purchase retrieval, and exclusions verified.");

  console.log("5. Testing Recommendation Telemetry & Click-Through-Rate...");
  await service.recordEvent(storeId, rule.id, "prod-box", "impression");
  await service.recordEvent(storeId, rule.id, "prod-strap", "impression");
  await service.recordEvent(storeId, rule.id, "prod-box", "click");

  const analytics = await service.getMatchAnalytics(storeId);
  assert.strictEqual(analytics.impressions, 2);
  assert.strictEqual(analytics.clicks, 1);
  assert.strictEqual(analytics.ctr, 50.0);
  console.log("   ✓ Impression, click telemetry, and 50% CTR calculation verified.");

  console.log("ALL MATCH APP TESTS PASSED!");
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
