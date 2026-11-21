import assert from "assert";
import { ProofService } from "../service";

function createMockClient() {
  const reviews: any[] = [];
  const events: any[] = [];
  const orders: any[] = [
    {
      id: "ord-paid-101",
      store_id: "store-test-proof-1",
      customer_id: "cust-alice",
      status: "completed",
      payment_status: "paid",
      order_items: [{ product_id: "prod-watch" }],
    },
  ];

  return {
    from: (table: string) => {
      let currentFilter: any = {};
      let orderField: string | null = null;
      let orderAscending = true;

      const chain: any = {
        select: (columns = "*") => chain,
        eq: (col: string, val: any) => {
          currentFilter[col] = val;
          return chain;
        },
        order: (col: string, opts?: { ascending?: boolean }) => {
          orderField = col;
          orderAscending = opts?.ascending !== false;
          return chain;
        },
        range: (from: number, to: number) => chain,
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
                  const target = getTable();
                  let updatedRow: any = null;
                  for (const row of target) {
                    if (row[col] === val && row[col2] === val2) {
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
          };
        },
        then: (resolve: any) => {
          let target = [...getTable()];
          for (const [k, v] of Object.entries(currentFilter)) {
            if (k.startsWith("order_items.")) {
              const subKey = k.replace("order_items.", "");
              target = target.filter((item) =>
                item.order_items?.some((oi: any) => oi[subKey] === v)
              );
            } else {
              target = target.filter((item) => item[k] === v);
            }
          }
          resolve({ data: target, error: null });
        },
      };

      function getTable(): any[] {
        if (table === "store_reviews") return reviews;
        if (table === "review_moderation_events") return events;
        if (table === "orders") return orders;
        return [];
      }

      return chain;
    },
  } as any;
}

async function runTests() {
  console.log("1. Setting up Proof Service Test Fixture...");
  const mockClient = createMockClient();
  const service = new ProofService(mockClient);
  const storeId = "store-test-proof-1";

  console.log("2. Testing Review Submission & Verified Purchase Enforcement...");
  // Alice purchased prod-watch in completed order ord-paid-101
  const reviewAlice = await service.submitReview(storeId, {
    productId: "prod-watch",
    customerId: "cust-alice",
    customerName: "Alice M.",
    rating: 5,
    subject: "Exceptional craftsmanship",
    comment: "The mechanical movement and finish exceeded all expectations.",
  });
  assert.strictEqual(reviewAlice.status, "pending", "New reviews must enter pending moderation");
  assert.strictEqual(reviewAlice.is_verified_purchase, true, "Alice must be verified purchase");
  assert.strictEqual(reviewAlice.order_id, "ord-paid-101");

  // Bob did NOT purchase prod-watch
  const reviewBob = await service.submitReview(storeId, {
    productId: "prod-watch",
    customerId: "cust-bob-no-order",
    customerName: "Bob T.",
    rating: 4,
    subject: "Nice looking watch",
    comment: "Saw this on social media.",
  });
  assert.strictEqual(reviewBob.is_verified_purchase, false, "Bob must NOT be verified purchase");
  console.log("   ✓ Server-authoritative verified purchase detection verified.");

  console.log("3. Testing Storefront Public Isolation (Pending reviews excluded)...");
  // At this stage, both reviews are pending. Public storefront query must return 0 reviews.
  const publicBefore = await service.getPublicProductReviews(storeId, "prod-watch");
  assert.strictEqual(publicBefore.reviews.length, 0, "Pending reviews must not be visible to shoppers");

  // Moderate Alice's review to approved
  await service.moderateReview(storeId, reviewAlice.id, "approved", "admin-user", "Verified legit buyer");

  const publicAfter = await service.getPublicProductReviews(storeId, "prod-watch");
  assert.strictEqual(publicAfter.reviews.length, 1);
  assert.strictEqual(publicAfter.reviews[0].id, reviewAlice.id);
  assert.strictEqual(publicAfter.summary.averageRating, 5.0);
  assert.strictEqual(publicAfter.summary.verifiedCount, 1);
  console.log("   ✓ Moderation gating and public rating summary verified.");

  console.log("4. Testing Merchant Reply Posting...");
  const replied = await service.replyToReview(
    storeId,
    reviewAlice.id,
    "Thank you Alice! We take great pride in our watchmaking."
  );
  assert.strictEqual(replied.merchant_reply, "Thank you Alice! We take great pride in our watchmaking.");
  assert(replied.merchant_replied_at !== null);
  console.log("   ✓ Merchant reply workflow verified.");

  console.log("5. Testing Proof Analytics & Conformance Metrics...");
  const analytics = await service.getProofAnalytics(storeId);
  assert.strictEqual(analytics.totalReviews, 2);
  assert.strictEqual(analytics.approvedReviews, 1);
  assert.strictEqual(analytics.pendingModeration, 1);
  assert.strictEqual(analytics.averageStoreRating, 5.0);
  assert.strictEqual(analytics.verifiedPurchaseRatio, 50.0);
  console.log("   ✓ Proof analytics and verified purchase ratio verified.");

  console.log("ALL PROOF APP TESTS PASSED!");
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
