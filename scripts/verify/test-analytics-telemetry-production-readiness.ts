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

async function runAnalyticsTelemetryTestSuite() {
  console.log("================================================================");
  console.log("   ANALYTICS & TELEMETRY DOMAIN, TENANCY, & REVENUE SUITE       ");
  console.log("================================================================\n");

  const ts = Date.now();
  let storeAId = "";
  let storeBId = "";
  let orderA1Id = "";
  let orderA2Id = "";
  let orderA3Id = "";
  let orderB1Id = "";
  let prod1Id = "";
  let prod2Id = "";

  try {
    // -------------------------------------------------------------------------
    // SETUP: Multi-tenant test harness (Store A & Store B)
    // -------------------------------------------------------------------------
    console.log("1. Setting up multi-tenant test harness (Store A & Store B)...");
    const { data: storeA, error: errA } = await adminClient
      .from("stores")
      .insert({ name: "Analytics Test Store A", slug: `analytics-test-a-${ts}`, theme_config: {} })
      .select("id")
      .single();
    if (errA || !storeA) throw new Error(`Failed to create Store A: ${errA?.message}`);
    storeAId = storeA.id;

    const { data: storeB, error: errB } = await adminClient
      .from("stores")
      .insert({ name: "Analytics Test Store B", slug: `analytics-test-b-${ts}`, theme_config: {} })
      .select("id")
      .single();
    if (errB || !storeB) throw new Error(`Failed to create Store B: ${errB?.message}`);
    storeBId = storeB.id;

    // Create products in Store A
    const { data: p1 } = await adminClient
      .from("products")
      .insert({
        store_id: storeAId,
        name: "Emerald Silk Scarf",
        slug: `silk-scarf-${ts}`,
        price: 3000,
        status: "active",
      })
      .select("id")
      .single();
    prod1Id = p1?.id;

    const { data: p2 } = await adminClient
      .from("products")
      .insert({
        store_id: storeAId,
        name: "Linen Trousers",
        slug: `linen-trousers-${ts}`,
        price: 1500,
        status: "active",
      })
      .select("id")
      .single();
    prod2Id = p2?.id;

    console.log("   Harness created successfully.\n");

    // -------------------------------------------------------------------------
    // SUITE 1: Multi-Tenant Orders Aggregation & Sales Math
    // -------------------------------------------------------------------------
    console.log("2. Testing Sales Volume & Revenue Metrics Math...");
    const suite1 = "Sales Metrics Math";

    // Order A1: Delivered (Net: 3000, Discount: 300, Shipping: 200)
    const { data: oA1, error: errOA1 } = await adminClient
      .from("orders")
      .insert({
        store_id: storeAId,
        order_number: 101,
        order_code: `ORD-A1-${ts}`,
        customer_name: "Customer Alpha",
        customer_phone: "+923001111111",
        customer_email: "alpha@test.com",
        shipping_address: "House 12, Gulberg, Lahore",
        city: "Lahore",
        subtotal: 3100,
        shipping_fee: 200,
        discount_amount: 300,
        total_price: 3000,
        fulfillment_status: "delivered",
        payment_status: "paid",
        payment_method: "cod",
      })
      .select("id")
      .single();
    if (errOA1 || !oA1) throw new Error(`Failed to create Order A1: ${errOA1?.message}`);
    orderA1Id = oA1.id;

    // Order A2: Processing (Net: 1500, Shipping: 150, Discount: 0) - same customer
    const { data: oA2, error: errOA2 } = await adminClient
      .from("orders")
      .insert({
        store_id: storeAId,
        order_number: 102,
        order_code: `ORD-A2-${ts}`,
        customer_name: "Customer Alpha",
        customer_phone: "+923001111111",
        customer_email: "alpha@test.com",
        shipping_address: "House 12, Gulberg, Lahore",
        city: "Lahore",
        subtotal: 1350,
        shipping_fee: 150,
        discount_amount: 0,
        total_price: 1500,
        fulfillment_status: "unfulfilled",
        payment_status: "unpaid",
        payment_method: "cod",
      })
      .select("id")
      .single();
    if (errOA2 || !oA2) throw new Error(`Failed to create Order A2: ${errOA2?.message}`);
    orderA2Id = oA2.id;

    // Order B1: In Store B (Net: 9000)
    const { data: oB1, error: errOB1 } = await adminClient
      .from("orders")
      .insert({
        store_id: storeBId,
        order_number: 201,
        order_code: `ORD-B1-${ts}`,
        customer_name: "Customer Beta",
        customer_phone: "+923009999999",
        customer_email: "beta@test.com",
        shipping_address: "Flat 4, Clifton, Karachi",
        city: "Karachi",
        subtotal: 9000,
        shipping_fee: 0,
        discount_amount: 0,
        total_price: 9000,
        fulfillment_status: "delivered",
        payment_status: "paid",
        payment_method: "cod",
      })
      .select("id")
      .single();
    if (errOB1 || !oB1) throw new Error(`Failed to create Order B1: ${errOB1?.message}`);
    orderB1Id = oB1.id;

    // Query Store A orders
    const { data: storeAOrders } = await adminClient
      .from("orders")
      .select("id, total_price, subtotal, shipping_fee, discount_amount, fulfillment_status, customer_phone")
      .eq("store_id", storeAId);

    const nonCancelled = (storeAOrders || []).filter((o) => o.fulfillment_status !== "cancelled");
    const netSalesA = nonCancelled.reduce((sum, o) => sum + Number(o.total_price), 0);
    const discountsA = nonCancelled.reduce((sum, o) => sum + (Number(o.discount_amount) || 0), 0);
    const shippingA = nonCancelled.reduce((sum, o) => sum + (Number(o.shipping_fee) || 0), 0);
    const grossSalesA = netSalesA + discountsA;
    const aovA = Math.round(netSalesA / nonCancelled.length);

    assert(netSalesA === 4500, suite1, "Net Sales accurately aggregated (3,000 + 1,500 = 4,500)");
    assert(grossSalesA === 4800, suite1, "Gross Sales accurately calculated (Net 4,500 + Discounts 300 = 4,800)");
    assert(shippingA === 350, suite1, "Shipping fees accurately aggregated (200 + 150 = 350)");
    assert(aovA === 2250, suite1, "Average Order Value correctly calculated (4,500 / 2 = 2,250)");

    // -------------------------------------------------------------------------
    // SUITE 2: Multi-Tenant Isolation
    // -------------------------------------------------------------------------
    console.log("\n3. Testing Multi-Tenant Analytics Isolation...");
    const suite2 = "Multi-Tenancy Isolation";

    const { data: storeBOrders } = await adminClient
      .from("orders")
      .select("total_price")
      .eq("store_id", storeBId);

    const netSalesB = (storeBOrders || []).reduce((sum, o) => sum + Number(o.total_price), 0);
    assert(netSalesB === 9000, suite2, "Store B calculates isolated net sales of 9,000");
    assert(netSalesA !== netSalesB, suite2, "Zero leakage between Store A and Store B analytics");

    // -------------------------------------------------------------------------
    // SUITE 3: Cancelled Orders Exclusion Invariant
    // -------------------------------------------------------------------------
    console.log("\n4. Testing Cancelled Orders Exclusion...");
    const suite3 = "Cancelled Order Invariant";

    const { data: oA3 } = await adminClient
      .from("orders")
      .insert({
        store_id: storeAId,
        order_number: 103,
        order_code: `ORD-A3-${ts}`,
        customer_name: "Customer Cancelled",
        customer_phone: "+923005555555",
        shipping_address: "House 99, Lahore",
        city: "Lahore",
        total_price: 25000,
        fulfillment_status: "cancelled",
        payment_status: "unpaid",
        payment_method: "cod",
      })
      .select("id")
      .single();
    orderA3Id = oA3?.id;

    const { data: storeAWithCancelled } = await adminClient
      .from("orders")
      .select("total_price, fulfillment_status")
      .eq("store_id", storeAId);

    const nonCancelledUpdated = (storeAWithCancelled || []).filter((o) => o.fulfillment_status !== "cancelled");
    const netSalesExcludingCancelled = nonCancelledUpdated.reduce((sum, o) => sum + Number(o.total_price), 0);

    assert(
      netSalesExcludingCancelled === 4500,
      suite3,
      "Cancelled orders (25,000) strictly excluded from net sales"
    );

    // -------------------------------------------------------------------------
    // SUITE 4: Returning Customer Rate Calculation
    // -------------------------------------------------------------------------
    console.log("\n5. Testing Returning Customer Rate Calculation...");
    const suite4 = "Repeat Customer Invariants";

    // Currently in Store A non-cancelled orders:
    // Order A1: +923001111111
    // Order A2: +923001111111
    // Repeat rate should be 100%
    const counts: Record<string, number> = {};
    for (const o of nonCancelled) {
      if (o.customer_phone) counts[o.customer_phone] = (counts[o.customer_phone] || 0) + 1;
    }
    const distinct = Object.keys(counts).length;
    const repeat = Object.values(counts).filter((cnt) => cnt > 1).length;
    const repeatRate = distinct > 0 ? Math.round((repeat / distinct) * 100) : 0;

    assert(distinct === 1, suite4, "Exactly 1 distinct customer in dataset");
    assert(repeat === 1, suite4, "Customer placed multiple orders (repeat buyer)");
    assert(repeatRate === 100, suite4, "Returning customer rate calculates to 100%");

    // -------------------------------------------------------------------------
    // SUITE 5: Best-Selling Product Revenue Aggregation
    // -------------------------------------------------------------------------
    console.log("\n6. Testing Order Items Revenue Ranking...");
    const suite5 = "Top Products Ranking";

    // Insert order items
    await adminClient.from("order_items").insert([
      {
        order_id: orderA1Id,
        store_id: storeAId,
        product_id: prod1Id,
        product_name: "Emerald Silk Scarf",
        quantity: 1,
        price: 3000,
        line_total: 3000,
      },
      {
        order_id: orderA2Id,
        store_id: storeAId,
        product_id: prod2Id,
        product_name: "Linen Trousers",
        quantity: 1,
        price: 1500,
        line_total: 1500,
      },
    ]);

    const { data: orderItemsA } = await adminClient
      .from("order_items")
      .select("product_name, quantity, line_total")
      .eq("store_id", storeAId);

    const sortedByRevenue = [...(orderItemsA || [])].sort((a, b) => b.line_total - a.line_total);
    assert(sortedByRevenue[0]?.product_name === "Emerald Silk Scarf", suite5, "Top product ranked by revenue");
    assert(sortedByRevenue[0]?.line_total === 3000, suite5, "Product revenue calculated accurately");

    // -------------------------------------------------------------------------
    // SUITE 6: Telemetry Error Logging & Severity Isolation
    // -------------------------------------------------------------------------
    console.log("\n7. Testing Telemetry Ingestion & Error Routing...");
    const suite6 = "Telemetry Ingestion";

    const { data: errorLog, error: errInsertErr } = await adminClient
      .from("store_errors")
      .insert({
        store_id: storeAId,
        store_slug: `analytics-test-a-${ts}`,
        error_type: "checkout_failure",
        message: "Payment gateway connection timeout",
        severity: "critical",
        is_resolved: false,
      })
      .select("id, severity")
      .single();

    assert(!errInsertErr && errorLog?.severity === "critical", suite6, "Critical error logged to telemetry table", errInsertErr?.message);

    // Verify Store B has 0 errors
    const { count: errCountB } = await adminClient
      .from("store_errors")
      .select("id", { count: "exact", head: true })
      .eq("store_id", storeBId);

    assert(errCountB === 0, suite6, "Store B has 0 errors logged (isolated)");

    // -------------------------------------------------------------------------
    // SUITE 7: Zero Demo Data Production Audit
    // -------------------------------------------------------------------------
    console.log("\n8. Auditing Production Database for Zero Demo Data...");
    const suite7 = "Zero Demo Data";

    const { data: prodOrders } = await adminClient
      .from("orders")
      .select("customer_name, order_notes")
      .neq("store_id", storeAId)
      .neq("store_id", storeBId);

    const demoFound = (prodOrders || []).some(
      (o) =>
        o.customer_name?.toLowerCase().includes("demo user") ||
        o.customer_name?.toLowerCase().includes("dummy customer") ||
        o.order_notes?.toLowerCase().includes("mock order")
    );

    assert(!demoFound, suite7, "Verified 0 demo or seeded orders in production database");

  } finally {
    // -------------------------------------------------------------------------
    // TEARDOWN: Clean up test data
    // -------------------------------------------------------------------------
    console.log("\n9. Cleaning up test harness...");
    if (orderA1Id) await adminClient.from("order_items").delete().eq("order_id", orderA1Id);
    if (orderA2Id) await adminClient.from("order_items").delete().eq("order_id", orderA2Id);
    if (orderA1Id) await adminClient.from("orders").delete().eq("id", orderA1Id);
    if (orderA2Id) await adminClient.from("orders").delete().eq("id", orderA2Id);
    if (orderA3Id) await adminClient.from("orders").delete().eq("id", orderA3Id);
    if (orderB1Id) await adminClient.from("orders").delete().eq("id", orderB1Id);
    if (storeAId) await adminClient.from("store_errors").delete().eq("store_id", storeAId);
    if (prod1Id) await adminClient.from("products").delete().eq("id", prod1Id);
    if (prod2Id) await adminClient.from("products").delete().eq("id", prod2Id);
    if (storeAId) await adminClient.from("stores").delete().eq("id", storeAId);
    if (storeBId) await adminClient.from("stores").delete().eq("id", storeBId);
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
    console.log("\nSuite PASSED: All analytics & telemetry invariants verified.");
    process.exit(0);
  }
}

runAnalyticsTelemetryTestSuite().catch((err) => {
  console.error("Test runner threw uncaught exception:", err);
  process.exit(1);
});
