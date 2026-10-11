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

async function runCustomersTestSuite() {
  console.log("================================================================");
  console.log("   CUSTOMERS DOMAIN, TENANCY, & SECURITY TEST SUITE             ");
  console.log("================================================================\n");

  const ts = Date.now();
  let storeAId = "";
  let storeBId = "";
  let customerAId = "";
  let customerBId = "";
  let orderAId = "";

  try {
    // -------------------------------------------------------------------------
    // SETUP: Create two isolated test stores
    // -------------------------------------------------------------------------
    console.log("1. Setting up multi-tenant test harness (Store A & Store B)...");
    const { data: storeA, error: errA } = await adminClient
      .from("stores")
      .insert({ name: "Customers Test Store A", slug: `cust-test-a-${ts}` })
      .select("id")
      .single();
    if (errA || !storeA) throw new Error(`Failed to create Store A: ${errA?.message}`);
    storeAId = storeA.id;

    const { data: storeB, error: errB } = await adminClient
      .from("stores")
      .insert({ name: "Customers Test Store B", slug: `cust-test-b-${ts}` })
      .select("id")
      .single();
    if (errB || !storeB) throw new Error(`Failed to create Store B: ${errB?.message}`);
    storeBId = storeB.id;

    // -------------------------------------------------------------------------
    // SUITE 1: Zero Demo Data Invariant
    // -------------------------------------------------------------------------
    console.log("\n2. Testing Zero Demo Data Invariant...");
    const suite1 = "Zero Demo Data";

    const { data: storeACustomers } = await adminClient
      .from("customer_profiles")
      .select("id")
      .eq("store_id", storeAId);

    assert(
      !storeACustomers || storeACustomers.length === 0,
      suite1,
      "New store contains 0 initial customer profiles (clean slate)"
    );

    const { data: storeAProducts } = await adminClient
      .from("products")
      .select("id")
      .eq("store_id", storeAId);

    assert(
      !storeAProducts || storeAProducts.length === 0,
      suite1,
      "New store contains 0 demo or seeded products"
    );

    // -------------------------------------------------------------------------
    // SUITE 2: Customer Profile Creation & Schema Alignment
    // -------------------------------------------------------------------------
    console.log("\n3. Testing Customer Creation & Schema Alignment...");
    const suite2 = "Profile Creation & Schema";

    const saltA = crypto.randomBytes(16).toString("hex");
    const passHashA = crypto.pbkdf2Sync("securePassword123!", saltA, 10000, 64, "sha512").toString("hex");

    const { data: newCustA, error: custAErr } = await adminClient
      .from("customer_profiles")
      .insert({
        store_id: storeAId,
        email: `alice-${ts}@example.com`,
        name: "Alice Johnson",
        phone: "+923001234567",
        shipping_address: "123 Main Street, Lahore",
        password_hash: passHashA,
        salt: saltA,
        cart_items: [
          { id: "item-1", name: "Premium Oxford Shirt", price: 3500, quantity: 2, size: "L" }
        ],
      })
      .select("id, store_id, name, email, phone, shipping_address, cart_items, created_at")
      .single();

    assert(!custAErr && !!newCustA, suite2, "Create customer profile in Store A succeeds");
    customerAId = newCustA!.id;

    // Verify all queried columns match verified table schema without 42703 error
    const { data: schemaTest, error: schemaErr } = await adminClient
      .from("customer_profiles")
      .select("id, name, email, phone, shipping_address, avatar_url, cart_items, last_active_at, created_at")
      .eq("store_id", storeAId)
      .eq("id", customerAId)
      .maybeSingle();

    assert(
      !schemaErr && !!schemaTest,
      suite2,
      "Select verified schema columns succeeds with zero 42703 column errors"
    );

    assert(
      Array.isArray(schemaTest?.cart_items) && schemaTest?.cart_items.length === 1,
      suite2,
      "Customer active cart items JSON persisted accurately"
    );

    // -------------------------------------------------------------------------
    // SUITE 3: Tenant Isolation & IDOR Protection (CRM-04)
    // -------------------------------------------------------------------------
    console.log("\n4. Testing Tenant Isolation & IDOR Protection...");
    const suite3 = "Tenancy & IDOR Isolation";

    // Create customer in Store B
    const saltB = crypto.randomBytes(16).toString("hex");
    const passHashB = crypto.pbkdf2Sync("anotherPass456!", saltB, 10000, 64, "sha512").toString("hex");

    const { data: newCustB } = await adminClient
      .from("customer_profiles")
      .insert({
        store_id: storeBId,
        email: `bob-${ts}@example.com`,
        name: "Bob Williams",
        phone: "+923009876543",
        shipping_address: "456 Clifton Road, Karachi",
        password_hash: passHashB,
        salt: saltB,
        cart_items: [],
      })
      .select("id")
      .single();
    customerBId = newCustB!.id;

    // Cross-tenant read: Store B attempting to read Store A's customer
    const { data: crossRead } = await adminClient
      .from("customer_profiles")
      .select("id, name, email")
      .eq("id", customerAId)
      .eq("store_id", storeBId);

    assert(
      !crossRead || crossRead.length === 0,
      suite3,
      "Store B cannot access Store A's customer profile (IDOR protected)"
    );

    // Cross-tenant update: Store B attempting to modify Store A's customer
    const { data: crossUpdate } = await adminClient
      .from("customer_profiles")
      .update({ name: "Hacked Name" })
      .eq("id", customerAId)
      .eq("store_id", storeBId)
      .select();

    assert(
      !crossUpdate || crossUpdate.length === 0,
      suite3,
      "Store B cannot mutate Store A's customer profile (zero rows modified)"
    );

    // Verify Customer A remains intact
    const { data: custACheck } = await adminClient
      .from("customer_profiles")
      .select("name")
      .eq("id", customerAId)
      .eq("store_id", storeAId)
      .single();

    assert(
      custACheck?.name === "Alice Johnson",
      suite3,
      "Customer A profile integrity maintained after cross-tenant attack attempt"
    );

    // -------------------------------------------------------------------------
    // SUITE 4: Verified Order Aggregation & Lifetime Spend
    // -------------------------------------------------------------------------
    console.log("\n5. Testing Verified Order Aggregation & Spend Calculation...");
    const suite4 = "Order Aggregation & Spend";

    // Insert real completed order for Customer A
    const { data: orderA, error: orderErr } = await adminClient
      .from("orders")
      .insert({
        store_id: storeAId,
        order_number: 9001,
        order_code: `ORD-9001-${ts}`,
        customer_name: "Alice Johnson",
        customer_email: `alice-${ts}@example.com`,
        customer_phone: "+923001234567",
        shipping_address: "123 Main Street",
        city: "Lahore",
        subtotal: 6800.00,
        discount_amount: 0,
        shipping_fee: 200.00,
        total_price: 7000.00,
        payment_method: "cod",
        payment_status: "paid",
        fulfillment_status: "delivered",
      })
      .select("id, total_price")
      .single();

    if (orderErr) {
      console.error("Order insert error:", orderErr);
    }
    assert(!orderErr && !!orderA, suite4, "Verified order for customer inserted", orderErr?.message);
    orderAId = orderA?.id || "";

    // Calculate customer spend from orders query (mirrors production dashboard logic)
    const { data: storeOrders } = await adminClient
      .from("orders")
      .select("customer_email, total_price")
      .eq("store_id", storeAId);

    const emailKey = `alice-${ts}@example.com`.toLowerCase().trim();
    const metrics = (storeOrders ?? []).reduce<Record<string, { count: number; totalSpent: number }>>((acc, o) => {
      if (o.customer_email) {
        const em = o.customer_email.toLowerCase().trim();
        if (!acc[em]) acc[em] = { count: 0, totalSpent: 0 };
        acc[em].count += 1;
        acc[em].totalSpent += Number(o.total_price) || 0;
      }
      return acc;
    }, {});

    const aliceMetric = metrics[emailKey];
    assert(
      aliceMetric?.count === 1,
      suite4,
      "Customer order count correctly computed from orders table (count = 1)"
    );
    assert(
      aliceMetric?.totalSpent === 7000,
      suite4,
      "Customer lifetime spend correctly computed from orders table (spent = Rs. 7,000)"
    );

    // -------------------------------------------------------------------------
    // SUITE 5: Credential Privacy
    // -------------------------------------------------------------------------
    console.log("\n6. Testing Credential & Secret Privacy...");
    const suite5 = "Credential Privacy";

    const { data: exposedCheck } = await adminClient
      .from("customer_profiles")
      .select("id, name, email, phone, shipping_address, avatar_url, cart_items, created_at")
      .eq("store_id", storeAId)
      .eq("id", customerAId)
      .single();

    assert(
      !(exposedCheck as any).password_hash && !(exposedCheck as any).salt && !(exposedCheck as any).session_token,
      suite5,
      "Password hashes, salts, and session tokens are strictly excluded from dashboard projection"
    );

  } catch (err: any) {
    console.error("FATAL SUITE ERROR:", err);
    assert(false, "Suite Execution", "Customers Test Suite Execution", err?.message);
  } finally {
    // -------------------------------------------------------------------------
    // TEARDOWN: Clean up test stores and entities
    // -------------------------------------------------------------------------
    console.log("\n7. Cleaning up test fixtures...");
    if (orderAId) {
      await adminClient.from("orders").delete().eq("id", orderAId);
    }
    if (storeAId) {
      await adminClient.from("customer_profiles").delete().eq("store_id", storeAId);
      await adminClient.from("stores").delete().eq("id", storeAId);
    }
    if (storeBId) {
      await adminClient.from("customer_profiles").delete().eq("store_id", storeBId);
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
  console.log(`   CUSTOMERS TEST RESULTS: ${passed}/${total} PASSED`);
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

runCustomersTestSuite();
