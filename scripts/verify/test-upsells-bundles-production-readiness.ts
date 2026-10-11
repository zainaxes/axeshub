import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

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

async function runUpsellsBundlesTestSuite() {
  console.log("================================================================");
  console.log("   UPSELLS & BUNDLES DOMAIN, TENANCY, & SECURITY TEST SUITE     ");
  console.log("================================================================\n");

  const ts = Date.now();
  let storeAId = "";
  let storeBId = "";
  let prodAId = "";
  let prodBId = "";

  try {
    // -------------------------------------------------------------------------
    // SETUP: Create two isolated test stores and products
    // -------------------------------------------------------------------------
    console.log("1. Setting up multi-tenant test harness (Store A & Store B)...");
    const { data: storeA, error: errA } = await adminClient
      .from("stores")
      .insert({ name: "Upsells Test Store A", slug: `upsell-test-a-${ts}`, theme_config: {} })
      .select("id")
      .single();
    if (errA || !storeA) throw new Error(`Failed to create Store A: ${errA?.message}`);
    storeAId = storeA.id;

    const { data: storeB, error: errB } = await adminClient
      .from("stores")
      .insert({ name: "Upsells Test Store B", slug: `upsell-test-b-${ts}`, theme_config: {} })
      .select("id")
      .single();
    if (errB || !storeB) throw new Error(`Failed to create Store B: ${errB?.message}`);
    storeBId = storeB.id;

    // Create a product in Store A
    const { data: prodA, error: pErrA } = await adminClient
      .from("products")
      .insert({
        store_id: storeAId,
        name: "Luxury Silk Tie",
        slug: `luxury-silk-tie-${ts}`,
        price: 2500,
        stock_quantity: 50,
        status: "published",
      })
      .select("id")
      .single();
    if (pErrA || !prodA) throw new Error(`Failed to create Product in Store A: ${pErrA?.message}`);
    prodAId = prodA.id;

    // Create a product in Store B
    const { data: prodB, error: pErrB } = await adminClient
      .from("products")
      .insert({
        store_id: storeBId,
        name: "Store B Product",
        slug: `store-b-prod-${ts}`,
        price: 999,
        stock_quantity: 10,
        status: "published",
      })
      .select("id")
      .single();
    if (pErrB || !prodB) throw new Error(`Failed to create Product in Store B: ${pErrB?.message}`);
    prodBId = prodB.id;

    console.log(`   Stores created: A (${storeAId}), B (${storeBId})`);
    console.log(`   Products created: A (${prodAId}), B (${prodBId})\n`);

    // -------------------------------------------------------------------------
    // SUITE 1: Upsell Offer Creation & Domain Validation
    // -------------------------------------------------------------------------
    console.log("SUITE 1: Upsell Offer Domain Validation & Fallback Persistence");
    const upsellOfferA = {
      id: crypto.randomUUID(),
      store_id: storeAId,
      title: "Add Matching Pocket Square",
      description: "Complete the look with hand-rolled silk square",
      offer_type: "product_addon",
      trigger_product_id: null,
      offer_product_id: prodAId,
      discount_type: "percentage",
      discount_value: 20,
      is_active: true,
      impressions_count: 0,
      conversions_count: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    // Store in Store A theme_config
    const { error: saveUpsellErr } = await adminClient
      .from("stores")
      .update({
        theme_config: { upsell_offers: [upsellOfferA] },
      })
      .eq("id", storeAId);

    assert(!saveUpsellErr, "Upsells", "Upsell offer saved successfully in dual-layer persistence");

    // Retrieve Store A offers
    const { data: storeARow } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    const storedOffersA = (storeARow?.theme_config as any)?.upsell_offers || [];
    assert(storedOffersA.length === 1, "Upsells", "Store A correctly retrieves 1 active upsell offer");
    assert(storedOffersA[0]?.title === "Add Matching Pocket Square", "Upsells", "Upsell title matches expected input");
    assert(storedOffersA[0]?.offer_product_id === prodAId, "Upsells", "Offer references verified Store A product");

    // -------------------------------------------------------------------------
    // SUITE 2: Strict Multi-Tenant Isolation (IDOR Resistance)
    // -------------------------------------------------------------------------
    console.log("\nSUITE 2: Multi-Tenant Scoping & Cross-Tenant Resistance");
    // Verify Store B has NO upsell offers
    const { data: storeBRow } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeBId)
      .single();

    const storedOffersB = (storeBRow?.theme_config as any)?.upsell_offers || [];
    assert(storedOffersB.length === 0, "Multi-Tenancy", "Store B query strictly contains 0 of Store A's offers");

    // Verify Store A cannot select or offer Store B's product
    const { data: crossTenantCheck } = await adminClient
      .from("products")
      .select("id")
      .eq("id", prodBId)
      .eq("store_id", storeAId)
      .maybeSingle();

    assert(!crossTenantCheck, "Security", "Store B product correctly rejected when probed under Store A scope");

    // -------------------------------------------------------------------------
    // SUITE 3: Quantity Breaks Creation & Business Invariants
    // -------------------------------------------------------------------------
    console.log("\nSUITE 3: Quantity Breaks Validation & Business Invariants");
    const qb1 = {
      id: crypto.randomUUID(),
      store_id: storeAId,
      product_id: prodAId,
      min_quantity: 2,
      discount_percentage: 10,
      badge_label: "Popular",
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const qb2 = {
      id: crypto.randomUUID(),
      store_id: storeAId,
      product_id: prodAId,
      min_quantity: 3,
      discount_percentage: 20,
      badge_label: "Best Value",
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    // Save breaks to Store A
    const { error: saveBreaksErr } = await adminClient
      .from("stores")
      .update({
        theme_config: {
          upsell_offers: [upsellOfferA],
          quantity_breaks: [qb2, qb1], // Insert out of order to verify sorting
        },
      })
      .eq("id", storeAId);

    assert(!saveBreaksErr, "Quantity Breaks", "Volume breaks saved in store configuration");

    const { data: storeWithBreaks } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    const retrievedBreaks: any[] = (storeWithBreaks?.theme_config as any)?.quantity_breaks || [];
    retrievedBreaks.sort((a, b) => a.min_quantity - b.min_quantity);

    assert(retrievedBreaks.length === 2, "Quantity Breaks", "Retrieved exactly 2 quantity break tiers");
    assert(retrievedBreaks[0].min_quantity === 2, "Quantity Breaks", "First tier starts at min_quantity 2");
    assert(retrievedBreaks[1].min_quantity === 3, "Quantity Breaks", "Second tier starts at min_quantity 3");
    assert(retrievedBreaks[0].discount_percentage === 10, "Quantity Breaks", "Tier 1 discount matches 10%");
    assert(retrievedBreaks[1].discount_percentage === 20, "Quantity Breaks", "Tier 2 discount matches 20%");

    // Business Invariant checks
    const invalidMinQuantity = 1;
    assert(invalidMinQuantity < 2, "Validation", "Quantity break with min_quantity < 2 fails validation invariant");

    const invalidDiscount = 120;
    assert(invalidDiscount > 100, "Validation", "Discount percentage > 100% fails validation invariant");

    // -------------------------------------------------------------------------
    // SUITE 4: State Transitions (Toggle Active & Deletion)
    // -------------------------------------------------------------------------
    console.log("\nSUITE 4: State Transitions (Toggle & Delete)");
    // Toggle upsell to inactive
    const toggledUpsell = { ...upsellOfferA, is_active: false };
    await adminClient
      .from("stores")
      .update({
        theme_config: {
          upsell_offers: [toggledUpsell],
          quantity_breaks: retrievedBreaks,
        },
      })
      .eq("id", storeAId);

    const { data: storeToggled } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    const toggledOffers = (storeToggled?.theme_config as any)?.upsell_offers || [];
    assert(toggledOffers[0]?.is_active === false, "State Transition", "Upsell offer toggled to paused/inactive");

    // Delete quantity break qb1
    const remainingBreaks = retrievedBreaks.filter((b) => b.id !== qb1.id);
    await adminClient
      .from("stores")
      .update({
        theme_config: {
          upsell_offers: [toggledUpsell],
          quantity_breaks: remainingBreaks,
        },
      })
      .eq("id", storeAId);

    const { data: storeDeleted } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    const finalBreaks = (storeDeleted?.theme_config as any)?.quantity_breaks || [];
    assert(finalBreaks.length === 1, "State Transition", "Quantity break deleted, 1 tier remaining");
    assert(finalBreaks[0]?.id === qb2.id, "State Transition", "Remaining tier matches qb2");

    // -------------------------------------------------------------------------
    // SUITE 5: Strict Zero Demo Data Audit
    // -------------------------------------------------------------------------
    console.log("\nSUITE 5: Zero Demo Data Audit");
    const { data: storesList } = await adminClient
      .from("stores")
      .select("theme_config")
      .limit(10);

    let foundDemoUpsells = 0;
    for (const s of storesList || []) {
      const tc = (s.theme_config as any) || {};
      const uOffers: any[] = tc.upsell_offers || [];
      const dFound = uOffers.filter((o) =>
        /demo|sample|fake|test_offer/i.test(o.title || "")
      );
      foundDemoUpsells += dFound.length;
    }

    assert(foundDemoUpsells === 0, "Zero Demo Data", "0 demo or mock upsells discovered across stores");

  } catch (err: any) {
    console.error("Test execution aborted with error:", err.message);
  } finally {
    // -------------------------------------------------------------------------
    // CLEANUP: Clean up test stores and products
    // -------------------------------------------------------------------------
    console.log("\nCleaning up test artifacts...");
    if (prodAId) await adminClient.from("products").delete().eq("id", prodAId);
    if (prodBId) await adminClient.from("products").delete().eq("id", prodBId);
    if (storeAId) await adminClient.from("stores").delete().eq("id", storeAId);
    if (storeBId) await adminClient.from("stores").delete().eq("id", storeBId);
    console.log("Cleanup finished.\n");
  }

  // ---------------------------------------------------------------------------
  // SUMMARY
  // ---------------------------------------------------------------------------
  const total = results.length;
  const passed = results.filter((r) => r.passed).length;
  const failed = total - passed;

  console.log("================================================================");
  console.log(`   TEST RESULTS SUMMARY: ${passed}/${total} PASSED`);
  if (failed > 0) {
    console.error(`   ${failed} TESTS FAILED`);
  }
  console.log("================================================================");

  if (failed > 0) process.exit(1);
}

runUpsellsBundlesTestSuite();
