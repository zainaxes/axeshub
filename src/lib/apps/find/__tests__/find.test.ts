import { FindAppService } from "../service";

async function run() {
  console.log("1. Setting up Find Test Fixture...");
  const mockDb: {
    installations: any[];
    synonyms: any[];
    rules: any[];
    events: any[];
    products: any[];
  } = {
    installations: [{ store_id: "store-test", app_slug: "find", status: "installed" }],
    synonyms: [
      { id: "syn-1", store_id: "store-test", terms: ["shoes", "sneakers", "kicks", "trainers"] },
    ],
    rules: [
      { id: "rule-pin", store_id: "store-test", query_term: "leather", rule_type: "pin", target_id: "p-2" },
      { id: "rule-hide", store_id: "store-test", query_term: "leather", rule_type: "hide", target_id: "p-3" },
      { id: "rule-redir", store_id: "store-test", query_term: "gift card", rule_type: "redirect", target_id: "/apps/purse" },
    ],
    events: [],
    products: [
      { id: "p-1", name: "Classic Running Shoes", slug: "running-shoes", description: "Lightweight synthetic running shoes", sale_price: 9900, categories: { name: "Footwear", slug: "footwear" }, created_at: "2026-01-01T00:00:00Z" },
      { id: "p-2", name: "Fine Leather Loafer", slug: "leather-loafer", description: "Handmade leather", sale_price: 18000, categories: { name: "Footwear", slug: "footwear" }, created_at: "2026-01-02T00:00:00Z" },
      { id: "p-3", name: "Leather Care Cream", slug: "leather-cream", description: "Wax for leather", sale_price: 1500, categories: { name: "Accessories", slug: "accessories" }, created_at: "2026-01-03T00:00:00Z" },
    ],
  };

  const mockClient = {
    from: (table: string) => {
      if (table === "store_app_installations") {
        return {
          select: () => ({
            eq: (_c1: string, sId: string) => ({
              eq: (_c2: string, slug: string) => ({
                maybeSingle: async () => {
                  const match = mockDb.installations.find((i) => i.store_id === sId && i.app_slug === slug);
                  return { data: match || null };
                },
              }),
            }),
          }),
        };
      }
      if (table === "search_rules") {
        return {
          select: () => ({
            eq: (_c1: string, sId: string) => ({
              eq: (_c2: string, term: string) => ({
                eq: (_c3: string, rType: string) => ({
                  maybeSingle: async () => {
                    const match = mockDb.rules.find((r) => r.store_id === sId && r.query_term === term && r.rule_type === rType);
                    return { data: match || null };
                  },
                }),
                then: (cb: any) => cb({ data: mockDb.rules.filter((r) => r.store_id === sId && r.query_term === term), error: null }),
              }),
            }),
          }),
        };
      }
      if (table === "search_synonyms") {
        return {
          select: () => ({
            eq: (_c1: string, sId: string) => Promise.resolve({ data: mockDb.synonyms.filter((s) => s.store_id === sId), error: null }),
          }),
        };
      }
      if (table === "products") {
        return {
          select: () => ({
            eq: (_c1: string, sId: string) => Promise.resolve({ data: mockDb.products, error: null }),
          }),
        };
      }
      if (table === "search_events") {
        return {
          insert: async (evt: any) => {
            mockDb.events.push(evt);
            return { error: null };
          },
          select: () => ({
            eq: (_c1: string, sId: string) => ({
              order: () => ({
                limit: async () => ({ data: mockDb.events.filter((e) => e.store_id === sId), error: null }),
              }),
            }),
          }),
        };
      }
      return {} as any;
    },
  };

  const service = new FindAppService(mockClient);
  const testStore = "store-test";

  console.log("2. Testing Synonym Expansion...");
  // Query "kicks" should match "Classic Running Shoes" because of synonym group
  const searchKicks = await service.executeSearch(testStore, "kicks");
  if (searchKicks.products.length === 0 || !searchKicks.products.some((p) => p.name === "Classic Running Shoes")) {
    throw new Error("Synonym expansion failed: search for 'kicks' did not return 'Classic Running Shoes'");
  }
  console.log("   ✓ 'kicks' query successfully matched 'Classic Running Shoes' via synonym expansion.");

  console.log("3. Testing Merchandising Pin & Hide Rules...");
  // Query "leather" matches p-2 and p-3, but p-3 is HIDDEN and p-2 is PINNED
  const searchLeather = await service.executeSearch(testStore, "leather");
  if (searchLeather.products.some((p) => p.id === "p-3")) {
    throw new Error("Hide rule failed: p-3 should have been excluded");
  }
  if (searchLeather.products[0]?.id !== "p-2") {
    throw new Error("Pin rule failed: p-2 should be at index 0");
  }
  console.log("   ✓ Merchandising rules verified: p-2 pinned at top, p-3 hidden.");

  console.log("4. Testing Query Redirect Rule...");
  const searchRedirect = await service.executeSearch(testStore, "gift card");
  if (searchRedirect.redirectUrl !== "/apps/purse") {
    throw new Error(`Expected redirectUrl '/apps/purse', got '${searchRedirect.redirectUrl}'`);
  }
  console.log("   ✓ Query 'gift card' correctly triggered redirect URL:", searchRedirect.redirectUrl);

  console.log("5. Testing Facet Aggregations...");
  if (!searchKicks.facets.categories.some((c) => c.category === "Footwear")) {
    throw new Error("Category facet aggregation missing 'Footwear'");
  }
  console.log("   ✓ Category facet calculation verified.");

  console.log("ALL FIND APP TESTS PASSED!");
}

run().catch((err) => {
  console.error("Find test failed:", err);
  process.exit(1);
});
