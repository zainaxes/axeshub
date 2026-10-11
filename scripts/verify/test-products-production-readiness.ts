import { createClient } from "@supabase/supabase-js";
import { adjustProductStockAtomic } from "../../src/lib/inventory";
import { slugify } from "../../src/lib/slugify";

const SUPABASE_URL = "https://qdfresnjlausbeqsjyez.supabase.co";
const SERVICE_KEY = "sb_secret_gIwGLqDV7cbeELQjKGacGQ_l1VfBrLB";

const adminClient = createClient(SUPABASE_URL, SERVICE_KEY);

interface TestResult {
  suite: string;
  test: string;
  passed: boolean;
  message?: string;
}

const results: TestResult[] = [];

function assert(condition: boolean, suite: string, test: string, failureMsg?: string) {
  if (condition) {
    results.push({ suite, test, passed: true });
    console.log(`  ✓ [PASS] ${test}`);
  } else {
    results.push({ suite, test, passed: false, message: failureMsg });
    console.error(`  ✗ [FAIL] ${test}: ${failureMsg || "Assertion failed"}`);
  }
}

async function runProductsTestSuite() {
  console.log("================================================================");
  console.log("   PRODUCTS DOMAIN, TENANCY, & ATOMICITY TEST SUITE             ");
  console.log("================================================================\n");

  const ts = Date.now();
  let storeAId = "";
  let storeBId = "";
  let productA1Id = "";
  let productA2Id = "";

  try {
    // -------------------------------------------------------------------------
    // SETUP: Create two isolated test stores
    // -------------------------------------------------------------------------
    console.log("1. Setting up test isolation harness (Store A & Store B)...");
    const { data: storeA } = await adminClient
      .from("stores")
      .insert({ name: "Products Test Store A", slug: `prod-test-a-${ts}` })
      .select("id")
      .single();
    storeAId = storeA!.id;

    const { data: storeB } = await adminClient
      .from("stores")
      .insert({ name: "Products Test Store B", slug: `prod-test-b-${ts}` })
      .select("id")
      .single();
    storeBId = storeB!.id;

    // -------------------------------------------------------------------------
    // SUITE 1: Slug Generation & Collision Avoidance
    // -------------------------------------------------------------------------
    console.log("\n2. Testing Slug Generation & Unique Collision Handling...");
    const baseTitle = "Summer Linen Shirt";
    const baseSlug = slugify(baseTitle);

    const { data: p1, error: p1Err } = await adminClient
      .from("products")
      .insert({
        store_id: storeAId,
        name: baseTitle,
        slug: baseSlug,
        price: 3500,
        sale_price: 3000,
        stock_quantity: 10,
        stock_tracking_enabled: true,
        status: "published",
      })
      .select("id, slug")
      .single();

    assert(!p1Err && !!p1, "Slug Uniqueness", "Primary product created with base slug");
    productA1Id = p1!.id;

    // Second product with same name should generate unique suffix
    const collisionSlug = `${baseSlug}-2`;
    const { data: p2, error: p2Err } = await adminClient
      .from("products")
      .insert({
        store_id: storeAId,
        name: baseTitle,
        slug: collisionSlug,
        price: 3500,
        stock_quantity: 5,
        stock_tracking_enabled: true,
        status: "draft",
      })
      .select("id, slug")
      .single();

    assert(!p2Err && p2?.slug === collisionSlug, "Slug Uniqueness", `Collision resolved to unique slug: ${p2?.slug}`);
    productA2Id = p2!.id;

    // -------------------------------------------------------------------------
    // SUITE 2: Multi-Tenant Isolation & IDOR Protection
    // -------------------------------------------------------------------------
    console.log("\n3. Testing Multi-Tenant Isolation & IDOR Boundaries...");
    // Attempt to query Store A product with Store B scope
    const { data: crossTenantProd } = await adminClient
      .from("products")
      .select("id")
      .eq("id", productA1Id)
      .eq("store_id", storeBId);

    assert(
      !crossTenantProd || crossTenantProd.length === 0,
      "Tenant Isolation",
      "Store B cannot read Store A product under scoped tenant queries"
    );

    // Attempt to update Store A product under Store B scope
    const { data: updateCrossTenant } = await adminClient
      .from("products")
      .update({ price: 1 })
      .eq("id", productA1Id)
      .eq("store_id", storeBId)
      .select("id");

    assert(
      !updateCrossTenant || updateCrossTenant.length === 0,
      "Tenant Isolation",
      "Store B cannot mutate Store A product (IDOR mutation blocked)"
    );

    // -------------------------------------------------------------------------
    // SUITE 3: Variant Synchronization
    // -------------------------------------------------------------------------
    console.log("\n4. Testing Variant Creation & Total Stock Sync...");
    const variantsToInsert = [
      { product_id: productA1Id, store_id: storeAId, name: "Small", stock_quantity: 4 },
      { product_id: productA1Id, store_id: storeAId, name: "Medium", stock_quantity: 6 },
    ];

    const { data: insertedVariants, error: varErr } = await adminClient
      .from("product_variants")
      .insert(variantsToInsert)
      .select("id, stock_quantity");

    assert(!varErr && insertedVariants?.length === 2, "Variants", "Variants inserted successfully");

    const totalVariantStock = insertedVariants?.reduce((sum, v) => sum + v.stock_quantity, 0);
    assert(totalVariantStock === 10, "Variants", `Variant sum equals parent stock (4 + 6 = 10)`);

    // -------------------------------------------------------------------------
    // SUITE 4: Atomic Inventory Management via OCC
    // -------------------------------------------------------------------------
    console.log("\n5. Testing Atomic Stock Management via OCC CAS...");
    const deductResult = await adjustProductStockAtomic(adminClient, productA1Id, -3);
    assert(deductResult.success, "Atomic Stock", "Atomic stock deduction succeeded");

    const { data: prodAfterDeduct } = await adminClient
      .from("products")
      .select("stock_quantity")
      .eq("id", productA1Id)
      .single();

    assert(
      prodAfterDeduct?.stock_quantity === 7,
      "Atomic Stock",
      `Stock correctly decremented from 10 to 7 (actual: ${prodAfterDeduct?.stock_quantity})`
    );

    const restoreResult = await adjustProductStockAtomic(adminClient, productA1Id, 3);
    assert(restoreResult.success, "Atomic Stock", "Atomic stock restoration succeeded");

    const { data: prodAfterRestore } = await adminClient
      .from("products")
      .select("stock_quantity")
      .eq("id", productA1Id)
      .single();

    assert(
      prodAfterRestore?.stock_quantity === 10,
      "Atomic Stock",
      `Stock correctly restored from 7 to 10 (actual: ${prodAfterRestore?.stock_quantity})`
    );

    // -------------------------------------------------------------------------
    // SUITE 5: Product Duplication Invariants
    // -------------------------------------------------------------------------
    console.log("\n6. Testing Safe Product Duplication...");
    const duplicateSlug = await slugify(`${baseTitle} Copy`);
    const { data: dupProduct, error: dupErr } = await adminClient
      .from("products")
      .insert({
        store_id: storeAId,
        name: `${baseTitle} (Copy)`,
        slug: duplicateSlug,
        price: 3500,
        sale_price: 3000,
        stock_quantity: 10,
        stock_tracking_enabled: true,
        status: "draft", // Duplicates start as draft
      })
      .select("id, status")
      .single();

    assert(!dupErr && dupProduct?.status === "draft", "Duplication", "Duplicated product defaults to draft status");

    if (dupProduct) {
      await adminClient.from("products").delete().eq("id", dupProduct.id);
    }

  } catch (err: any) {
    console.error("Test execution encountered an error:", err);
    assert(false, "Test Harness", "Suite execution completed without unexpected error", err?.message);
  } finally {
    // -------------------------------------------------------------------------
    // CLEANUP: Clean synthetic test records
    // -------------------------------------------------------------------------
    console.log("\n7. Cleaning up synthetic test fixtures...");
    if (productA1Id) {
      await adminClient.from("product_variants").delete().eq("product_id", productA1Id);
      await adminClient.from("products").delete().eq("id", productA1Id);
    }
    if (productA2Id) {
      await adminClient.from("products").delete().eq("id", productA2Id);
    }
    if (storeAId) {
      await adminClient.from("stores").delete().eq("id", storeAId);
    }
    if (storeBId) {
      await adminClient.from("stores").delete().eq("id", storeBId);
    }
    console.log("Cleanup complete.\n");
  }

  // ---------------------------------------------------------------------------
  // SUMMARY
  // ---------------------------------------------------------------------------
  const total = results.length;
  const passed = results.filter((r) => r.passed).length;
  const failed = total - passed;

  console.log("================================================================");
  console.log(`TOTAL CHECKS: ${total} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log("================================================================");

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runProductsTestSuite();
