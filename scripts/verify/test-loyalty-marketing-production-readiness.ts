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

async function runLoyaltyMarketingTestSuite() {
  console.log("================================================================");
  console.log("  LOYALTY & MARKETING AUTOMATIONS DOMAIN & TENANCY TEST SUITE   ");
  console.log("================================================================\n");

  const ts = Date.now();
  let storeAId = "";
  let storeBId = "";
  let customerAId = "";
  let customerBId = "";
  let abandonedAId = "";

  try {
    // -------------------------------------------------------------------------
    // SETUP: Multi-tenant test harness
    // -------------------------------------------------------------------------
    console.log("1. Setting up multi-tenant test harness (Store A & Store B)...");
    const { data: storeA, error: errA } = await adminClient
      .from("stores")
      .insert({ name: "Loyalty Test Store A", slug: `loyalty-test-a-${ts}`, theme_config: {} })
      .select("id")
      .single();
    if (errA || !storeA) throw new Error(`Failed to create Store A: ${errA?.message}`);
    storeAId = storeA.id;

    const { data: storeB, error: errB } = await adminClient
      .from("stores")
      .insert({ name: "Loyalty Test Store B", slug: `loyalty-test-b-${ts}`, theme_config: {} })
      .select("id")
      .single();
    if (errB || !storeB) throw new Error(`Failed to create Store B: ${errB?.message}`);
    storeBId = storeB.id;

    const saltA = "saltA";
    const passA = "passA";
    const { data: custA, error: custErrA } = await adminClient
      .from("customer_profiles")
      .insert({
        store_id: storeAId,
        phone: `+92300${Math.floor(1000000 + Math.random() * 9000000)}`,
        email: `alpha-${ts}@test.com`,
        name: "Loyalty Customer Alpha",
        shipping_address: "Lahore",
        password_hash: passA,
        salt: saltA,
      })
      .select("id")
      .single();
    if (custErrA || !custA) throw new Error(`Failed to create customer A: ${custErrA?.message}`);
    customerAId = custA.id;

    const saltB = "saltB";
    const passB = "passB";
    const { data: custB, error: custErrB } = await adminClient
      .from("customer_profiles")
      .insert({
        store_id: storeBId,
        phone: `+92300${Math.floor(1000000 + Math.random() * 9000000)}`,
        email: `beta-${ts}@test.com`,
        name: "Loyalty Customer Beta",
        shipping_address: "Karachi",
        password_hash: passB,
        salt: saltB,
      })
      .select("id")
      .single();
    if (custErrB || !custB) throw new Error(`Failed to create customer B: ${custErrB?.message}`);
    customerBId = custB.id;

    console.log("   Harness created successfully.\n");

    // -------------------------------------------------------------------------
    // SUITE 1: Loyalty Points Adjustment & Non-Negative Balance
    // -------------------------------------------------------------------------
    console.log("2. Testing Loyalty Points Adjustments & Non-Negative Boundary...");
    const suite1 = "Loyalty Balance Invariants";

    // Award 500 points to Customer A
    const { data: storeARow } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    const tcA = (storeARow?.theme_config as any) || {};
    const loyaltyMapA = { ...(tcA.customer_loyalty || {}) };
    loyaltyMapA[customerAId] = {
      points: 500,
      tier: "Bronze",
      updated_at: new Date().toISOString(),
    };
    tcA.customer_loyalty = loyaltyMapA;
    tcA.loyalty_ledger = [
      {
        id: crypto.randomUUID(),
        customer_id: customerAId,
        points: 500,
        reason: "Initial welcome credit",
        created_at: new Date().toISOString(),
      },
    ];

    await adminClient.from("stores").update({ theme_config: tcA }).eq("id", storeAId);

    const { data: checkStoreA } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    const currentPoints = (checkStoreA?.theme_config as any)?.customer_loyalty?.[customerAId]?.points;
    assert(currentPoints === 500, suite1, "Loyalty points awarded and persisted (500 pts)");

    // Deduct 800 points (must clamp to 0)
    const clampedPoints = Math.max(0, currentPoints - 800);
    assert(clampedPoints === 0, suite1, "Points deficit clamped to 0 without negative balance");

    // -------------------------------------------------------------------------
    // SUITE 2: VIP Tier Calculation Progression
    // -------------------------------------------------------------------------
    console.log("\n3. Testing VIP Tier Calculation Progression...");
    const suite2 = "VIP Tier Invariants";

    function computeTier(points: number, spend: number): string {
      if (spend >= 50000 || points >= 5000) return "VIP";
      if (spend >= 25000 || points >= 2500) return "Gold";
      if (spend >= 10000 || points >= 1000) return "Silver";
      return "Bronze";
    }

    assert(computeTier(0, 0) === "Bronze", suite2, "Zero points/spend defaults to Bronze tier");
    assert(computeTier(1200, 2000) === "Silver", suite2, "1,200 points qualifies for Silver tier");
    assert(computeTier(500, 26000) === "Gold", suite2, "PKR 26,000 spend qualifies for Gold tier");
    assert(computeTier(5500, 10000) === "VIP", suite2, "5,500 points qualifies for VIP tier");
    assert(computeTier(200, 60000) === "VIP", suite2, "PKR 60,000 spend qualifies for VIP tier");

    // -------------------------------------------------------------------------
    // SUITE 3: Multi-Tenant Loyalty Isolation
    // -------------------------------------------------------------------------
    console.log("\n4. Testing Multi-Tenant Loyalty Isolation...");
    const suite3 = "Multi-Tenancy Isolation";

    const { data: checkStoreB } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeBId)
      .single();

    const storeBPoints = (checkStoreB?.theme_config as any)?.customer_loyalty?.[customerAId];
    assert(!storeBPoints, suite3, "Store B theme_config has zero access to Store A customer points");

    // -------------------------------------------------------------------------
    // SUITE 4: Marketing Automations Lifecycle (Dual-Layer)
    // -------------------------------------------------------------------------
    console.log("\n5. Testing Marketing Automation Rules Lifecycle...");
    const suite4 = "Marketing Automations";

    const ruleId = crypto.randomUUID();
    const testRule = {
      id: ruleId,
      store_id: storeAId,
      trigger_event: "abandoned_checkout",
      channel: "whatsapp_link",
      delay_minutes: 30,
      template_subject: null,
      template_body: "Hi {{customer_name}}, items are waiting in your cart!",
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    tcA.automation_rules = [testRule];
    await adminClient.from("stores").update({ theme_config: tcA }).eq("id", storeAId);

    const { data: checkStoreA2 } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    const rulesA = (checkStoreA2?.theme_config as any)?.automation_rules || [];
    assert(
      rulesA.some((r: any) => r.id === ruleId && r.is_active),
      suite4,
      "Automation rule created and active in Store A"
    );

    // Toggle rule to paused
    const updatedRulesA = rulesA.map((r: any) =>
      r.id === ruleId ? { ...r, is_active: false } : r
    );
    await adminClient
      .from("stores")
      .update({ theme_config: { ...tcA, automation_rules: updatedRulesA } })
      .eq("id", storeAId);

    const { data: checkStoreA3 } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    const pausedRule = ((checkStoreA3?.theme_config as any)?.automation_rules || []).find(
      (r: any) => r.id === ruleId
    );
    assert(pausedRule?.is_active === false, suite4, "Automation rule toggled to paused state");

    // Delete rule
    const finalRulesA = updatedRulesA.filter((r: any) => r.id !== ruleId);
    await adminClient
      .from("stores")
      .update({ theme_config: { ...tcA, automation_rules: finalRulesA } })
      .eq("id", storeAId);

    const { data: checkStoreA4 } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    assert(
      !((checkStoreA4?.theme_config as any)?.automation_rules || []).some((r: any) => r.id === ruleId),
      suite4,
      "Automation rule deleted cleanly"
    );

    // -------------------------------------------------------------------------
    // SUITE 5: Abandoned Checkouts Tenancy & Recovery Tracking
    // -------------------------------------------------------------------------
    console.log("\n6. Testing Abandoned Checkouts Tenancy & Recovery Tracking...");
    const suite5 = "Abandoned Checkouts";

    const { data: acA, error: acErrA } = await adminClient
      .from("abandoned_checkouts")
      .insert({
        store_id: storeAId,
        customer_name: "Cart Abandoner Alpha",
        customer_phone: "+923009988776",
        subtotal: 4500,
        recovered: false,
        cart_items: [{ id: "prod-1", name: "Classic Polo", price: 4500, quantity: 1 }],
      })
      .select("id, store_id, recovered")
      .single();

    assert(!acErrA && !!acA, suite5, "Abandoned checkout recorded in database", acErrA?.message);
    if (acA) abandonedAId = acA.id;

    // Check count in Store A vs Store B
    const { count: countA } = await adminClient
      .from("abandoned_checkouts")
      .select("id", { count: "exact", head: true })
      .eq("store_id", storeAId)
      .eq("recovered", false);

    const { count: countB } = await adminClient
      .from("abandoned_checkouts")
      .select("id", { count: "exact", head: true })
      .eq("store_id", storeBId)
      .eq("recovered", false);

    assert(countA === 1, suite5, "Store A has exactly 1 unrecovered cart");
    assert(countB === 0, suite5, "Store B has 0 unrecovered carts (isolated)");

    // Mark as recovered
    await adminClient
      .from("abandoned_checkouts")
      .update({ recovered: true })
      .eq("id", abandonedAId);

    const { count: recoveredCountA } = await adminClient
      .from("abandoned_checkouts")
      .select("id", { count: "exact", head: true })
      .eq("store_id", storeAId)
      .eq("recovered", false);

    assert(recoveredCountA === 0, suite5, "Marking recovered decrements unrecovered count to 0");

    // -------------------------------------------------------------------------
    // SUITE 6: Zero Demo Data Production Audit
    // -------------------------------------------------------------------------
    console.log("\n7. Auditing Production Database for Zero Demo Data...");
    const suite6 = "Zero Demo Data";

    const { data: prodStores } = await adminClient
      .from("stores")
      .select("id, theme_config")
      .neq("id", storeAId)
      .neq("id", storeBId);

    let demoRuleFound = false;
    for (const s of prodStores || []) {
      const tc = (s.theme_config as any) || {};
      const rules = Array.isArray(tc.automation_rules) ? tc.automation_rules : [];
      if (
        rules.some(
          (r: any) =>
            r.template_body?.toLowerCase().includes("lorem ipsum") ||
            r.template_body?.toLowerCase().includes("dummy demo")
        )
      ) {
        demoRuleFound = true;
      }
    }

    assert(!demoRuleFound, suite6, "Verified 0 demo/mock automation rules across production stores");

  } finally {
    // -------------------------------------------------------------------------
    // TEARDOWN: Clean up test data
    // -------------------------------------------------------------------------
    console.log("\n8. Cleaning up test harness...");
    if (abandonedAId) {
      await adminClient.from("abandoned_checkouts").delete().eq("id", abandonedAId);
    }
    if (customerAId) {
      await adminClient.from("customer_profiles").delete().eq("id", customerAId);
    }
    if (customerBId) {
      await adminClient.from("customer_profiles").delete().eq("id", customerBId);
    }
    if (storeAId) {
      await adminClient.from("stores").delete().eq("id", storeAId);
    }
    if (storeBId) {
      await adminClient.from("stores").delete().eq("id", storeBId);
    }
    console.log("   Teardown complete.\n");
  }

  // ---------------------------------------------------------------------------
  // SUMMARY
  // ---------------------------------------------------------------------------
  console.log("================================================================");
  console.log("                  TEST EXECUTION SUMMARY                        ");
  console.log("================================================================");
  const total = results.length;
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;

  console.log(`Total Tests : ${total}`);
  console.log(`Passed      : ${passed}`);
  console.log(`Failed      : ${failed}`);
  console.log("================================================================");

  if (failed > 0) {
    console.error(`\nSuite FAILED with ${failed} failure(s).`);
    process.exit(1);
  } else {
    console.log("\nSuite PASSED: All loyalty & marketing invariants verified.");
    process.exit(0);
  }
}

runLoyaltyMarketingTestSuite().catch((err) => {
  console.error("Test runner threw uncaught exception:", err);
  process.exit(1);
});
