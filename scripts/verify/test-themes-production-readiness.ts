process.env.NEXT_PUBLIC_SUPABASE_URL = "https://qdfresnjlausbeqsjyez.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY = "sb_secret_gIwGLqDV7cbeELQjKGacGQ_l1VfBrLB";

import { createAdminClient } from "../../src/lib/supabase/admin";
import { 
  getStoreThemeDocument, 
  saveThemeDraft, 
  publishTheme, 
  applyPresetToDraft, 
  activateAndPublishTheme, 
  rollbackThemeRevision,
  migrateLegacyThemeConfig
} from "../../src/lib/theme-engine/storage";
import { loadStoreCommerceContext } from "../../src/lib/theme-engine/bindings";
import { getThemeStudioData } from "../../src/app/dashboard/theme/actions";
import { AVAILABLE_THEMES } from "../../src/lib/theme-engine/themes";
import { SECTION_REGISTRY } from "../../src/lib/theme-engine/registry";
import * as fs from "fs";
import * as path from "path";

async function runThemeVerification() {
  console.log("==================================================================");
  console.log("STARTING MODULE 12: THEMES & ONLINE STORE PRODUCTION READINESS VERIFICATION");
  console.log("==================================================================");

  let passed = 0;
  let total = 0;

  function assert(condition: boolean, testName: string, failureDetail?: string) {
    total++;
    if (condition) {
      console.log(`[PASS] ${testName}`);
      passed++;
    } else {
      console.error(`[FAIL] ${testName}`);
      if (failureDetail) console.error(`       Detail: ${failureDetail}`);
    }
  }

  const supabase = createAdminClient();

  // TEST 1: Database Connectivity & Store Theme Record Discovery
  const { data: stores, error: storeErr } = await supabase
    .from("stores")
    .select("id, name, slug, theme_config")
    .limit(1);

  assert(!storeErr && !!stores && stores.length > 0, "Database Connectivity & Store Theme Record Discovery", storeErr?.message);
  if (!stores || stores.length === 0) {
    console.error("No store available to run tests.");
    process.exit(1);
  }

  const store = stores[0];
  const testStoreId = store.id;

  // TEST 2: Theme Flagships & Preset Integrity
  const hasFiveThemes = AVAILABLE_THEMES.length >= 5;
  const allThemesHavePresets = AVAILABLE_THEMES.every(
    (t) => t.presets.length > 0 && t.presets[0].globalSettings && t.presets[0].templates
  );
  assert(hasFiveThemes && allThemesHavePresets, "Flagship Standalone Themes & Presets Integrity");

  // TEST 3: Section Registry Completeness
  const registryKeys = Object.keys(SECTION_REGISTRY);
  const hasCoreSections = [
    "announcement-bar",
    "main-header",
    "hero-split",
    "featured-collection",
    "testimonials-grid",
    "trust-features-strip",
  ].every((k) => registryKeys.includes(k));
  assert(registryKeys.length >= 10 && hasCoreSections, "Section Registry Schema Completeness");

  // TEST 4: Theme Document Loader & Migration Normalization
  const { doc, error: docErr } = await getStoreThemeDocument(testStoreId, supabase);
  assert(!docErr && !!doc.activeDraft && !!doc.published && Array.isArray(doc.history), "Theme Document Loader & Normalization");

  // TEST 5: Non-Theme Settings Coexistence in theme_config
  // Simulate having general_settings and checkout_config in theme_config
  const originalConfig = store.theme_config || {};
  const testGeneralMarker = `test_marker_${Date.now()}`;
  const testMockConfig = {
    ...originalConfig,
    general_settings: { legal_name: "Zedot Luxury Ltd", marker: testGeneralMarker },
  };

  await supabase
    .from("stores")
    .update({ theme_config: testMockConfig })
    .eq("id", testStoreId);

  // Read theme doc again
  const { doc: loadedDoc } = await getStoreThemeDocument(testStoreId, supabase);
  const draftModification = JSON.parse(JSON.stringify(loadedDoc.activeDraft));
  draftModification.globalSettings.brand.tagline = `Verified Luxury ${Date.now()}`;

  // Save theme draft
  const saveRes = await saveThemeDraft(testStoreId, draftModification, supabase);
  assert(saveRes.success, "Theme Draft Save Execution");

  // Verify that general_settings was NOT destroyed by theme draft save
  const { data: verifiedStore } = await supabase
    .from("stores")
    .select("theme_config")
    .eq("id", testStoreId)
    .single();

  const preservedMarker = verifiedStore?.theme_config?.general_settings?.marker;
  assert(preservedMarker === testGeneralMarker, "Theme Config & General Settings Coexistence Isolation");

  // TEST 6: Atomic Theme Publishing & Revisions History
  const prevVersion = loadedDoc.published.version || 1;
  const publishRes = await publishTheme(testStoreId, draftModification, supabase, "Test Publish Automation");
  assert(publishRes.success, "Atomic Theme Publishing Execution");

  const { doc: postPublishDoc } = await getStoreThemeDocument(testStoreId, supabase);
  const isVersionIncremented = (postPublishDoc.published.version || 1) > prevVersion;
  const hasRevisionInHistory = postPublishDoc.history.length > 0 && postPublishDoc.history[0].note === "Test Publish Automation";
  assert(isVersionIncremented && hasRevisionInHistory, "Atomic Publishing Versioning & Revision History");

  // TEST 7: Revision Rollback Resilience
  if (postPublishDoc.history.length > 0) {
    const targetRevId = postPublishDoc.history[0].id;
    const rollbackRes = await rollbackThemeRevision(testStoreId, targetRevId, supabase);
    assert(rollbackRes.success, "Theme Revision Rollback Execution");
  } else {
    assert(false, "Theme Revision Rollback Execution", "History empty");
  }

  // TEST 8: Flagship Theme 1-Click Activation
  const targetThemeId = AVAILABLE_THEMES.find(t => t.id !== postPublishDoc.published.themeId)?.id || "theme_editorial";
  const activateRes = await activateAndPublishTheme(testStoreId, targetThemeId, supabase);
  assert(activateRes.success, "1-Click Flagship Theme Activation Execution");

  const { doc: activatedDoc } = await getStoreThemeDocument(testStoreId, supabase);
  assert(activatedDoc.published.themeId === targetThemeId, "Active Theme State Alignment Verification");

  // TEST 9: Theme Studio Data Loader Action
  const studioData = await getThemeStudioData(testStoreId);
  assert(
    !!studioData.themeDoc &&
    !!studioData.commerce &&
    studioData.availableThemes.length >= 5 &&
    !!studioData.storeSlug,
    "Theme Studio Data Loader Action"
  );

  // TEST 10: Commerce Context Bindings & Dynamic Resolution
  const commerce = await loadStoreCommerceContext(testStoreId, supabase);
  assert(
    commerce.store.id === testStoreId &&
    Array.isArray(commerce.products) &&
    Array.isArray(commerce.categories) &&
    Array.isArray(commerce.reviews),
    "Dynamic Commerce Context Resolver"
  );

  // TEST 11: Strict ZERO DEMO DATA Compliance Audit
  // Verify that if store reviews are empty from DB, commerce.reviews does not inject fake reviews
  const fakeReviewNames = ["Hamza K.", "Bilal M.", "Daniyal S."];
  const containsFakeReviews = commerce.reviews.some(r => fakeReviewNames.includes(r.name));
  assert(!containsFakeReviews, "Strict ZERO DEMO DATA Compliance (No Fake Reviews)");

  // TEST 12: Strict GREEN BAN Verification Across Theme Dashboard
  const themeDir = path.join(process.cwd(), "src/app/dashboard/theme");
  const storefrontDir = path.join(process.cwd(), "src/components/theme-storefront");
  const bannedKeywords = ["emerald", "green", "teal", "#091A17", "#008060", "#13362f"];

  function checkDir(dir: string): string[] {
    const violations: string[] = [];
    const files = fs.readdirSync(dir, { recursive: true }) as string[];
    for (const f of files) {
      const fullPath = path.join(dir, f);
      if (fs.statSync(fullPath).isFile() && (f.endsWith(".tsx") || f.endsWith(".ts"))) {
        const text = fs.readFileSync(fullPath, "utf-8");
        for (const kw of bannedKeywords) {
          if (new RegExp(`\\b${kw}\\b`, "i").test(text)) {
            violations.push(`${f}: ${kw}`);
          }
        }
      }
    }
    return violations;
  }

  const themeViolations = checkDir(themeDir);
  const storefrontViolations = checkDir(storefrontDir);
  const allViolations = [...themeViolations, ...storefrontViolations];

  assert(allViolations.length === 0, "Strict GREEN BAN Verification across Theme & Storefront", allViolations.join(", "));

  // Restore initial theme config
  await supabase
    .from("stores")
    .update({ theme_config: originalConfig })
    .eq("id", testStoreId);

  console.log("==================================================================");
  console.log(`MODULE 12 VERIFICATION SUMMARY: ${passed}/${total} TESTS PASSED (${Math.round((passed / total) * 100)}%)`);
  console.log("==================================================================");

  if (passed < total) {
    process.exit(1);
  }
}

runThemeVerification().catch((err) => {
  console.error("Test runner crashed:", err);
  process.exit(1);
});
