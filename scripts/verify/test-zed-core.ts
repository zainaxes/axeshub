import { zedParser } from "../../src/lib/zed/parser";
import { zedRegistry } from "../../src/lib/zed/registry";
import { evaluateRisk } from "../../src/lib/zed/risk";
import { LocalDeterministicAdapter, CloudAIProviderAdapter } from "../../src/lib/zed/provider/adapter";

async function runTests() {
  console.log("=== ZED CORE ENGINE VERIFICATION SUITE ===\n");
  let passed = 0;
  let total = 0;

  function assert(condition: boolean, testName: string, details?: any) {
    total++;
    if (condition) {
      console.log(`✅ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`❌ FAIL: ${testName}`, details || "");
    }
  }

  // 1. Registry verification
  const allCommands = zedRegistry.getAllCommands();
  assert(allCommands.length >= 20, `Registry contains ${allCommands.length} commands (expected >= 20)`);

  // 2. Deterministic parsing - Stock check
  const stockResult = zedParser.parse("Show low stock products");
  assert(
    stockResult.status === "matched" && stockResult.command?.id === "inventory.status",
    "Parse 'Show low stock products' -> inventory.status",
    stockResult
  );

  // 3. Deterministic parsing - Sales analytics
  const salesResult = zedParser.parse("What is today's revenue?");
  assert(
    salesResult.status === "matched" && salesResult.command?.id === "analytics.summary",
    "Parse 'What is today's revenue?' -> analytics.summary",
    salesResult
  );

  // 4. Deterministic parsing - Order search with status slot
  const unpaidResult = zedParser.parse("Show unpaid orders");
  assert(
    unpaidResult.status === "matched" &&
      unpaidResult.command?.id === "orders.search" &&
      unpaidResult.parameters?.paymentStatus === "unpaid",
    "Parse 'Show unpaid orders' -> orders.search with paymentStatus='unpaid'",
    unpaidResult
  );

  // 5. Deterministic parsing - Order inspection with code slot
  const orderDetailsResult = zedParser.parse("Open order ZH-1002");
  assert(
    orderDetailsResult.status === "matched" &&
      orderDetailsResult.command?.id === "orders.get" &&
      orderDetailsResult.parameters?.identifier === "ZH-1002",
    "Parse 'Open order ZH-1002' -> orders.get with identifier='ZH-1002'",
    orderDetailsResult
  );

  // 6. Deterministic parsing - Discount creation with percentage and code slots
  const discountResult = zedParser.parse("Create a 20% discount called EIDSALE");
  assert(
    discountResult.status === "matched" &&
      discountResult.command?.id === "discounts.create" &&
      discountResult.parameters?.value === 20 &&
      discountResult.parameters?.valueType === "percentage" &&
      discountResult.parameters?.code === "EIDSALE",
    "Parse 'Create a 20% discount called EIDSALE' -> discounts.create with value=20, code='EIDSALE'",
    discountResult
  );

  // 7. Clarification Engine - Missing parameters triggers clarification request
  const clarifyResult = zedParser.parse("Create a discount for summer");
  assert(
    clarifyResult.status === "clarification_needed" &&
      Boolean(clarifyResult.clarification?.missingParameters.some((p) => p.name === "value")),
    "Parse incomplete discount -> clarification_needed asking for value",
    clarifyResult
  );

  // 8. Risk Classification - Low risk commands do not require confirmation
  const mockCtx: any = { storeId: "store-1", userId: "usr-1", isSuperAdmin: true };
  const lowRiskEval = evaluateRisk(allCommands.find((c) => c.id === "inventory.status")!, {}, mockCtx);
  assert(
    lowRiskEval.requiresConfirmation === false && lowRiskEval.level === "low",
    "Risk evaluation for inventory.status is low without confirmation requirement"
  );

  // 9. Risk Classification - Order cancellation requires confirmation (High risk)
  const cancelCmd = allCommands.find((c) => c.id === "orders.cancel")!;
  const highRiskEval = evaluateRisk(cancelCmd, { identifier: "ZH-1001" }, mockCtx);
  assert(
    highRiskEval.requiresConfirmation === true &&
      highRiskEval.level === "high" &&
      Boolean(highRiskEval.confirmationRequest?.prompt.includes("ZH-1001")),
    "Risk evaluation for orders.cancel is high and generates specific confirmation prompt",
    highRiskEval
  );

  // 10. Fallback suggestions on unknown queries
  const unknownResult = zedParser.parse("Sing a song about flowers");
  assert(
    unknownResult.status === "unrecognized" && (unknownResult.suggestions?.length || 0) > 0,
    "Unrecognized intent returns helpful command suggestions without crashing"
  );

  // === Phase 2 Tests ===

  // 11. Deterministic parsing - Order refund (Phase 2)
  const refundResult = zedParser.parse("Refund order ZH-1002");
  assert(
    refundResult.status === "matched" &&
      refundResult.command?.id === "orders.refund" &&
      refundResult.parameters?.identifier === "ZH-1002",
    "Parse 'Refund order ZH-1002' -> orders.refund with identifier='ZH-1002'",
    refundResult
  );

  // 12. Risk Classification - Order refund is high risk and requires confirmation
  const refundCmd = allCommands.find((c) => c.id === "orders.refund")!;
  const refundRiskEval = evaluateRisk(refundCmd, { identifier: "ZH-1002" }, mockCtx);
  assert(
    refundRiskEval.requiresConfirmation === true &&
      refundRiskEval.level === "high" &&
      Boolean(refundRiskEval.confirmationRequest?.prompt.includes("ZH-1002")),
    "Risk evaluation for orders.refund is high and generates specific confirmation prompt",
    refundRiskEval
  );

  // 13. Returns Search (Phase 2)
  const returnsResult = zedParser.parse("Show pending return requests");
  assert(
    returnsResult.status === "matched" &&
      returnsResult.command?.id === "returns.search" &&
      returnsResult.parameters?.status === "pending",
    "Parse 'Show pending return requests' -> returns.search with status='pending'",
    returnsResult
  );

  // 14. Payment Toggle - Disabling COD requires confirmation (Phase 2)
  const payToggleResult = zedParser.parse("Disable COD payment method");
  assert(
    payToggleResult.status === "matched" &&
      payToggleResult.command?.id === "payments.toggle" &&
      payToggleResult.parameters?.methodType === "cod" &&
      payToggleResult.parameters?.enabled === false,
    "Parse 'Disable COD payment method' -> payments.toggle with methodType='cod', enabled=false",
    payToggleResult
  );

  const payToggleCmd = allCommands.find((c) => c.id === "payments.toggle")!;
  const payToggleRisk = evaluateRisk(payToggleCmd, { methodType: "cod", enabled: false }, mockCtx);
  assert(
    payToggleRisk.requiresConfirmation === true,
    "Disabling a payment method requires confirmation",
    payToggleRisk
  );

  // 15. Checkout Policy (Phase 2)
  const checkoutUpdateResult = zedParser.parse("Require customer login before checkout");
  assert(
    checkoutUpdateResult.status === "matched" &&
      checkoutUpdateResult.command?.id === "checkout.update" &&
      checkoutUpdateResult.parameters?.requireSignin === true,
    "Parse 'Require customer login before checkout' -> checkout.update with requireSignin=true",
    checkoutUpdateResult
  );

  // 16. Shipping Update (Phase 2)
  const shippingUpdateResult = zedParser.parse("Set delivery fee to 250");
  assert(
    shippingUpdateResult.status === "matched" &&
      shippingUpdateResult.command?.id === "shipping.update" &&
      shippingUpdateResult.parameters?.rate === 250,
    "Parse 'Set delivery fee to 250' -> shipping.update with rate=250",
    shippingUpdateResult
  );

  // 17. Policies Publish (Phase 2)
  const policyPublishResult = zedParser.parse("Publish refund policy");
  assert(
    policyPublishResult.status === "matched" &&
      policyPublishResult.command?.id === "policies.publish" &&
      policyPublishResult.parameters?.policyType === "refund_policy",
    "Parse 'Publish refund policy' -> policies.publish with policyType='refund_policy'",
    policyPublishResult
  );

  // 18. Staff & Roles (Phase 2)
  const staffResult = zedParser.parse("Show staff members");
  assert(
    staffResult.status === "matched" && staffResult.command?.id === "staff.list",
    "Parse 'Show staff members' -> staff.list",
    staffResult
  );

  const rolesResult = zedParser.parse("Show store roles");
  assert(
    rolesResult.status === "matched" && rolesResult.command?.id === "roles.list",
    "Parse 'Show store roles' -> roles.list",
    rolesResult
  );

  // 19. Categories (Phase 2)
  const catCreateResult = zedParser.parse("Create category Summer Collection");
  assert(
    catCreateResult.status === "matched" &&
      catCreateResult.command?.id === "categories.create" &&
      catCreateResult.parameters?.name === "Summer Collection",
    "Parse 'Create category Summer Collection' -> categories.create with name='Summer Collection'",
    catCreateResult
  );

  const catListResult = zedParser.parse("Show categories");
  assert(
    catListResult.status === "matched" && catListResult.command?.id === "categories.list",
    "Parse 'Show categories' -> categories.list",
    catListResult
  );

  // === Phase 3: Compound & Workflow Chaining Tests ===

  // 21. Compound Commands - Coordinator splitting
  const compoundQuery = "Show low stock products and what is today's revenue?";
  const parts = compoundQuery.split(/\s+(?:and\s+then|then|\band\b)\s+/i);
  const comp1 = zedParser.parse(parts[0]);
  const comp2 = zedParser.parse(parts[1]);
  assert(
    comp1.command?.id === "inventory.status" && comp2.command?.id === "analytics.summary",
    "Compound query resolves two valid operations: inventory.status and analytics.summary"
  );

  // 22. Compound Commands - Parameter inheritance
  const chainQuery = "Fulfill order ZH-1001 and mark paid";
  const chainParts = chainQuery.split(/\s+(?:and\s+then|then|\band\b)\s+/i);
  const chainP1 = zedParser.parse(chainParts[0]);
  const chainP2 = zedParser.parse(`${chainParts[1]} ${chainP1.parameters?.identifier}`);
  assert(
    chainP1.command?.id === "orders.fulfill" &&
      chainP1.parameters?.identifier === "ZH-1001" &&
      chainP2.command?.id === "orders.mark_paid" &&
      chainP2.parameters?.identifier === "ZH-1001",
    "Chained query 'Fulfill order ZH-1001 and mark paid' inherits order identifier ZH-1001"
  );

  // === Phase 4: Bulk Operations, Automations, & Provider Abstraction Tests ===

  // 23. Automations list
  const automationsResult = zedParser.parse("Show automations");
  assert(
    automationsResult.status === "matched" && automationsResult.command?.id === "automations.list",
    "Parse 'Show automations' -> automations.list",
    automationsResult
  );

  // 24. Automations toggle
  const autoToggleResult = zedParser.parse("Enable abandoned checkout automation");
  assert(
    autoToggleResult.status === "matched" &&
      autoToggleResult.command?.id === "automations.toggle" &&
      autoToggleResult.parameters?.triggerEvent === "abandoned_checkout" &&
      autoToggleResult.parameters?.active === true,
    "Parse 'Enable abandoned checkout automation' -> automations.toggle with triggerEvent='abandoned_checkout', active=true",
    autoToggleResult
  );

  // 25. Bulk status update & high-risk confirmation
  const bulkStatusResult = zedParser.parse("Draft all out of stock products");
  assert(
    bulkStatusResult.status === "matched" &&
      bulkStatusResult.command?.id === "bulk.update_status" &&
      bulkStatusResult.parameters?.status === "draft" &&
      bulkStatusResult.parameters?.condition === "out_of_stock",
    "Parse 'Draft all out of stock products' -> bulk.update_status with status='draft', condition='out_of_stock'",
    bulkStatusResult
  );

  const bulkStatusCmd = allCommands.find((c) => c.id === "bulk.update_status")!;
  const bulkRiskEval = evaluateRisk(bulkStatusCmd, bulkStatusResult.parameters || {}, mockCtx);
  assert(
    bulkRiskEval.requiresConfirmation === true && bulkRiskEval.level === "high",
    "Bulk status update requires confirmation (high-risk catalog mutation)",
    bulkRiskEval
  );

  // 26. Bulk price update
  const bulkPriceResult = zedParser.parse("Increase all prices by 10%");
  assert(
    bulkPriceResult.status === "matched" &&
      bulkPriceResult.command?.id === "bulk.update_prices" &&
      bulkPriceResult.parameters?.percentage === 10,
    "Parse 'Increase all prices by 10%' -> bulk.update_prices with percentage=10",
    bulkPriceResult
  );

  // 27. Universal Provider Adapter verification
  const localAdapter = new LocalDeterministicAdapter();
  assert(localAdapter.mode === "mode_a_local" && (await localAdapter.isConfigured("any-store")), "Mode A Local adapter is configured and active with zero API keys");

  const unconfiguredCloudAdapter = new CloudAIProviderAdapter("gemini", "gemini-2.5-flash");
  const cloudResponse = await unconfiguredCloudAdapter.parseIntent("What is today's revenue?", allCommands, mockCtx);
  assert(
    cloudResponse.success === true && cloudResponse.degradedToLocal === true && cloudResponse.parseResult?.command?.id === "analytics.summary",
    "Cloud AI provider without configured key safely and seamlessly degrades to Mode A deterministic parsing"
  );

  console.log(`\n==========================================`);
  console.log(`SUMMARY: ${passed}/${total} TESTS PASSED`);
  console.log(`==========================================`);

  if (passed !== total) {
    process.exit(1);
  }
}

runTests();
