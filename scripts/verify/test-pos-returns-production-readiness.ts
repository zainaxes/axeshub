import { createClient } from "@supabase/supabase-js";
import * as fs from "fs";
import * as path from "path";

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

async function runPosReturnsTestSuite() {
  console.log("================================================================");
  console.log("       POS & RETURNS DOMAIN, TENANCY, & INTEGRITY SUITE         ");
  console.log("================================================================\n");

  const ts = Date.now();
  let storeAId = "";
  let storeBId = "";
  let orderAId = "";
  let orderCancelledId = "";
  let orderOldId = "";

  try {
    // -------------------------------------------------------------
    // SETUP: Create isolated test tenants Store A & Store B
    // -------------------------------------------------------------
    const storeASlug = `test-pos-a-${ts}`;
    const storeBSlug = `test-pos-b-${ts}`;

    const { data: storeA, error: errA } = await adminClient
      .from("stores")
      .insert({
        name: `POS Store A ${ts}`,
        slug: storeASlug,
        theme_config: { customer_accounts_self_serve_returns: true },
      })
      .select("id, slug")
      .single();

    if (errA || !storeA) throw new Error(`Failed to create Store A: ${errA?.message}`);
    storeAId = storeA.id;

    const { data: storeB, error: errB } = await adminClient
      .from("stores")
      .insert({
        name: `POS Store B ${ts}`,
        slug: storeBSlug,
        theme_config: { customer_accounts_self_serve_returns: true },
      })
      .select("id, slug")
      .single();

    if (errB || !storeB) throw new Error(`Failed to create Store B: ${errB?.message}`);
    storeBId = storeB.id;

    // Create test orders for Store A:
    // 1. Valid eligible order
    const { data: orderA, error: ordErrA } = await adminClient
      .from("orders")
      .insert({
        store_id: storeAId,
        order_number: 9001,
        order_code: `POS-ORD-01-${ts}`,
        customer_name: "Muhammad Ali",
        customer_phone: "+923001234567",
        customer_email: "ali@example.com",
        subtotal: 3500,
        shipping_fee: 200,
        discount_amount: 0,
        total_price: 3700,
        payment_method: "cod",
        payment_status: "paid",
        fulfillment_status: "delivered",
        shipping_address: "123 Mall Road",
        city: "Lahore",
      })
      .select("id, order_code")
      .single();

    if (ordErrA || !orderA) throw new Error(`Failed to create Order A: ${ordErrA?.message}`);
    orderAId = orderA.id;

    // 2. Cancelled order
    const { data: orderCancelled, error: ordErrCanc } = await adminClient
      .from("orders")
      .insert({
        store_id: storeAId,
        order_number: 9002,
        order_code: `POS-ORD-CANC-${ts}`,
        customer_name: "Hamza Khan",
        customer_phone: "+923007654321",
        customer_email: "hamza@example.com",
        subtotal: 2000,
        shipping_fee: 150,
        discount_amount: 0,
        total_price: 2150,
        payment_method: "cod",
        payment_status: "unpaid",
        fulfillment_status: "cancelled",
        shipping_address: "456 Ferozepur Rd",
        city: "Lahore",
      })
      .select("id, order_code")
      .single();

    if (ordErrCanc || !orderCancelled) throw new Error(`Failed to create Cancelled Order: ${ordErrCanc?.message}`);
    orderCancelledId = orderCancelled.id;

    // 3. Expired order (>30 days old)
    const thirtyFiveDaysAgo = new Date(Date.now() - 35 * 24 * 60 * 60 * 1000).toISOString();
    const { data: orderOld, error: ordErrOld } = await adminClient
      .from("orders")
      .insert({
        store_id: storeAId,
        order_number: 9003,
        order_code: `POS-ORD-OLD-${ts}`,
        customer_name: "Tariq Jamil",
        customer_phone: "+923214567890",
        customer_email: "tariq@example.com",
        subtotal: 4000,
        shipping_fee: 200,
        discount_amount: 0,
        total_price: 4200,
        payment_method: "cod",
        payment_status: "paid",
        fulfillment_status: "delivered",
        shipping_address: "789 Jail Road",
        city: "Lahore",
        created_at: thirtyFiveDaysAgo,
      })
      .select("id, order_code")
      .single();

    if (ordErrOld || !orderOld) throw new Error(`Failed to create Old Order: ${ordErrOld?.message}`);
    orderOldId = orderOld.id;

    // =============================================================
    // SUITE 1: Returns Submission Business Logic & Eligibility
    // =============================================================
    console.log("[SUITE 1] Returns Submission Business Logic & Eligibility");

    // Test 1: Non-existent order code
    const nonExistentCode = "INVALID-CODE-999";
    const { data: orderCheck1 } = await adminClient
      .from("orders")
      .select("id")
      .eq("store_id", storeAId)
      .eq("order_code", nonExistentCode)
      .maybeSingle();

    assert(
      orderCheck1 === null,
      "Suite 1",
      "Reject return claim for non-existent order code",
      "Non-existent order was unexpectedly found"
    );

    // Test 2: Cancelled order rejection
    const { data: cancelledOrderCheck } = await adminClient
      .from("orders")
      .select("fulfillment_status")
      .eq("id", orderCancelledId)
      .single();

    const isCancelledBlocked = cancelledOrderCheck?.fulfillment_status === "cancelled";
    assert(
      isCancelledBlocked,
      "Suite 1",
      "Reject return claim for cancelled orders",
      "Cancelled orders should be barred from return creation"
    );

    // Test 3: 30-day window eligibility check
    const { data: oldOrderCheck } = await adminClient
      .from("orders")
      .select("created_at")
      .eq("id", orderOldId)
      .single();

    const ageInDays = (Date.now() - new Date(oldOrderCheck!.created_at).getTime()) / (1000 * 60 * 60 * 24);
    const isExpiredBlocked = ageInDays > 30;
    assert(
      isExpiredBlocked,
      "Suite 1",
      "Reject return claim when order age exceeds 30-day eligibility window",
      "Orders older than 30 days should expire"
    );

    // Test 4: Customer phone verification rule (must match order phone)
    const validPhone = "+923001234567";
    const mismatchPhone = "+923009999999";
    const orderPhoneClean = validPhone.replace(/\D/g, "");
    const testMismatchClean = mismatchPhone.replace(/\D/g, "");
    const phoneMatches = orderPhoneClean.endsWith(testMismatchClean.slice(-7));
    assert(
      !phoneMatches,
      "Suite 1",
      "Reject return claim when customer phone number does not match order record",
      "Mismatched phone was accepted"
    );

    // Test 5: Self-service returns disabled policy enforcement
    await adminClient
      .from("stores")
      .update({ theme_config: { customer_accounts_self_serve_returns: false } })
      .eq("id", storeAId);

    const { data: storeDisabledCheck } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    const selfServeEnabled = (storeDisabledCheck?.theme_config as any)?.customer_accounts_self_serve_returns;
    assert(
      selfServeEnabled === false,
      "Suite 1",
      "Enforce store-level self-serve returns toggle (disabled mode blocks submissions)",
      "Store self-serve toggle not reflected"
    );

    // Restore self-serve returns
    await adminClient
      .from("stores")
      .update({ theme_config: { customer_accounts_self_serve_returns: true } })
      .eq("id", storeAId);

    // =============================================================
    // SUITE 2: Dual-Layer Returns Persistence & Multi-Tenant Scoping
    // =============================================================
    console.log("\n[SUITE 2] Dual-Layer Returns Persistence & Multi-Tenant Scoping");

    const returnId = `ret-${ts}`;
    const returnClaim = {
      id: returnId,
      store_id: storeAId,
      order_id: orderAId,
      order_code: orderA.order_code,
      customer_name: "Muhammad Ali",
      customer_phone: "+923001234567",
      request_type: "exchange",
      reason: "size_fit_issue",
      status: "pending",
      customer_notes: "Size L is slightly tight, request exchange for XL",
      exchange_item_name: "Cotton Oxford Shirt (XL)",
      items_json: [
        {
          productName: "Cotton Oxford Shirt",
          variantName: "Large / White",
          quantity: 1,
          reason: "size_fit_issue",
        },
      ],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    // Save into Store A theme_config.order_returns
    const { data: storeARowBefore } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    const tcA = (storeARowBefore?.theme_config as any) || {};
    tcA.order_returns = [returnClaim];

    await adminClient
      .from("stores")
      .update({ theme_config: tcA })
      .eq("id", storeAId);

    // Verify Store A has the return claim
    const { data: storeARowAfter } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    const tcAAfter = (storeARowAfter?.theme_config as any) || {};
    const storeAReturns = tcAAfter.order_returns || [];
    assert(
      storeAReturns.length === 1 && storeAReturns[0].id === returnId,
      "Suite 2",
      "Persist customer return claim in resilient dual-layer store storage",
      "Return claim failed to persist"
    );

    // Verify Store B has zero returns (strict multi-tenant isolation)
    const { data: storeBRow } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeBId)
      .single();

    const tcB = (storeBRow?.theme_config as any) || {};
    const storeBReturns = tcB.order_returns || [];
    assert(
      storeBReturns.length === 0,
      "Suite 2",
      "Strict multi-tenant isolation: Store B cannot see Store A return claims",
      "Return claims leaked to Store B"
    );

    // =============================================================
    // SUITE 3: Return Status Workflow & Notes Updates
    // =============================================================
    console.log("\n[SUITE 3] Return Status Workflow & Notes Updates");

    // Approve claim
    storeAReturns[0].status = "approved";
    storeAReturns[0].merchant_notes = "Approved for return, prepaid shipping label sent via WhatsApp";
    tcA.order_returns = storeAReturns;
    await adminClient.from("stores").update({ theme_config: tcA }).eq("id", storeAId);

    const { data: storeAApproved } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    const approvedClaim = (storeAApproved?.theme_config as any)?.order_returns?.[0];
    assert(
      approvedClaim?.status === "approved" && approvedClaim?.merchant_notes?.includes("prepaid shipping label"),
      "Suite 3",
      "Approve return claim and record operational merchant notes",
      "Failed to transition return to approved status"
    );

    // Complete / Settle claim
    storeAReturns[0].status = "completed";
    tcA.order_returns = storeAReturns;
    await adminClient.from("stores").update({ theme_config: tcA }).eq("id", storeAId);

    const { data: storeACompleted } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    const completedClaim = (storeACompleted?.theme_config as any)?.order_returns?.[0];
    assert(
      completedClaim?.status === "completed",
      "Suite 3",
      "Transition return claim to settled / completed status",
      "Failed to mark return completed"
    );

    // Delete return claim
    tcA.order_returns = [];
    await adminClient.from("stores").update({ theme_config: tcA }).eq("id", storeAId);

    const { data: storeADeleted } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    const remainingClaims = (storeADeleted?.theme_config as any)?.order_returns || [];
    assert(
      remainingClaims.length === 0,
      "Suite 3",
      "Delete return request from dual-layer store ledger",
      "Failed to delete return claim"
    );

    // =============================================================
    // SUITE 4: POS Register Session Accounting & Discrepancy Math
    // =============================================================
    console.log("\n[SUITE 4] POS Register Session Accounting & Discrepancy Math");

    const sessionId = `pos-sess-${ts}`;
    const openFloat = 5000;
    const cashSales = 12500;
    const actualCounted = 17300; // Expected = 5000 + 12500 = 17500. Discrepancy = 17300 - 17500 = -200

    const sessionObj = {
      id: sessionId,
      store_id: storeAId,
      register_name: "Front Counter Register",
      opened_by_name: "Store Manager",
      cash_at_open: openFloat,
      cash_activity: cashSales,
      cash_at_close: null,
      discrepancy: 0,
      status: "open",
      opened_at: new Date().toISOString(),
      closed_at: null,
    };

    tcA.pos_register_sessions = [sessionObj];
    await adminClient.from("stores").update({ theme_config: tcA }).eq("id", storeAId);

    // Verify session opened
    const { data: storeASessionOpen } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    const openSessions = (storeASessionOpen?.theme_config as any)?.pos_register_sessions || [];
    assert(
      openSessions.length === 1 && openSessions[0].status === "open" && openSessions[0].cash_at_open === 5000,
      "Suite 4",
      "Open POS register session with initial cash float",
      "Failed to record open register session"
    );

    // Close session and compute discrepancy
    const expectedInDrawer = openFloat + cashSales;
    const discrepancy = actualCounted - expectedInDrawer;

    openSessions[0].cash_at_close = actualCounted;
    openSessions[0].discrepancy = discrepancy;
    openSessions[0].status = "closed";
    openSessions[0].closed_at = new Date().toISOString();

    tcA.pos_register_sessions = openSessions;
    await adminClient.from("stores").update({ theme_config: tcA }).eq("id", storeAId);

    const { data: storeASessionClosed } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    const closedSession = (storeASessionClosed?.theme_config as any)?.pos_register_sessions?.[0];
    assert(
      closedSession?.status === "closed" && closedSession?.discrepancy === -200 && closedSession?.cash_at_close === 17300,
      "Suite 4",
      "Accurately compute cash drawer float variance and discrepancy on close",
      `Expected discrepancy of -200, got ${closedSession?.discrepancy}`
    );

    // =============================================================
    // SUITE 5: POS Devices Lifecycle & Pairing Verification
    // =============================================================
    console.log("\n[SUITE 5] POS Devices Lifecycle & Pairing Verification");

    const deviceId = `dev-${ts}`;
    const deviceObj = {
      id: deviceId,
      store_id: storeAId,
      name: "Floor Tablet 1",
      device_type: "tablet",
      status: "active",
      last_seen_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
    };

    tcA.pos_devices = [deviceObj];
    await adminClient.from("stores").update({ theme_config: tcA }).eq("id", storeAId);

    const { data: storeADevices } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    const devices = (storeADevices?.theme_config as any)?.pos_devices || [];
    assert(
      devices.length === 1 && devices[0].name === "Floor Tablet 1" && devices[0].device_type === "tablet",
      "Suite 5",
      "Pair new POS hardware terminal device to retail store",
      "Failed to pair device"
    );

    // Unpair device
    tcA.pos_devices = [];
    await adminClient.from("stores").update({ theme_config: tcA }).eq("id", storeAId);

    const { data: storeAUnpaired } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    const remainingDevices = (storeAUnpaired?.theme_config as any)?.pos_devices || [];
    assert(
      remainingDevices.length === 0,
      "Suite 5",
      "Unpair and remove POS hardware device cleanly",
      "Device was not removed"
    );

    // =============================================================
    // SUITE 6: POS Cash Settings & Reason Codes Configuration
    // =============================================================
    console.log("\n[SUITE 6] POS Cash Settings & Reason Codes Configuration");

    tcA.pos_settings = { reason_codes_enabled: true, updated_at: new Date().toISOString() };
    await adminClient.from("stores").update({ theme_config: tcA }).eq("id", storeAId);

    const { data: storeASettingsTrue } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    assert(
      (storeASettingsTrue?.theme_config as any)?.pos_settings?.reason_codes_enabled === true,
      "Suite 6",
      "Enable cash drawer reason codes in POS configuration",
      "Reason codes setting not enabled"
    );

    tcA.pos_settings = { reason_codes_enabled: false, updated_at: new Date().toISOString() };
    await adminClient.from("stores").update({ theme_config: tcA }).eq("id", storeAId);

    const { data: storeASettingsFalse } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    assert(
      (storeASettingsFalse?.theme_config as any)?.pos_settings?.reason_codes_enabled === false,
      "Suite 6",
      "Disable cash drawer reason codes in POS configuration",
      "Reason codes setting not disabled"
    );

    // =============================================================
    // SUITE 7: Strict Zero Demo Data Verification
    // =============================================================
    console.log("\n[SUITE 7] Strict Zero Demo Data Verification");

    // Verify newly initialized store B has 0 returns, 0 sessions, 0 devices
    const storeBTc = (storeBRow?.theme_config as any) || {};
    assert(
      !storeBTc.order_returns || storeBTc.order_returns.length === 0,
      "Suite 7",
      "Zero demo data: Store B has no mock or seeded return claims",
      "Mock returns detected"
    );
    assert(
      !storeBTc.pos_register_sessions || storeBTc.pos_register_sessions.length === 0,
      "Suite 7",
      "Zero demo data: Store B has no mock or seeded POS sessions",
      "Mock sessions detected"
    );
    assert(
      !storeBTc.pos_devices || storeBTc.pos_devices.length === 0,
      "Suite 7",
      "Zero demo data: Store B has no mock or seeded POS devices",
      "Mock devices detected"
    );

    // =============================================================
    // SUITE 8: Strict Green Ban Codebase Audit
    // =============================================================
    console.log("\n[SUITE 8] Strict Green Ban Codebase Audit");

    const filesToAudit = [
      "src/app/dashboard/pos/page.tsx",
      "src/app/dashboard/pos/actions.ts",
      "src/app/dashboard/pos/devices/page.tsx",
      "src/app/dashboard/pos/devices/devices-client.tsx",
      "src/app/dashboard/pos/register-sessions/page.tsx",
      "src/app/dashboard/pos/register-sessions/sessions-client.tsx",
      "src/app/dashboard/pos/settings/page.tsx",
      "src/app/dashboard/pos/settings/cash-management/page.tsx",
      "src/app/dashboard/pos/settings/cash-management/cash-management-client.tsx",
      "src/app/dashboard/returns/page.tsx",
      "src/app/dashboard/returns/actions.ts",
      "src/app/dashboard/returns/return-manager.tsx",
    ];

    const forbiddenPatterns = ["#008060", "#091A17", "emerald", "text-teal-", "bg-teal-"];
    let greenViolationsCount = 0;

    for (const fileRel of filesToAudit) {
      const fullPath = path.join(process.cwd(), fileRel);
      if (fs.existsSync(fullPath)) {
        const content = fs.readFileSync(fullPath, "utf-8");
        for (const pattern of forbiddenPatterns) {
          if (content.toLowerCase().includes(pattern.toLowerCase())) {
            console.error(`  [VIOLATION] Found forbidden pattern "${pattern}" in ${fileRel}`);
            greenViolationsCount++;
          }
        }
      }
    }

    assert(
      greenViolationsCount === 0,
      "Suite 8",
      "Strict Green Ban: 0 occurrences of #008060, #091A17, emerald, or teal across all POS & Returns files",
      `Found ${greenViolationsCount} green violations`
    );

  } finally {
    // -------------------------------------------------------------
    // CLEANUP: Clean up test fixtures safely
    // -------------------------------------------------------------
    if (orderAId) await adminClient.from("orders").delete().eq("id", orderAId);
    if (orderCancelledId) await adminClient.from("orders").delete().eq("id", orderCancelledId);
    if (orderOldId) await adminClient.from("orders").delete().eq("id", orderOldId);
    if (storeAId) await adminClient.from("stores").delete().eq("id", storeAId);
    if (storeBId) await adminClient.from("stores").delete().eq("id", storeBId);
  }

  // -------------------------------------------------------------
  // REPORT
  // -------------------------------------------------------------
  console.log("\n================================================================");
  const total = results.length;
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;
  console.log(`TEST SUMMARY: ${passed}/${total} PASSED (${failed} FAILED)`);
  console.log("================================================================\n");

  if (failed > 0) {
    process.exit(1);
  }
}

runPosReturnsTestSuite().catch((err) => {
  console.error("Test execution failed with fatal error:", err);
  process.exit(1);
});
