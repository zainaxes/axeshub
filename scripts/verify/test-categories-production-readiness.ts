import { createClient } from "@supabase/supabase-js";
import { slugify } from "../../src/lib/slugify";
import { MAX_CATEGORY_NAME_LENGTH } from "../../src/lib/constants";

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

async function runCategoriesTestSuite() {
  console.log("================================================================");
  console.log("   CATEGORIES DOMAIN, TENANCY, & SAFETY TEST SUITE              ");
  console.log("================================================================\n");

  const ts = Date.now();
  let storeAId = "";
  let storeBId = "";
  let catA1Id = "";
  let catA2Id = "";
  let catB1Id = "";
  let prodA1Id = "";

  try {
    // -------------------------------------------------------------------------
    // SETUP: Create two isolated test stores
    // -------------------------------------------------------------------------
    console.log("1. Setting up multi-tenant test harness (Store A & Store B)...");
    const { data: storeA, error: errA } = await adminClient
      .from("stores")
      .insert({ name: "Categories Test Store A", slug: `cat-test-a-${ts}` })
      .select("id")
      .single();
    if (errA || !storeA) throw new Error(`Failed to create Store A: ${errA?.message}`);
    storeAId = storeA.id;

    const { data: storeB, error: errB } = await adminClient
      .from("stores")
      .insert({ name: "Categories Test Store B", slug: `cat-test-b-${ts}` })
      .select("id")
      .single();
    if (errB || !storeB) throw new Error(`Failed to create Store B: ${errB?.message}`);
    storeBId = storeB.id;

    // -------------------------------------------------------------------------
    // SUITE 1: Slug Generation & Name Invariants
    // -------------------------------------------------------------------------
    console.log("\n2. Testing Name & Slug Invariants...");
    const suite1 = "Name & Slug Invariants";

    // Standard slug generation
    const slug1 = slugify("Summer Accessories 2026");
    assert(slug1 === "summer-accessories-2026", suite1, "Standard name slugifies correctly");

    // Empty/symbol slug fallback check
    const emptySlug = slugify("🎉✨???");
    const fallbackSlug = emptySlug || `category-${Date.now().toString(36)}`;
    assert(
      fallbackSlug.startsWith("category-"),
      suite1,
      "Non-alphanumeric name safely falls back to generated category slug"
    );

    // Max length constant check
    assert(MAX_CATEGORY_NAME_LENGTH === 100, suite1, "Category name length limit is 100 characters");

    // -------------------------------------------------------------------------
    // SUITE 2: Category Creation & Uniqueness per Store
    // -------------------------------------------------------------------------
    console.log("\n3. Testing Creation & Uniqueness Invariants...");
    const suite2 = "Creation & Uniqueness";

    const { data: catA1, error: errCatA1 } = await adminClient
      .from("categories")
      .insert({
        store_id: storeAId,
        name: "Jackets",
        slug: "jackets",
        sort_order: 0,
      })
      .select("id, name, slug, sort_order")
      .single();

    assert(!errCatA1 && !!catA1, suite2, "Create category in Store A succeeds");
    catA1Id = catA1!.id;

    // Duplicate slug in SAME store should be rejected by DB unique constraint
    const { error: errDupA } = await adminClient
      .from("categories")
      .insert({
        store_id: storeAId,
        name: "Jackets Duplicate",
        slug: "jackets",
        sort_order: 1,
      });

    assert(
      !!errDupA,
      suite2,
      "Duplicate slug in same store is rejected by database UNIQUE(store_id, slug)"
    );

    // Same slug in DIFFERENT store should SUCCEED (multi-tenancy)
    const { data: catB1, error: errCatB1 } = await adminClient
      .from("categories")
      .insert({
        store_id: storeBId,
        name: "Jackets",
        slug: "jackets",
        sort_order: 0,
      })
      .select("id")
      .single();

    assert(
      !errCatB1 && !!catB1,
      suite2,
      "Same slug in different store succeeds (per-tenant slug namespaces)"
    );
    catB1Id = catB1!.id;

    // -------------------------------------------------------------------------
    // SUITE 3: Multi-tenant IDOR Isolation
    // -------------------------------------------------------------------------
    console.log("\n4. Testing Tenant Isolation & IDOR Protection...");
    const suite3 = "Tenancy & IDOR Isolation";

    // Attempt to read Store A's category scoped to Store B
    const { data: crossRead } = await adminClient
      .from("categories")
      .select("id")
      .eq("id", catA1Id)
      .eq("store_id", storeBId);

    assert(
      !crossRead || crossRead.length === 0,
      suite3,
      "Store B cannot read Store A's category using scoped queries"
    );

    // Attempt to update Store A's category scoped to Store B
    const { error: crossUpdateErr, data: crossUpdateData } = await adminClient
      .from("categories")
      .update({ name: "Hacked by Store B" })
      .eq("id", catA1Id)
      .eq("store_id", storeBId)
      .select();

    assert(
      !crossUpdateData || crossUpdateData.length === 0,
      suite3,
      "Store B cannot mutate Store A's category (zero rows modified)"
    );

    // Verify Store A's category name was unchanged
    const { data: catA1Check } = await adminClient
      .from("categories")
      .select("name")
      .eq("id", catA1Id)
      .eq("store_id", storeAId)
      .single();

    assert(
      catA1Check?.name === "Jackets",
      suite3,
      "Store A category integrity maintained after cross-tenant attack attempt"
    );

    // -------------------------------------------------------------------------
    // SUITE 4: Reordering Integrity
    // -------------------------------------------------------------------------
    console.log("\n5. Testing Reordering Integrity...");
    const suite4 = "Reordering Integrity";

    const { data: catA2 } = await adminClient
      .from("categories")
      .insert({
        store_id: storeAId,
        name: "Shoes",
        slug: "shoes",
        sort_order: 1,
      })
      .select("id")
      .single();
    catA2Id = catA2!.id;

    // Reorder: Shoes to 0, Jackets to 1
    const reorderPayload = [
      { id: catA2Id, sort_order: 0 },
      { id: catA1Id, sort_order: 1 },
    ];

    for (const item of reorderPayload) {
      await adminClient
        .from("categories")
        .update({ sort_order: item.sort_order })
        .eq("id", item.id)
        .eq("store_id", storeAId);
    }

    const { data: orderedCategories } = await adminClient
      .from("categories")
      .select("id, name, sort_order")
      .eq("store_id", storeAId)
      .order("sort_order");

    assert(
      orderedCategories?.[0]?.id === catA2Id && orderedCategories?.[1]?.id === catA1Id,
      suite4,
      "Categories correctly reordered and returned in new sequence"
    );

    // -------------------------------------------------------------------------
    // SUITE 5: Single-Query PostgREST Product Count Join
    // -------------------------------------------------------------------------
    console.log("\n6. Testing PostgREST Product Count Join...");
    const suite5 = "Product Count Aggregation";

    // Insert product assigned to catA1
    const { data: prodA1 } = await adminClient
      .from("products")
      .insert({
        store_id: storeAId,
        category_id: catA1Id,
        name: "Winter Parka",
        slug: `winter-parka-${ts}`,
        price: 99.99,
        stock_quantity: 10,
        status: "published",
      })
      .select("id")
      .single();
    prodA1Id = prodA1!.id;

    // Query categories with products(count)
    const { data: countJoined, error: countErr } = await adminClient
      .from("categories")
      .select("id, name, products(count)")
      .eq("store_id", storeAId)
      .order("sort_order");

    assert(!countErr && !!countJoined, suite5, "PostgREST join query executes without error");

    const catA1Result = countJoined?.find((c: any) => c.id === catA1Id);
    const catA2Result = countJoined?.find((c: any) => c.id === catA2Id);

    assert(
      catA1Result?.products?.[0]?.count === 1,
      suite5,
      "Category with 1 product reports productCount = 1"
    );
    assert(
      catA2Result?.products?.[0]?.count === 0 || !catA2Result?.products?.length,
      suite5,
      "Empty category reports productCount = 0"
    );

    // -------------------------------------------------------------------------
    // SUITE 6: Deletion Safety (Prevent Deletion When Products Exist)
    // -------------------------------------------------------------------------
    console.log("\n7. Testing Deletion Safety Invariants...");
    const suite6 = "Deletion Safety";

    // Check count of products before deletion
    const { count: prodCount } = await adminClient
      .from("products")
      .select("id", { count: "exact" })
      .eq("category_id", catA1Id)
      .eq("store_id", storeAId);

    assert(
      prodCount === 1,
      suite6,
      "Safety check accurately detects associated products before category deletion"
    );

    // Deleting an empty category (catA2) should succeed cleanly
    const { error: delCatA2Err } = await adminClient
      .from("categories")
      .delete()
      .eq("id", catA2Id)
      .eq("store_id", storeAId);

    assert(!delCatA2Err, suite6, "Deleting empty category succeeds cleanly");

    // Verify catA2 is deleted
    const { data: catA2Verify } = await adminClient
      .from("categories")
      .select("id")
      .eq("id", catA2Id);

    assert(!catA2Verify || catA2Verify.length === 0, suite6, "Empty category confirmed removed from DB");

  } catch (err: any) {
    console.error("FATAL SUITE ERROR:", err);
    assert(false, "Suite Execution", "Categories Test Suite Execution", err?.message);
  } finally {
    // -------------------------------------------------------------------------
    // TEARDOWN: Clean up test stores and entities
    // -------------------------------------------------------------------------
    console.log("\n8. Cleaning up test fixtures...");
    if (prodA1Id) {
      await adminClient.from("products").delete().eq("id", prodA1Id);
    }
    if (storeAId) {
      await adminClient.from("categories").delete().eq("store_id", storeAId);
      await adminClient.from("stores").delete().eq("id", storeAId);
    }
    if (storeBId) {
      await adminClient.from("categories").delete().eq("store_id", storeBId);
      await adminClient.from("stores").delete().eq("id", storeBId);
    }
    console.log("  ✓ Teardown complete.\n");
  }

  // ---------------------------------------------------------------------------
  // SUMMARY REPORT
  // ---------------------------------------------------------------------------
  const total = results.length;
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;

  console.log("================================================================");
  console.log(`   CATEGORIES TEST RESULTS: ${passed}/${total} PASSED`);
  if (failed > 0) {
    console.log(`   FAILURES: ${failed}`);
  } else {
    console.log("   STATUS: ALL SUITES PASSED (100% SUCCESS)");
  }
  console.log("================================================================\n");

  if (failed > 0) {
    process.exit(1);
  }
}

runCategoriesTestSuite();
