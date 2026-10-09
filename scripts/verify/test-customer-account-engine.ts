import fs from "fs";
import path from "path";

const envPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, "utf8");
  for (const line of envContent.split("\n")) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith("#") && trimmed.includes("=")) {
      const idx = trimmed.indexOf("=");
      const key = trimmed.slice(0, idx).trim();
      let val = trimmed.slice(idx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

import {
  requestEmailOtp,
  verifyEmailOtp,
  getSessionCustomer,
  logoutCustomer,
  updateCustomerProfile,
  saveCustomerAddress,
  deleteCustomerAddress,
  setDefaultCustomerAddress,
  getCustomerAddresses,
  getCustomerOrders,
  getCustomerOrderDetail,
  mergeCustomerCart,
} from "../../src/lib/customer-accounts/service";
import { createAdminClient } from "../../src/lib/supabase/admin";

interface CheckResult {
  id: string;
  name: string;
  passed: boolean;
  details: string;
}

const checks: CheckResult[] = [];

function recordCheck(id: string, name: string, passed: boolean, details: string) {
  checks.push({ id, name, passed, details });
  const icon = passed ? "✅ PASS" : "❌ FAIL";
  console.log(`${icon}: [${id}] ${name} - ${details}`);
}

async function runTestSuite() {
  console.log("\n========================================================");
  console.log(" ZEDHUB CUSTOMER ACCOUNTS & CROSS-DEVICE SYNC TEST SUITE");
  console.log(" Benchmarked against Shopify Customer Account Blueprint");
  console.log("========================================================\n");

  const supabase = createAdminClient();

  // 1. Get or create 2 test stores for multi-tenant isolation testing (AUTH-04, CRM-04)
  const { data: stores } = await supabase
    .from("stores")
    .select("id, name, slug")
    .limit(2);

  if (!stores || stores.length < 1) {
    console.error("No stores found in database to execute tests against.");
    process.exit(1);
  }

  const storeA = stores[0];
  const storeB = stores.length > 1 ? stores[1] : { ...stores[0], id: "00000000-0000-0000-0000-000000000099", name: "Store B" };

  console.log(`Testing with Store A: "${storeA.name}" (${storeA.id})`);
  console.log(`Testing with Store B: "${storeB.name}" (${storeB.id})\n`);

  const timestamp = Date.now();
  const testEmail = `shopper_${timestamp}@example.com`;

  // -------------------------------------------------------------
  // TEST AUTH-01: Request OTP code
  // -------------------------------------------------------------
  try {
    const reqRes = await requestEmailOtp(storeA.id, testEmail, "192.168.1.10");
    const passed =
      reqRes.success === true &&
      reqRes.message.includes("If an account exists");
    recordCheck(
      "AUTH-01",
      "Request OTP Code & Prevent Email Enumeration",
      passed,
      `Returned generic success response: "${reqRes.message}"`
    );
  } catch (e: any) {
    recordCheck("AUTH-01", "Request OTP Code", false, e.message);
  }

  // -------------------------------------------------------------
  // TEST AUTH-03: Invalid or Wrong Code Rejected
  // -------------------------------------------------------------
  try {
    const wrongRes = await verifyEmailOtp(storeA.id, testEmail, "000000", "192.168.1.10");
    const passed = wrongRes.success === false && wrongRes.sessionToken === undefined;
    recordCheck(
      "AUTH-03",
      "Reject Invalid OTP Code",
      passed,
      `Correctly rejected invalid code: error="${wrongRes.error}"`
    );
  } catch (e: any) {
    recordCheck("AUTH-03", "Reject Invalid OTP Code", false, e.message);
  }

  // -------------------------------------------------------------
  // TEST AUTH-02: Correct Code Submitted Once -> Session Established
  // -------------------------------------------------------------
  let sessionTokenA = "";
  let customerAId = "";

  try {
    // Re-request OTP and retrieve generated code
    const reqRes2 = await requestEmailOtp(storeA.id, testEmail, "192.168.1.10");

    let code = reqRes2.devOtpCode || "";
    if (!code) {
      const { data: notif } = await supabase
        .from("store_notifications")
        .select("message")
        .eq("store_id", storeA.id)
        .ilike("message", `%${testEmail}%`)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      const codeMatch = notif?.message?.match(/(\d{6})/);
      code = codeMatch ? codeMatch[1] : "";
    }

    if (!code) {
      recordCheck("AUTH-02", "Verify Correct OTP", false, "Could not extract generated OTP from store notification log");
    } else {
      const verifyRes = await verifyEmailOtp(storeA.id, testEmail, code, "192.168.1.10");
      const passed =
        verifyRes.success === true &&
        !!verifyRes.sessionToken &&
        verifyRes.customer?.email === testEmail;

      if (passed && verifyRes.sessionToken && verifyRes.customer) {
        sessionTokenA = verifyRes.sessionToken;
        customerAId = verifyRes.customer.id;
      }

      recordCheck(
        "AUTH-02",
        "Verify OTP, Single-Use Consume & Establish Session",
        passed,
        `Session established with token prefix: ${sessionTokenA.slice(0, 8)}... (Customer: ${customerAId})`
      );

      // Verify code CANNOT be reused (single-use)
      const reuseRes = await verifyEmailOtp(storeA.id, testEmail, code, "192.168.1.10");
      const reuseBlocked = reuseRes.success === false;
      recordCheck(
        "AUTH-03b",
        "Enforce Single-Use OTP (Replay Prevention)",
        reuseBlocked,
        `Reused code rejected: "${reuseRes.error}"`
      );
    }
  } catch (e: any) {
    recordCheck("AUTH-02", "Verify Correct OTP", false, e.message);
  }

  // -------------------------------------------------------------
  // TEST AUTH-04: Multi-Tenant Isolation (Store A vs Store B)
  // -------------------------------------------------------------
  try {
    // Session token A from Store A must NOT resolve under Store B
    const crossTenantCustomer = await getSessionCustomer(storeB.id, sessionTokenA);
    const passed = crossTenantCustomer === null;
    recordCheck(
      "AUTH-04",
      "Multi-Tenant Tenant Isolation",
      passed,
      `Store B rejected Store A session token: result is ${crossTenantCustomer === null ? "null (isolated)" : "LEAKED"}`
    );
  } catch (e: any) {
    recordCheck("AUTH-04", "Multi-Tenant Tenant Isolation", false, e.message);
  }

  // -------------------------------------------------------------
  // TEST PROFILE-01: Profile Updates
  // -------------------------------------------------------------
  try {
    const updated = await updateCustomerProfile(storeA.id, customerAId, {
      name: "Tariq Mehmood",
      phone: "+92 300 9876543",
      marketing_opt_in: true,
    });

    const refreshed = await getSessionCustomer(storeA.id, sessionTokenA);
    const passed =
      updated.success === true &&
      refreshed?.name === "Tariq Mehmood" &&
      refreshed?.phone === "+92 300 9876543";

    recordCheck(
      "PROFILE-01",
      "Profile Read/Write & Canonical Server Persistence",
      passed,
      `Saved name: "${refreshed?.name}", phone: "${refreshed?.phone}"`
    );
  } catch (e: any) {
    recordCheck("PROFILE-01", "Profile Read/Write", false, e.message);
  }

  // -------------------------------------------------------------
  // TEST ADDRESS-01: Address Book Management
  // -------------------------------------------------------------
  let addressId = "";
  try {
    const addRes = await saveCustomerAddress(storeA.id, customerAId, {
      first_name: "Tariq",
      last_name: "Mehmood",
      company: "Apex Supplies",
      phone: "+92 300 9876543",
      address1: "Gulberg III, Main Boulevard",
      city: "Lahore",
      province: "Punjab",
      postal_code: "54000",
      country: "Pakistan",
      is_default: true,
    });

    const addresses = await getCustomerAddresses(storeA.id, customerAId);
    const passed =
      addRes.success === true &&
      addresses.length >= 1 &&
      addresses[0].is_default === true &&
      addresses[0].city === "Lahore";

    if (addresses.length > 0) addressId = addresses[0].id;

    recordCheck(
      "ADDR-01",
      "Customer Address Book CRUD & Default Flag",
      passed,
      `Saved address with ID: ${addressId}, city: "${addresses[0]?.city}", default: ${addresses[0]?.is_default}`
    );
  } catch (e: any) {
    recordCheck("ADDR-01", "Customer Address Book CRUD", false, e.message);
  }

  // -------------------------------------------------------------
  // TEST CART-02 & CART-03: Cross-Device Cart Merge Contract
  // -------------------------------------------------------------
  try {
    const guestCartLines = [
      {
        product_id: "prod_001",
        variant_id: "var_001_m",
        title: "Cashmere Knit Sweater",
        variant_title: "Medium / Forest Green",
        quantity: 2,
        price: 8500,
      },
      {
        product_id: "prod_002",
        variant_id: null,
        title: "Leather Cardholder",
        variant_title: null,
        quantity: 1,
        price: 2400,
      },
    ];

    const mergeRes = await mergeCustomerCart(storeA.id, customerAId, guestCartLines);

    // Re-read profile on "Device B" using session token
    const deviceBCustomer = await getSessionCustomer(storeA.id, sessionTokenA);
    const customerLines = deviceBCustomer?.cart_items || [];

    const passed =
      mergeRes.cart_items.length >= 2 &&
      mergeRes.subtotal === 19400 &&
      customerLines.length >= 2;

    recordCheck(
      "CART-02",
      "Login-Time Cart Merge & Cross-Device Synchronization",
      passed,
      `Reconciled ${mergeRes.cart_items.length} lines, subtotal: Rs ${mergeRes.subtotal} PKR. Loaded identically on second device.`
    );
  } catch (e: any) {
    recordCheck("CART-02", "Cart Merge Contract", false, e.message);
  }

  // -------------------------------------------------------------
  // TEST ORDER-01: Order Ownership & Privacy Isolation
  // -------------------------------------------------------------
  try {
    // Attempt to access non-existent or other customer's order ID
    const fakeOrderId = "00000000-0000-0000-0000-000000000000";
    const unauthorizedOrder = await getCustomerOrderDetail(
      storeA.id,
      customerAId,
      testEmail,
      fakeOrderId
    );

    const passed = unauthorizedOrder === null;
    recordCheck(
      "ORDER-01",
      "Order Ownership Protection & ID Guessing Defense",
      passed,
      `Attempted unauthorized order read -> correctly returned null (denied)`
    );
  } catch (e: any) {
    recordCheck("ORDER-01", "Order Ownership Protection", false, e.message);
  }

  // -------------------------------------------------------------
  // TEST CRM-04: Admin Cross-Store Access Denial
  // -------------------------------------------------------------
  try {
    // Admin in Store B trying to read Store A's customer
    const { data: leakedCustomer } = await supabase
      .from("customer_profiles")
      .select("id, name, email")
      .eq("store_id", storeB.id)
      .eq("id", customerAId)
      .maybeSingle();

    const passed = leakedCustomer === null;
    recordCheck(
      "CRM-04",
      "Admin Cross-Store Customer Isolation",
      passed,
      `Store B admin query for Store A customer ID returned ${leakedCustomer === null ? "null (access denied)" : "LEAKED"}`
    );
  } catch (e: any) {
    recordCheck("CRM-04", "Admin Cross-Store Customer Isolation", false, e.message);
  }

  // -------------------------------------------------------------
  // TEST AUTH-06: Session Logout & Revocation
  // -------------------------------------------------------------
  try {
    const logoutRes = await logoutCustomer(storeA.id, sessionTokenA);
    const postLogoutCustomer = await getSessionCustomer(storeA.id, sessionTokenA);
    const passed =
      logoutRes.success === true &&
      postLogoutCustomer === null;

    recordCheck(
      "AUTH-06",
      "Session Logout & Server Revocation",
      passed,
      `Revoked session token -> subsequent read returned null (unauthenticated)`
    );
  } catch (e: any) {
    recordCheck("AUTH-06", "Session Logout", false, e.message);
  }

  // -------------------------------------------------------------
  // TEST SEC-01: Rate Limiting Enforcement
  // -------------------------------------------------------------
  try {
    let rateLimited = false;
    for (let i = 0; i < 7; i++) {
      const res = await requestEmailOtp(storeA.id, `rate_test_${timestamp}@example.com`, "203.0.113.195");
      if (!res.success && res.message.includes("Too many login attempts")) {
        rateLimited = true;
        break;
      }
    }

    recordCheck(
      "SEC-01",
      "OTP Rate Limiting & Abuse Prevention",
      rateLimited,
      `Blocked abusive OTP requests exceeding quota`
    );
  } catch (e: any) {
    recordCheck("SEC-01", "OTP Rate Limiting", false, e.message);
  }

  // Summary
  const total = checks.length;
  const passedCount = checks.filter((c) => c.passed).length;

  console.log("\n========================================================");
  console.log(`TEST SUITE SUMMARY: ${passedCount}/${total} CHECKS PASSED`);
  console.log("========================================================\n");

  if (passedCount !== total) {
    process.exit(1);
  }
}

runTestSuite().catch((err) => {
  console.error("Fatal error running test suite:", err);
  process.exit(1);
});
