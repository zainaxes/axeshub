import { createClient } from "@supabase/supabase-js";
import { adjustProductStockAtomic, adjustVariantStockAtomic } from "../../src/lib/inventory";

const SUPABASE_URL = "https://qdfresnjlausbeqsjyez.supabase.co";
const SERVICE_KEY = "sb_secret_gIwGLqDV7cbeELQjKGacGQ_l1VfBrLB";

const adminClient = createClient(SUPABASE_URL, SERVICE_KEY);

async function runConcurrencyTest() {
  console.log("==================================================");
  console.log("    INVENTORY CONCURRENCY & RACE CONDITION TEST   ");
  console.log("==================================================\n");

  const timestamp = Date.now();
  let testStoreId = "";
  let productId = "";
  let variantId = "";

  try {
    // 1. Setup temporary store & product
    const { data: store } = await adminClient
      .from("stores")
      .insert({ name: "Concurrency Test Store", slug: `concurrency-store-${timestamp}` })
      .select("id")
      .single();
    testStoreId = store!.id;

    const initialProductStock = 10;
    const { data: product } = await adminClient
      .from("products")
      .insert({
        store_id: testStoreId,
        name: "High Demand Sneaker",
        slug: `sneaker-${timestamp}`,
        price: 250,
        stock_quantity: initialProductStock,
        stock_tracking_enabled: true,
        status: "published",
      })
      .select("id")
      .single();
    productId = product!.id;

    const initialVariantStock = 5;
    const { data: variant } = await adminClient
      .from("product_variants")
      .insert({
        store_id: testStoreId,
        product_id: productId,
        name: "Size 42",
        stock_quantity: initialVariantStock,
      })
      .select("id")
      .single();
    variantId = variant!.id;

    console.log(`Initial Product Stock: ${initialProductStock}`);
    console.log(`Initial Variant Stock: ${initialVariantStock}`);
    console.log("Simulating 25 simultaneous concurrent checkout attempts against 10 in-stock items...\n");

    // 2. Fire 25 concurrent requests for Product
    const CONCURRENT_REQUESTS = 25;
    const startProductTime = performance.now();

    const productPromises = Array.from({ length: CONCURRENT_REQUESTS }).map(async (_, idx) => {
      const res = await adjustProductStockAtomic(adminClient, productId, -1);
      return { id: idx, ...res };
    });

    const productResults = await Promise.all(productPromises);
    const productDurationMs = (performance.now() - startProductTime).toFixed(1);

    const productSuccesses = productResults.filter((r) => r.success);
    const productFailures = productResults.filter((r) => !r.success);

    // Verify product stock in DB
    const { data: finalProduct } = await adminClient
      .from("products")
      .select("stock_quantity")
      .eq("id", productId)
      .single();

    console.log(`--- Product Concurrency Results (${productDurationMs}ms) ---`);
    console.log(`Total Requests: ${CONCURRENT_REQUESTS}`);
    console.log(`Successful Checkouts: ${productSuccesses.length}`);
    console.log(`Rejected (Out of Stock / Conflict): ${productFailures.length}`);
    console.log(`Final Database Stock: ${finalProduct?.stock_quantity}`);

    const productTestPassed =
      productSuccesses.length === initialProductStock &&
      productFailures.length === CONCURRENT_REQUESTS - initialProductStock &&
      finalProduct?.stock_quantity === 0;

    console.log(
      productTestPassed
        ? "✅ PRODUCT CONCURRENCY TEST: PASSED (Zero overselling, zero race conditions)"
        : "❌ PRODUCT CONCURRENCY TEST: FAILED"
    );

    // 3. Fire 15 concurrent requests for Variant (Stock = 5)
    console.log("\nSimulating 15 simultaneous concurrent checkout attempts against 5 in-stock variants...\n");
    const VARIANT_REQUESTS = 15;
    const startVariantTime = performance.now();

    const variantPromises = Array.from({ length: VARIANT_REQUESTS }).map(async (_, idx) => {
      const res = await adjustVariantStockAtomic(adminClient, variantId, -1);
      return { id: idx, ...res };
    });

    const variantResults = await Promise.all(variantPromises);
    const variantDurationMs = (performance.now() - startVariantTime).toFixed(1);

    const variantSuccesses = variantResults.filter((r) => r.success);
    const variantFailures = variantResults.filter((r) => !r.success);

    const { data: finalVariant } = await adminClient
      .from("product_variants")
      .select("stock_quantity")
      .eq("id", variantId)
      .single();

    console.log(`--- Variant Concurrency Results (${variantDurationMs}ms) ---`);
    console.log(`Total Requests: ${VARIANT_REQUESTS}`);
    console.log(`Successful Checkouts: ${variantSuccesses.length}`);
    console.log(`Rejected (Out of Stock / Conflict): ${variantFailures.length}`);
    console.log(`Final Database Variant Stock: ${finalVariant?.stock_quantity}`);

    const variantTestPassed =
      variantSuccesses.length === initialVariantStock &&
      variantFailures.length === VARIANT_REQUESTS - initialVariantStock &&
      finalVariant?.stock_quantity === 0;

    console.log(
      variantTestPassed
        ? "✅ VARIANT CONCURRENCY TEST: PASSED (Zero overselling, zero race conditions)"
        : "❌ VARIANT CONCURRENCY TEST: FAILED"
    );

  } catch (err) {
    console.error("Concurrency test error:", err);
  } finally {
    if (testStoreId) {
      await adminClient.from("stores").delete().eq("id", testStoreId);
      console.log("\nCleaned up concurrency test store.");
    }
  }
}

runConcurrencyTest();
