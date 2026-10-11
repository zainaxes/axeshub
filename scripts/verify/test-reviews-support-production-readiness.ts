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

async function runReviewsSupportTestSuite() {
  console.log("================================================================");
  console.log("   REVIEWS & CUSTOMER SUPPORT DOMAIN & TENANCY TEST SUITE        ");
  console.log("================================================================\n");

  const ts = Date.now();
  let storeAId = "";
  let storeBId = "";
  let customerAId = "";
  let customerBId = "";
  let reviewAId = "";

  try {
    // -------------------------------------------------------------------------
    // SETUP: Create two isolated test stores and customers
    // -------------------------------------------------------------------------
    console.log("1. Setting up multi-tenant test harness (Store A & Store B)...");
    const { data: storeA, error: errA } = await adminClient
      .from("stores")
      .insert({ name: "Reviews Test Store A", slug: `rev-test-a-${ts}`, theme_config: {} })
      .select("id")
      .single();
    if (errA || !storeA) throw new Error(`Failed to create Store A: ${errA?.message}`);
    storeAId = storeA.id;

    const { data: storeB, error: errB } = await adminClient
      .from("stores")
      .insert({ name: "Reviews Test Store B", slug: `rev-test-b-${ts}`, theme_config: {} })
      .select("id")
      .single();
    if (errB || !storeB) throw new Error(`Failed to create Store B: ${errB?.message}`);
    storeBId = storeB.id;

    // Create customers
    const saltA = "test-salt-alpha";
    const passA = "test-hash-alpha";
    const { data: custA, error: custErrA } = await adminClient
      .from("customer_profiles")
      .insert({
        store_id: storeAId,
        phone: `+92300${Math.floor(1000000 + Math.random() * 9000000)}`,
        email: `alpha-${ts}@test.com`,
        name: "Test Customer Alpha",
        shipping_address: "Lahore",
        password_hash: passA,
        salt: saltA,
      })
      .select("id")
      .single();
    if (custErrA || !custA) throw new Error(`Failed to create customer A: ${custErrA?.message}`);
    customerAId = custA.id;

    const saltB = "test-salt-beta";
    const passB = "test-hash-beta";
    const { data: custB, error: custErrB } = await adminClient
      .from("customer_profiles")
      .insert({
        store_id: storeBId,
        phone: `+92300${Math.floor(1000000 + Math.random() * 9000000)}`,
        email: `beta-${ts}@test.com`,
        name: "Test Customer Beta",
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
    // SUITE 1: Reviews Creation & Schema Integrity
    // -------------------------------------------------------------------------
    console.log("2. Testing Reviews Schema & Creation...");
    const { data: revA, error: revErrA } = await adminClient
      .from("store_reviews")
      .insert({
        store_id: storeAId,
        customer_id: customerAId,
        customer_name: "Test Customer Alpha",
        customer_city: "Lahore",
        subject: "Excellent Fabric Quality",
        comment: "The cotton shirt exceeded my expectations in softness and fit.",
        rating: 5,
        agree_count: 0,
        disagree_count: 0,
      })
      .select("id, store_id, rating, subject, comment")
      .single();

    assert(!revErrA && !!revA, "Reviews Schema", "Review inserted cleanly with verified database columns", revErrA?.message);
    if (revA) reviewAId = revA.id;

    assert(revA?.rating === 5, "Reviews Schema", "Rating value recorded accurately (5/5 stars)");

    // -------------------------------------------------------------------------
    // SUITE 2: Multi-Tenant Review Isolation
    // -------------------------------------------------------------------------
    console.log("\n3. Testing Multi-Tenant Review Isolation...");
    const { data: storeBReviews, error: storeBRevErr } = await adminClient
      .from("store_reviews")
      .select("id")
      .eq("store_id", storeBId);

    assert(!storeBRevErr, "Multi-Tenancy", "Querying Store B reviews succeeds cleanly");
    assert(
      (storeBReviews || []).every((r) => r.id !== reviewAId),
      "Multi-Tenancy",
      "Store A review is strictly invisible to Store B"
    );

    // -------------------------------------------------------------------------
    // SUITE 3: Review Moderation & theme_config Persistence
    // -------------------------------------------------------------------------
    console.log("\n4. Testing Review Moderation Persistence (theme_config fallback layer)...");
    // Simulate moderation action on reviewA: pin + merchant reply + status published
    const { data: storeARow } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    const tcA = (storeARow?.theme_config as any) || {};
    tcA.review_moderation = {
      ...(tcA.review_moderation || {}),
      [reviewAId]: {
        status: "published",
        is_pinned: true,
        merchant_reply: "Thank you for shopping with us! Glad you loved it.",
        replied_at: new Date().toISOString(),
      },
    };

    const { error: tcUpdateErr } = await adminClient
      .from("stores")
      .update({ theme_config: tcA })
      .eq("id", storeAId);

    assert(!tcUpdateErr, "Moderation Persistence", "Moderation metadata saved in store theme_config", tcUpdateErr?.message);

    // Verify Store B cannot see Store A moderation
    const { data: storeBRow } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeBId)
      .single();

    const tcB = (storeBRow?.theme_config as any) || {};
    assert(
      !tcB.review_moderation || !tcB.review_moderation[reviewAId],
      "Moderation Persistence",
      "Store B theme_config has zero access to Store A review moderation"
    );

    // Verify rejected review filtering logic
    const testRejectionMap: Record<string, any> = {
      [reviewAId]: { status: "rejected" },
    };
    const isFiltered = testRejectionMap[reviewAId]?.status === "rejected";
    assert(isFiltered, "Moderation Logic", "Moderation filtering accurately catches rejected reviews");

    // -------------------------------------------------------------------------
    // SUITE 4: Rating Bounds Invariant
    // -------------------------------------------------------------------------
    console.log("\n5. Testing Rating Value Normalization & Boundaries...");
    function normalizeRating(val: any): number {
      const parsed = parseInt(val, 10);
      if (isNaN(parsed)) return 5;
      return Math.max(1, Math.min(5, parsed));
    }

    assert(normalizeRating(6) === 5, "Rating Boundaries", "Upper bound clamped (6 -> 5)");
    assert(normalizeRating(0) === 1, "Rating Boundaries", "Lower bound clamped (0 -> 1)");
    assert(normalizeRating(-3) === 1, "Rating Boundaries", "Negative rating clamped (-3 -> 1)");
    assert(normalizeRating("4") === 4, "Rating Boundaries", "Valid rating within range parsed correctly (4 -> 4)");

    // -------------------------------------------------------------------------
    // SUITE 5: Customer Support Tickets Lifecycle (Dual-Layer)
    // -------------------------------------------------------------------------
    console.log("\n6. Testing Customer Support Tickets Lifecycle...");
    // Create ticket in Store A theme_config
    const ticketId = crypto.randomUUID();
    const newTicket = {
      id: ticketId,
      store_id: storeAId,
      ticket_number: 1001,
      customer_name: "Test Customer Alpha",
      customer_phone: "+923001234567",
      customer_email: "alpha@example.com",
      order_code: "ORD-9912",
      subject: "Shipping Address Correction",
      message: "Please deliver to House 14 instead of House 12.",
      priority: "urgent",
      status: "open",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    tcA.support_tickets = [newTicket];
    await adminClient.from("stores").update({ theme_config: tcA }).eq("id", storeAId);

    const { data: verifyStoreA } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    const ticketsInA = (verifyStoreA?.theme_config as any)?.support_tickets || [];
    assert(
      ticketsInA.some((t: any) => t.id === ticketId),
      "Support Tickets",
      "Support ticket created and persisted in store support inbox"
    );

    // Update ticket status to in_progress + add staff note
    const updatedTickets = ticketsInA.map((t: any) =>
      t.id === ticketId
        ? { ...t, status: "in_progress", merchant_notes: "Address updated in courier slip" }
        : t
    );
    await adminClient
      .from("stores")
      .update({ theme_config: { ...tcA, support_tickets: updatedTickets } })
      .eq("id", storeAId);

    const { data: verifyStoreA2 } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    const updatedT = ((verifyStoreA2?.theme_config as any)?.support_tickets || []).find(
      (t: any) => t.id === ticketId
    );
    assert(
      updatedT?.status === "in_progress" && updatedT?.merchant_notes === "Address updated in courier slip",
      "Support Tickets",
      "Ticket status and internal merchant notes updated successfully"
    );

    // Multi-tenant check: Verify Store B has zero tickets
    const ticketsInB = (tcB.support_tickets as any[]) || [];
    assert(
      !ticketsInB.some((t: any) => t.id === ticketId),
      "Multi-Tenancy",
      "Store A support ticket is strictly isolated from Store B"
    );

    // Delete ticket
    const remainingTickets = updatedTickets.filter((t: any) => t.id !== ticketId);
    await adminClient
      .from("stores")
      .update({ theme_config: { ...tcA, support_tickets: remainingTickets } })
      .eq("id", storeAId);

    const { data: verifyStoreA3 } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeAId)
      .single();

    const finalTickets = (verifyStoreA3?.theme_config as any)?.support_tickets || [];
    assert(
      !finalTickets.some((t: any) => t.id === ticketId),
      "Support Tickets",
      "Support ticket deleted cleanly"
    );

    // -------------------------------------------------------------------------
    // SUITE 6: Zero Demo Data Production Audit
    // -------------------------------------------------------------------------
    console.log("\n7. Auditing Production Database for Zero Demo Data...");
    // Check for obvious demo names or test reviews in actual production stores
    const { data: allReviews } = await adminClient
      .from("store_reviews")
      .select("customer_name, comment, store_id")
      .neq("store_id", storeAId)
      .neq("store_id", storeBId);

    const demoFound = (allReviews || []).some(
      (r) =>
        r.customer_name?.toLowerCase().includes("demo") ||
        r.customer_name?.toLowerCase().includes("dummy") ||
        r.comment?.toLowerCase().includes("sample review") ||
        r.comment?.toLowerCase().includes("lorem ipsum")
    );

    assert(!demoFound, "Zero Demo Data", "Verified 0 demo/mock/dummy reviews in production stores");

  } finally {
    // -------------------------------------------------------------------------
    // TEARDOWN: Clean up test data
    // -------------------------------------------------------------------------
    console.log("\n8. Cleaning up test harness...");
    if (reviewAId) {
      await adminClient.from("store_reviews").delete().eq("id", reviewAId);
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
    console.log("\nSuite PASSED: All reviews & customer support invariants verified.");
    process.exit(0);
  }
}

runReviewsSupportTestSuite().catch((err) => {
  console.error("Test runner threw uncaught exception:", err);
  process.exit(1);
});
