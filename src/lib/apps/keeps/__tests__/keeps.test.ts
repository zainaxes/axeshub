import assert from "assert";
import { KeepsService } from "../service";

// In-memory mock client replicating Supabase queries for Keeps testing
function createMockClient() {
  const wishlists: any[] = [];
  const wishlistItems: any[] = [];
  const wishlistShareTokens: any[] = [];
  const wishlistEvents: any[] = [];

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
              return {
                eq: (col2: string, val2: any) => {
                  currentFilter[col2] = val2;
                  return {
                    then: (resolve: any) => {
                      const target = getTable();
                      for (const row of target) {
                        if (row[col] === val && row[col2] === val2) {
                          Object.assign(row, updates);
                        }
                      }
                      resolve({ error: null });
                    },
                  };
                },
                then: (resolve: any) => {
                  const target = getTable();
                  for (const row of target) {
                    if (row[col] === val) {
                      Object.assign(row, updates);
                    }
                  }
                  resolve({ error: null });
                },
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
                  return {
                    then: (resolve: any) => {
                      removeRows();
                      resolve({ error: null });
                    },
                  };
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
        if (table === "wishlists") return wishlists;
        if (table === "wishlist_items") return wishlistItems;
        if (table === "wishlist_share_tokens") return wishlistShareTokens;
        if (table === "wishlist_events") return wishlistEvents;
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
  console.log("1. Setting up Keeps Service Test Fixture...");
  const mockClient = createMockClient();
  const service = new KeepsService(mockClient);
  const storeId = "store-test-keeps-1";

  console.log("2. Testing Default Wishlist Creation for Guest & Customer...");
  const guestList = await service.getOrCreateDefaultWishlist(storeId, {
    guestToken: "guest-token-xyz-123",
  });
  assert.strictEqual(guestList.title, "My Wishlist");
  assert.strictEqual(guestList.guest_token, "guest-token-xyz-123");

  const customerList = await service.getOrCreateDefaultWishlist(storeId, {
    customerId: "cust-uuid-456",
  });
  assert.strictEqual(customerList.customer_id, "cust-uuid-456");
  console.log("   ✓ Default wishlists created successfully.");

  console.log("3. Testing Item Addition and Duplicate Suppression...");
  const item1 = await service.addItem(storeId, {
    wishlistId: guestList.id,
    productId: "prod-1",
    variantId: "var-1",
    unitPriceCents: 4999,
    actorType: "guest",
  });
  assert.strictEqual(item1.product_id, "prod-1");

  // Duplicate click
  const item1Repeat = await service.addItem(storeId, {
    wishlistId: guestList.id,
    productId: "prod-1",
    variantId: "var-1",
    unitPriceCents: 4999,
    actorType: "guest",
  });
  assert.strictEqual(item1Repeat.id, item1.id, "Duplicate save should return existing item");

  // Add 2nd product to guest list
  await service.addItem(storeId, {
    wishlistId: guestList.id,
    productId: "prod-2",
    actorType: "guest",
  });

  // Pre-seed 1 item in customer list (prod-1)
  await service.addItem(storeId, {
    wishlistId: customerList.id,
    productId: "prod-1",
    variantId: "var-1",
    actorType: "customer",
  });
  console.log("   ✓ Duplicate prevention and item persistence verified.");

  console.log("4. Testing Deterministic Guest-to-Customer Merge...");
  const mergeResult = await service.mergeGuestWishlist(
    storeId,
    "guest-token-xyz-123",
    "cust-uuid-456"
  );
  // Guest had prod-1 (duplicate of customer) and prod-2 (new). Merged count should be 1.
  assert.strictEqual(mergeResult.mergedCount, 1, "Only non-duplicate item should be added");

  const customerItems = await service.getWishlistWithItems(storeId, customerList.id);
  assert.strictEqual(customerItems.items.length, 2, "Customer list should have 2 unique items");
  console.log("   ✓ Non-destructive guest-to-customer merge verified.");

  console.log("5. Testing High-Entropy Share Token & Revocation...");
  const shareToken = await service.createShareToken(storeId, customerList.id, 7);
  assert(shareToken.token.length >= 24, "Share token must be high-entropy");

  const sharedView = await service.getSharedWishlist(shareToken.token);
  assert.strictEqual(sharedView.title, "My Wishlist");
  assert.strictEqual(sharedView.items.length, 2);

  // Revoke token
  await service.revokeShareToken(storeId, shareToken.token);
  let revocationCaught = false;
  try {
    await service.getSharedWishlist(shareToken.token);
  } catch (err: any) {
    if (err.message.includes("revoked")) {
      revocationCaught = true;
    }
  }
  assert(revocationCaught, "Revoked share token must not resolve");
  console.log("   ✓ Share token creation, public lookup, and revocation verified.");

  console.log("6. Testing Cart Conversion Tracking & Analytics...");
  await service.recordMoveToCart(storeId, {
    wishlistId: customerList.id,
    productId: "prod-1",
    actorType: "customer",
  });

  const analytics = await service.getWishlistAnalytics(storeId);
  assert.strictEqual(analytics.listToCartConversions, 1);
  console.log("   ✓ Wishlist analytics and event tracking verified.");

  console.log("ALL KEEPS APP TESTS PASSED!");
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
