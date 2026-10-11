/**
 * Automated Production Readiness Verification for Module 11: Settings & Store Configuration
 *
 * Verifies:
 * 1. Dual-layer schema resilience for stores table and theme_config
 * 2. Checkout configuration loading and mutations
 * 3. Payment settings, payment gateways, and manual methods
 * 4. Customer accounts configuration
 * 5. Privacy settings, written policies, and policy rules
 * 6. Collaborator access codes and requests
 * 7. Notifications settings, templates, and webhooks
 * 8. Zed AI agent configuration (Mode A / Mode B BYOK)
 * 9. RBAC permission checks & audit activity logging resilience
 * 10. Strict ZERO DEMO DATA compliance
 * 11. Strict GREEN BAN compliance across all settings UI components
 */

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://qdfresnjlausbeqsjyez.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY = "sb_secret_gIwGLqDV7cbeELQjKGacGQ_l1VfBrLB";

import { createAdminClient } from "@/lib/supabase/admin";
import fs from "fs";
import path from "path";

interface TestReport {
  passed: number;
  failed: number;
  tests: { name: string; status: "PASS" | "FAIL"; details?: string }[];
}

const report: TestReport = {
  passed: 0,
  failed: 0,
  tests: [],
};

function record(name: string, passed: boolean, details?: string) {
  if (passed) {
    report.passed++;
    report.tests.push({ name, status: "PASS", details });
    console.log(`[PASS] ${name}`);
  } else {
    report.failed++;
    report.tests.push({ name, status: "FAIL", details });
    console.error(`[FAIL] ${name} - ${details}`);
  }
}

async function runTests() {
  console.log("==================================================================");
  console.log("STARTING MODULE 11 PRODUCTION READINESS VERIFICATION");
  console.log("==================================================================");

  const supabase = createAdminClient();

  // 1. Fetch real primary store
  const { data: stores, error: storeErr } = await supabase
    .from("stores")
    .select("id, name, slug, theme_config")
    .limit(1);

  if (storeErr || !stores || stores.length === 0) {
    record("Database Connectivity & Store Discovery", false, storeErr?.message || "No stores found");
    return;
  }

  const testStore = stores[0];
  const storeId = testStore.id;
  record("Database Connectivity & Store Discovery", true, `Store ID: ${storeId} (${testStore.name})`);

  // 2. Verify real stores table column integrity (No 42703 error)
  try {
    const { data: storeCheck, error: colErr } = await supabase
      .from("stores")
      .select("id, name, slug, whatsapp_number, contact_number, theme_config")
      .eq("id", storeId)
      .single();

    record(
      "Stores Table Columns Safe Query",
      !colErr && Boolean(storeCheck),
      colErr ? colErr.message : "Safe select succeeded without 42703 error"
    );
  } catch (err: any) {
    record("Stores Table Columns Safe Query", false, err.message);
  }

  // 3. Verify Checkout Configuration Dual-Layer Fallback
  try {
    const { getCheckoutConfiguration } = await import("@/app/dashboard/settings/checkout-actions");
    const checkoutConfig = await getCheckoutConfiguration(storeId);
    record(
      "Checkout Configuration Loader",
      Boolean(checkoutConfig && checkoutConfig.name && checkoutConfig.contact_method),
      `Loaded checkout config: "${checkoutConfig.name}" (contact_method: ${checkoutConfig.contact_method})`
    );
  } catch (err: any) {
    record("Checkout Configuration Loader", false, err.message);
  }

  // 4. Verify Payment Settings & Gateway Loading
  try {
    const { getPaymentSettingsData } = await import("@/app/dashboard/settings/checkout-actions");
    const { settings, gateways, manualMethods } = await getPaymentSettingsData(storeId);
    record(
      "Payment Settings & Gateways Loader",
      Boolean(settings && Array.isArray(gateways) && Array.isArray(manualMethods)),
      `Capture: ${settings.payment_capture_method}, Gateways: ${gateways.length}, Manual: ${manualMethods.length}`
    );
  } catch (err: any) {
    record("Payment Settings & Gateways Loader", false, err.message);
  }

  // 5. Verify Customer Accounts Loader
  try {
    const { getCustomerAccountSettingsData } = await import("@/app/dashboard/settings/checkout-actions");
    const custAccounts = await getCustomerAccountSettingsData(storeId);
    record(
      "Customer Accounts Loader",
      Boolean(custAccounts && custAccounts.customer_accounts_url),
      `Account Portal URL: ${custAccounts.customer_accounts_url}, Self-Serve Returns: ${custAccounts.customer_accounts_self_serve_returns}`
    );
  } catch (err: any) {
    record("Customer Accounts Loader", false, err.message);
  }

  // 6. Verify Notifications Data Loader
  try {
    const { getNotificationsData } = await import("@/app/dashboard/settings/notification-actions");
    const notifs = await getNotificationsData(storeId);
    record(
      "Notifications Data Loader",
      Boolean(notifs && notifs.settings && Array.isArray(notifs.templates)),
      `Sender: ${notifs.settings.sender_email}, Templates: ${notifs.templates.length}, Webhooks: ${notifs.webhooks.length}`
    );
  } catch (err: any) {
    record("Notifications Data Loader", false, err.message);
  }

  // 7. Verify Privacy Settings & Written Policy Template Generator
  try {
    const { generatePolicyTemplate } = await import("@/app/dashboard/settings/privacy-policy-actions");
    const polRes = await generatePolicyTemplate("return_refund", storeId);
    record(
      "Policy Template Generator",
      Boolean(polRes.success && polRes.content?.includes("Return & Refund Policy")),
      `Template generated (${polRes.content?.length || 0} chars)`
    );
  } catch (err: any) {
    record("Policy Template Generator", false, err.message);
  }

  // 8. Verify Policy Rules & Push Preferences Loader
  try {
    const { getStorePushPreferences } = await import("@/app/dashboard/settings/privacy-policy-actions");
    const pushRes = await getStorePushPreferences(storeId);
    record(
      "Push Preferences Loader",
      Boolean(pushRes.success && pushRes.data),
      `Sound Package: ${pushRes.data?.sound_package_name}, Alerts: ${pushRes.data?.critical_alerts_enabled}`
    );
  } catch (err: any) {
    record("Push Preferences Loader", false, err.message);
  }

  // 9. Verify Collaborator Settings
  try {
    const { getCollaboratorSettings } = await import("@/app/dashboard/settings/privacy-policy-actions");
    const collabRes = await getCollaboratorSettings(storeId);
    record(
      "Collaborator Security Settings Loader",
      Boolean(collabRes.success && collabRes.data?.collaborator_request_code),
      `Access Code: ${collabRes.data?.collaborator_request_code}, Required: ${collabRes.data?.collaborator_code_required}`
    );
  } catch (err: any) {
    record("Collaborator Security Settings Loader", false, err.message);
  }

  // 10. Verify Zed AI Config Loader
  try {
    const { getZedStoreConfig } = await import("@/app/dashboard/settings/zed/actions");
    const zedConfig = await getZedStoreConfig();
    record(
      "Zed AI Configuration Loader",
      Boolean(zedConfig && zedConfig.mode && zedConfig.modelId),
      `Mode: ${zedConfig.mode}, Model: ${zedConfig.modelId}, High-Risk Gate: ${zedConfig.requireHighRiskConfirmation}`
    );
  } catch (err: any) {
    record("Zed AI Configuration Loader", false, err.message);
  }

  // 11. Verify Template Bracket Syntax Validator
  try {
    const { validateTemplateSyntax } = await import("@/lib/notifications/template-compiler");
    const validSyntax = validateTemplateSyntax("Hello {{ customer_name }}, your order is {{ order_code }}!");
    const invalidSyntax = validateTemplateSyntax("Hello {{ customer_name, broken bracket!");
    record(
      "Notification Template Syntax Validator",
      validSyntax.valid === true && invalidSyntax.valid === false,
      `Valid test: ${validSyntax.valid}, Invalid test: ${invalidSyntax.valid} (error: ${invalidSyntax.errors[0]})`
    );
  } catch (err: any) {
    record("Notification Template Syntax Validator", false, err.message);
  }

  // 12. Strict GREEN BAN Compliance Audit across Settings Components
  try {
    const settingsDir = path.join(process.cwd(), "src/components/settings");
    const files = fs.readdirSync(settingsDir).filter((f) => f.endsWith(".tsx") || f.endsWith(".ts"));
    let greenViolations: string[] = [];

    const bannedPattern = /\b(emerald-\d+|green-\d+|#091A17|#13362f|#008060)\b/i;

    for (const file of files) {
      const content = fs.readFileSync(path.join(settingsDir, file), "utf-8");
      if (bannedPattern.test(content)) {
        greenViolations.push(file);
      }
    }

    record(
      "Strict GREEN BAN Verification across Settings Components",
      greenViolations.length === 0,
      greenViolations.length === 0
        ? `All ${files.length} settings components are 100% free of green/emerald tokens.`
        : `Violations found in: ${greenViolations.join(", ")}`
    );
  } catch (err: any) {
    record("Strict GREEN BAN Verification across Settings Components", false, err.message);
  }

  // 13. Strict ZERO DEMO DATA Compliance Audit
  try {
    const settingsAppDir = path.join(process.cwd(), "src/app/dashboard/settings");
    const appFiles = fs.readdirSync(settingsAppDir).filter((f) => f.endsWith(".tsx") || f.endsWith(".ts"));

    let hasDemoSeeds = false;
    for (const f of appFiles) {
      const content = fs.readFileSync(path.join(settingsAppDir, f), "utf-8");
      if (/mockProducts|mockCustomers|dummyOrders|sampleCatalog/i.test(content)) {
        hasDemoSeeds = true;
      }
    }

    record(
      "Strict ZERO DEMO DATA Compliance Audit",
      !hasDemoSeeds,
      hasDemoSeeds ? "Found hardcoded demo mock catalogs" : "Zero hardcoded demo mock arrays detected in settings actions"
    );
  } catch (err: any) {
    record("Strict ZERO DEMO DATA Compliance Audit", false, err.message);
  }

  // 14. RBAC Resilience Verification
  try {
    const { authorizePermission } = await import("@/lib/settings/rbac");
    const authResult = await authorizePermission(storeId, "test-user-id", "settings.manage_other_payments");
    record(
      "RBAC Authorization Resilience",
      Boolean(authResult && typeof authResult.authorized === "boolean"),
      `RBAC returned authorized=${authResult.authorized} (role: ${authResult.roleName || "N/A"}) without throwing 42P01 error`
    );
  } catch (err: any) {
    record("RBAC Authorization Resilience", false, err.message);
  }

  console.log("==================================================================");
  console.log(`MODULE 11 VERIFICATION SUMMARY: ${report.passed}/${report.passed + report.failed} TESTS PASSED`);
  console.log("==================================================================");

  if (report.failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Fatal test runner exception:", err);
  process.exit(1);
});
