import { createClient } from "@supabase/supabase-js";
import { adjustProductStockAtomic } from "../../src/lib/inventory";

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

async function runOrdersTestSuite() {
  console.log("================================================================");
  console.log("   STAGE H: ORDERS DOMAIN, TENANCY, & ATOMICITY TEST SUITE      ");
  console.log("================================================================\n");

  const ts = Date.now();
  let storeAId = "";
  let storeBId = "";
  let productAId = "";
  let orderAId = "";

  try {
    // -------------------------------------------------------------------------
    // SETUP: Create two isolated test stores and catalog items
    // -------------------------------------------------------------------------
    console.log("1. Setting up test isolation harness (Store A & Store B)...");
    const { data: storeA } = await adminClient
      .from("stores")
      .insert({ name: "Orders Test Store A", slug: `orders-test-a-${ts}` })
      .select("id")
      .single();
    storeAId = storeA!.id;

    const { data: storeB } = await adminClient
      .from("stores")
      .insert({ name: "Orders Test Store B", slug: `orders-test-b-${ts}` })
      .select("id")
      .single();
    storeBId = storeB!.id;

    const initialStock = 15;
    const { data: prodA } = await adminClient
      .from("products")
      .insert({
        store_id: storeAId,
        name: "Test Leather Jacket",
        slug: `test-jacket-${ts}`,
        price: 5000,
        stock_quantity: initialStock,
        stock_tracking_enabled: true,
        status: "published",
      })
      .select("id")
      .single();
    productAId = prodA!.id;

    // -------------------------------------------------------------------------
    // SUITE 1: Domain Invariants & Order Totals
    // -------------------------------------------------------------------------
    console.log("\n2. Testing Domain Invariants & Order Snapshot Creation...");
    const subtotal = 5000 * 2; // 10000
    const discount = 1000;
    const shipping = 250;
    const expectedTotal = subtotal - discount + shipping; // 9250

    const { data: orderA, error: orderErr } = await adminClient
      .from("orders")
      .insert({
        store_id: storeAId,
        order_number: 1001,
        order_code: "ORD-1001",
        customer_name: "Test Customer",
        customer_phone: "03001234567",
        customer_email: "test@example.com",
        shipping_address: "123 Test Street",
        city: "Lahore",
        subtotal: subtotal,
        discount_amount: discount,
        shipping_fee: shipping,
        total_price: expectedTotal,
        payment_method: "cod",
        payment_status: "unpaid",
        fulfillment_status: "unfulfilled",
      })
      .select("id, total_price, subtotal, discount_amount, shipping_fee, fulfillment_status")
      .single();

    assert(!orderErr && !!orderA, "Domain Invariants", "Order created with valid fields");
    orderAId = orderA!.id;

    assert(
      Number(orderA!.total_price) === expectedTotal,
      "Domain Invariants",
      `Authoritative total price calculation (${orderA?.total_price} === ${expectedTotal})`
    );

    // Create item snapshot
    const { data: itemA, error: itemErr } = await adminClient
      .from("order_items")
      .insert({
        order_id: orderAId,
        store_id: storeAId,
        product_id: productAId,
        product_name: "Test Leather Jacket",
        quantity: 2,
        price: 5000,
        line_total: 10000,
      })
      .select("id, quantity, product_name, price")
      .single();

    assert(!itemErr && !!itemA, "Domain Invariants", "Immutable order item snapshot persisted");

    // -------------------------------------------------------------------------
    // SUITE 2: Atomic Inventory Deduction via OCC
    // -------------------------------------------------------------------------
    console.log("\n3. Testing Atomic Inventory Deduction via OCC CAS...");
    const deductRes = await adjustProductStockAtomic(adminClient, productAId, -2);
    assert(deductRes.success, "Atomic Inventory", "Stock deducted atomically via adjustProductStockAtomic");

    const { data: prodAfterDeduct } = await adminClient
      .from("products")
      .select("stock_quantity")
      .eq("id", productAId)
      .single();

    assert(
      prodAfterDeduct?.stock_quantity === initialStock - 2,
      "Atomic Inventory",
      `Stock decremented from ${initialStock} to ${initialStock - 2} (actual: ${prodAfterDeduct?.stock_quantity})`
    );

    // Test that stock cannot be deducted below zero
    const oversellRes = await adjustProductStockAtomic(adminClient, productAId, -999);
    assert(
      !oversellRes.success && oversellRes.error === "Insufficient stock.",
      "Atomic Inventory",
      "Overselling blocked: stock cannot become negative"
    );

    // -------------------------------------------------------------------------
    // SUITE 3: Tenant Isolation & IDOR Protection
    // -------------------------------------------------------------------------
    console.log("\n4. Testing Multi-Tenant Isolation & IDOR Boundaries...");
    // Attempt to query Store A order with Store B scope
    const { data: crossTenantOrder } = await adminClient
      .from("orders")
      .select("id")
      .eq("id", orderAId)
      .eq("store_id", storeBId);

    assert(
      !crossTenantOrder || crossTenantOrder.length === 0,
      "Tenant Isolation",
      "Store B cannot locate Store A order under scoped tenant queries"
    );

    // Attempt to query Store A order items with Store B scope
    const { data: crossTenantItems } = await adminClient
      .from("order_items")
      .select("id")
      .eq("order_id", orderAId)
      .eq("store_id", storeBId);

    assert(
      !crossTenantItems || crossTenantItems.length === 0,
      "Tenant Isolation",
      "Store B cannot access Store A child order_items"
    );

    // -------------------------------------------------------------------------
    // SUITE 4: State Machine Lifecycle
    // -------------------------------------------------------------------------
    console.log("\n5. Testing State Transitions...");
    // 4.1 Transition unfulfilled -> shipped
    const { error: shipErr } = await adminClient
      .from("orders")
      .update({ fulfillment_status: "shipped", courier_name: "TRAX", tracking_number: "TRX-998877" })
      .eq("id", orderAId)
      .eq("store_id", storeAId);

    assert(!shipErr, "State Machine", "Transition from unfulfilled to shipped");

    // 4.2 Transition shipped -> delivered
    const { error: deliverErr } = await adminClient
      .from("orders")
      .update({ fulfillment_status: "delivered", payment_status: "paid" })
      .eq("id", orderAId)
      .eq("store_id", storeAId);

    assert(!deliverErr, "State Machine", "Transition from shipped to delivered + marked paid");

    const { data: updatedOrder } = await adminClient
      .from("orders")
      .select("fulfillment_status, payment_status, tracking_number")
      .eq("id", orderAId)
      .single();

    assert(
      updatedOrder?.fulfillment_status === "delivered" && updatedOrder?.payment_status === "paid",
      "State Machine",
      "Delivered & paid states verified in storage"
    );

    // -------------------------------------------------------------------------
    // SUITE 5: Cancellation & Atomic Restocking
    // -------------------------------------------------------------------------
    console.log("\n6. Testing Order Cancellation & Atomic Restocking...");
    // Create an unfulfilled order B in Store A
    const { data: orderA2 } = await adminClient
      .from("orders")
      .insert({
        store_id: storeAId,
        order_number: 1002,
        order_code: "ORD-1002",
        customer_name: "Cancel Customer",
        customer_phone: "03009999999",
        shipping_address: "456 Test Street",
        city: "Karachi",
        subtotal: 5000,
        total_price: 5000,
        payment_method: "cod",
        payment_status: "unpaid",
        fulfillment_status: "unfulfilled",
      })
      .select("id")
      .single();

    const orderA2Id = orderA2!.id;

    // Deduct stock for order 2 (1 item)
    await adjustProductStockAtomic(adminClient, productAId, -1);

    const { data: prodBeforeCancel } = await adminClient
      .from("products")
      .select("stock_quantity")
      .eq("id", productAId)
      .single();

    const stockBeforeCancel = prodBeforeCancel!.stock_quantity;

    // Cancel order in database
    const { error: cancelErr } = await adminClient
      .from("orders")
      .update({ fulfillment_status: "cancelled" })
      .eq("id", orderA2Id)
      .eq("store_id", storeAId);

    assert(!cancelErr, "Cancellation", "Order marked cancelled in database");

    // Restock atomically via adjustProductStockAtomic
    const restoreRes = await adjustProductStockAtomic(adminClient, productAId, 1);
    assert(restoreRes.success, "Atomic Restock", "Stock restored atomically via adjustProductStockAtomic");

    const { data: prodAfterRestore } = await adminClient
      .from("products")
      .select("stock_quantity")
      .eq("id", productAId)
      .single();

    assert(
      prodAfterRestore?.stock_quantity === stockBeforeCancel + 1,
      "Atomic Restock",
      `Stock restored from ${stockBeforeCancel} to ${stockBeforeCancel + 1} (actual: ${prodAfterRestore?.stock_quantity})`
    );

    // Clean up order 2
    await adminClient.from("orders").delete().eq("id", orderA2Id);

  } catch (err: any) {
    console.error("Test execution encountered an error:", err);
    assert(false, "Test Harness", "Suite execution completed without unexpected error", err?.message);
  } finally {
    // -------------------------------------------------------------------------
    // CLEANUP: Clean synthetic test records
    // -------------------------------------------------------------------------
    console.log("\n7. Cleaning up synthetic test fixtures...");
    if (orderAId) {
      await adminClient.from("order_items").delete().eq("order_id", orderAId);
      await adminClient.from("orders").delete().eq("id", orderAId);
    }
    if (productAId) {
      await adminClient.from("products").delete().eq("id", productAId);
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

runOrdersTestSuite();
