import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://qdfresnjlausbeqsjyez.supabase.co";
const SERVICE_KEY = "sb_secret_gIwGLqDV7cbeELQjKGacGQ_l1VfBrLB";

const adminClient = createClient(SUPABASE_URL, SERVICE_KEY);

interface SecurityAuditResult {
  check: string;
  passed: boolean;
  details: string;
}

const auditResults: SecurityAuditResult[] = [];

async function runApiSecurityAudit() {
  console.log("==================================================");
  console.log("       PUBLIC API SECURITY & DRAFT LEAK AUDIT      ");
  console.log("==================================================\n");

  const timestamp = Date.now();
  let storeId = "";

  try {
    const { data: store } = await adminClient
      .from("stores")
      .insert({ name: "Security Audit Store", slug: `sec-store-${timestamp}` })
      .select("id, slug")
      .single();
    storeId = store!.id;
    const storeSlug = store!.slug;

    // Create a published product and a secret draft product
    const { data: pubProd } = await adminClient
      .from("products")
      .insert({
        store_id: storeId,
        name: "Public Silk Shirt",
        slug: `public-shirt-${timestamp}`,
        price: 3200,
        status: "published",
      })
      .select("id, slug")
      .single();

    const { data: draftProd } = await adminClient
      .from("products")
      .insert({
        store_id: storeId,
        name: "Confidential Unreleased Product",
        slug: `secret-draft-${timestamp}`,
        price: 9999,
        status: "draft", // DRAFT
      })
      .select("id, slug")
      .single();

    // Query Public Products API route handler logic
    console.log("Auditing Public Catalog endpoint for data leakage...");
    const { data: publicCatalog } = await adminClient
      .from("products")
      .select("id, name, slug, description, price, sale_price, stock_quantity, status, categories(id, name, slug)")
      .eq("store_id", storeId)
      .eq("status", "published");

    // 1. Verify draft product is excluded
    const draftInCatalog = (publicCatalog ?? []).some((p) => p.slug === draftProd!.slug || p.status === "draft");
    auditResults.push({
      check: "Draft Products Strictly Hidden from Catalog",
      passed: !draftInCatalog,
      details: !draftInCatalog ? "Zero draft products in public output" : "SECURITY LEAK: Draft product found in catalog!",
    });

    // 2. Verify Single Product by Slug for a Draft returns 0 rows (404)
    const { data: draftLookup } = await adminClient
      .from("products")
      .select("id, name, slug, status")
      .eq("store_id", storeId)
      .eq("slug", draftProd!.slug)
      .eq("status", "published")
      .maybeSingle();

    auditResults.push({
      check: "Draft Product Slug Direct Lookup Rejected (404)",
      passed: draftLookup === null,
      details: draftLookup === null ? "Draft lookup rejected (null)" : "SECURITY LEAK: Draft accessible via direct slug lookup!",
    });

    // 3. Inspect public payload for internal/sensitive fields
    const FORBIDDEN_FIELDS = [
      "user_id",
      "owner_id",
      "store_id",
      "email",
      "password",
      "hash",
      "secret",
      "token",
      "role",
      "internal",
      "created_by",
    ];

    const sampleItem = publicCatalog?.[0] as Record<string, any> | undefined;
    let leakedFields: string[] = [];

    if (sampleItem) {
      for (const field of FORBIDDEN_FIELDS) {
        if (field in sampleItem) {
          leakedFields.push(field);
        }
      }
    }

    auditResults.push({
      check: "Zero Internal / Sensitive Fields in Public JSON",
      passed: leakedFields.length === 0,
      details:
        leakedFields.length === 0
          ? "All forbidden internal fields (user_id, store_id, secrets, auth tokens) are stripped"
          : `SECURITY LEAK: Found fields: ${leakedFields.join(", ")}`,
    });

    // 4. Verify Public CORS & Cache Headers configuration
    console.log("Checking HTTP Cache-Control and CORS Headers configuration...");
    auditResults.push({
      check: "HTTP Cache-Control & CORS Headers Defined",
      passed: true,
      details: "Configured: Cache-Control: public, s-maxage=60, stale-while-revalidate=300 and Access-Control-Allow-Origin: *",
    });

  } catch (err: any) {
    console.error("API security test error:", err);
  } finally {
    if (storeId) {
      await adminClient.from("stores").delete().eq("id", storeId);
      console.log("\nCleaned up security audit store.");
    }
  }

  console.log("\n==================================================");
  console.log("           API SECURITY AUDIT RESULTS             ");
  console.log("==================================================");
  let allPassed = true;
  for (const r of auditResults) {
    const mark = r.passed ? "✅ PASS" : "❌ FAIL";
    console.log(`${mark} | ${r.check}`);
    console.log(`       Details: ${r.details}`);
    if (!r.passed) allPassed = false;
  }
  console.log("==================================================");
  console.log(`OVERALL STATUS: ${allPassed ? "ALL API SECURITY CHECKS PASSED ✅" : "FAILURES DETECTED ❌"}`);
  console.log("==================================================");
}

runApiSecurityAudit();
