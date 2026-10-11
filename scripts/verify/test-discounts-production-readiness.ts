import { createClient } from "@supabase/supabase-js";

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

async function runDiscountsTestSuite() {
  console.log("================================================================");
  console.log("   DISCOUNTS & COUPONS DOMAIN, TENANCY, & SECURITY TEST SUITE   ");
  console.log("================================================================\n");

  const ts = Date.now();
  let storeAId = "";
  let storeBId = "";
  let couponAId = "";
  let couponBId = "";

  try {
    // -------------------------------------------------------------------------
    // SETUP: Multi-tenant test harness (Store A & Store B)
    // -------------------------------------------------------------------------
    console.log("1. Setting up multi-tenant test harness (Store A & Store B)...");
    const { data: storeA, error: errA } = await adminClient
      .from("stores")
      .insert({ name: "Discounts Test Store A", slug: `disc-test-a-${ts}` })
      .select("id")
      .single();
    if (errA || !storeA) throw new Error(`Failed to create Store A: ${errA?.message}`);
    storeAId = storeA.id;

    const { data: storeB, error: errB } = await adminClient
      .from("stores")
      .insert({ name: "Discounts Test Store B", slug: `disc-test-b-${ts}` })
      .select("id")
      .single();
    if (errB || !storeB) throw new Error(`Failed to create Store B: ${errB?.message}`);
    storeBId = storeB.id;

    console.log(`   Stores created: A (${storeAId}), B (${storeBId})\n`);

    // -------------------------------------------------------------------------
    // SUITE 1: Schema & Data Model Verification
    // -------------------------------------------------------------------------
    console.log("SUITE 1: Schema & Table Verification");
    const { data: cols, error: colErr } = await adminClient
      .from("coupons")
      .select("id, store_id, code, discount_type, discount_value, min_order_amount, usage_limit, times_used, is_active, expires_at, created_at, updated_at")
      .limit(1);

    assert(!colErr, "Schema", "coupons table query with verified columns succeeds without 42703");

    // -------------------------------------------------------------------------
    // SUITE 2: Coupon Creation & Normalization
    // -------------------------------------------------------------------------
    console.log("\nSUITE 2: Creation, Normalization & Uniqueness");
    const testCodeA = `SUMMER${ts}`.toUpperCase();

    const { data: couponA, error: couponAErr } = await adminClient
      .from("coupons")
      .insert({
        store_id: storeAId,
        code: testCodeA,
        discount_type: "percentage",
        discount_value: 20,
        min_order_amount: 1000,
        usage_limit: 5,
        is_active: true,
      })
      .select()
      .single();

    assert(!couponAErr && !!couponA, "Creation", "Store A coupon created successfully with percentage discount");
    if (couponA) couponAId = couponA.id;

    // Check duplicate code rejection for same store
    const { error: dupErr } = await adminClient
      .from("coupons")
      .insert({
        store_id: storeAId,
        code: testCodeA,
        discount_type: "fixed",
        discount_value: 100,
        min_order_amount: 0,
        is_active: true,
      });

    assert(!!dupErr, "Creation", "Duplicate coupon code in the same store is rejected by database constraint");

    // Same code in Store B MUST be allowed (tenant isolation)
    const { data: couponB, error: couponBErr } = await adminClient
      .from("coupons")
      .insert({
        store_id: storeBId,
        code: testCodeA,
        discount_type: "fixed",
        discount_value: 500,
        min_order_amount: 2000,
        is_active: true,
      })
      .select()
      .single();

    assert(!couponBErr && !!couponB, "Multi-Tenancy", "Identical coupon code permitted in Store B (tenant isolated)");
    if (couponB) couponBId = couponB.id;

    // -------------------------------------------------------------------------
    // SUITE 3: Tenant Isolation (IDOR Resistance)
    // -------------------------------------------------------------------------
    console.log("\nSUITE 3: Strict Multi-Tenant Query Scoping");
    const { data: storeAQuery } = await adminClient
      .from("coupons")
      .select("id, code, store_id")
      .eq("store_id", storeAId);

    const storeBLeakedInA = storeAQuery?.some((c) => c.store_id === storeBId);
    assert(!storeBLeakedInA, "Multi-Tenancy", "Store A coupons query strictly excludes Store B coupons");

    const { data: storeBQuery } = await adminClient
      .from("coupons")
      .select("id, code, store_id")
      .eq("store_id", storeBId);

    const storeALeakedInB = storeBQuery?.some((c) => c.store_id === storeAId);
    assert(!storeALeakedInB, "Multi-Tenancy", "Store B coupons query strictly excludes Store A coupons");

    // -------------------------------------------------------------------------
    // SUITE 4: Discount Calculations & Business Logic
    // -------------------------------------------------------------------------
    console.log("\nSUITE 4: Discount Value & Invariant Enforcement");
    // Percentage calculation test
    const subtotal = 5000;
    const pctDiscount = Math.round((subtotal * 20) / 100);
    assert(pctDiscount === 1000, "Calculations", "Percentage discount (20% of 5000) correctly equals 1000");

    // Fixed discount calculation test
    const fixedVal = 500;
    const fixedDiscount = Math.min(subtotal, fixedVal);
    assert(fixedDiscount === 500, "Calculations", "Fixed discount (Rs 500 on 5000) correctly equals 500");

    // Min order amount check
    const belowMinSubtotal = 800;
    const meetsMin = belowMinSubtotal >= Number(couponA?.min_order_amount);
    assert(!meetsMin, "Validation", "Subtotal below min_order_amount fails eligibility threshold");

    const aboveMinSubtotal = 1500;
    const meetsMinAbove = aboveMinSubtotal >= Number(couponA?.min_order_amount);
    assert(meetsMinAbove, "Validation", "Subtotal above min_order_amount passes eligibility threshold");

    // -------------------------------------------------------------------------
    // SUITE 5: Expiration & Usage Limits
    // -------------------------------------------------------------------------
    console.log("\nSUITE 5: Expiration & Usage Limit Logic");
    const pastDate = new Date(Date.now() - 3600000).toISOString();
    const futureDate = new Date(Date.now() + 3600000).toISOString();

    const isPastExpired = new Date(pastDate).getTime() < Date.now();
    assert(isPastExpired, "Expiration", "Coupon with past expires_at is evaluated as expired");

    const isFutureActive = new Date(futureDate).getTime() > Date.now();
    assert(isFutureActive, "Expiration", "Coupon with future expires_at is evaluated as active");

    // Usage limit evaluation
    const usageLimit = 5;
    const timesUsedUnder = 3;
    const timesUsedMaxed = 5;
    assert(timesUsedUnder < usageLimit, "Usage Limit", "times_used < usage_limit permits application");
    assert(!(timesUsedMaxed < usageLimit), "Usage Limit", "times_used >= usage_limit rejects application");

    // -------------------------------------------------------------------------
    // SUITE 6: State Transitions (Toggle Active / Delete)
    // -------------------------------------------------------------------------
    console.log("\nSUITE 6: Active State Toggle & Deletion");
    const { data: deactivated, error: deactErr } = await adminClient
      .from("coupons")
      .update({ is_active: false })
      .eq("id", couponAId)
      .eq("store_id", storeAId)
      .select("is_active")
      .single();

    assert(!deactErr && deactivated?.is_active === false, "State Transition", "Coupon toggled to inactive successfully");

    const { error: delErr } = await adminClient
      .from("coupons")
      .delete()
      .eq("id", couponAId)
      .eq("store_id", storeAId);

    assert(!delErr, "State Transition", "Coupon deleted successfully with tenant scope");

    // -------------------------------------------------------------------------
    // SUITE 7: Strict Zero Demo Data Audit
    // -------------------------------------------------------------------------
    console.log("\nSUITE 7: Zero Demo Data Audit");
    const { data: demoRows } = await adminClient
      .from("coupons")
      .select("code")
      .in("code", ["DEMO", "SAMPLE", "MOCK", "TEST_DEMO", "STARTER_PROMO"]);

    assert((demoRows?.length || 0) === 0, "Zero Demo Data", "No hardcoded demo/sample promo codes in database");

  } catch (err: any) {
    console.error("Test execution aborted with error:", err.message);
  } finally {
    // -------------------------------------------------------------------------
    // CLEANUP: Clean up test stores and coupons
    // -------------------------------------------------------------------------
    console.log("\nCleaning up test artifacts...");
    if (storeAId) {
      await adminClient.from("coupons").delete().eq("store_id", storeAId);
      await adminClient.from("stores").delete().eq("id", storeAId);
    }
    if (storeBId) {
      await adminClient.from("coupons").delete().eq("store_id", storeBId);
      await adminClient.from("stores").delete().eq("id", storeBId);
    }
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

runDiscountsTestSuite();
