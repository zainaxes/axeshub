import { AVAILABLE_THEMES, ZEDOT_COMMERCE_PRO_THEME } from "../../src/lib/theme-engine/themes";
import { SECTION_REGISTRY } from "../../src/lib/theme-engine/registry";
import type { TemplateType } from "../../src/lib/theme-engine/types";

async function runThemeEngineVerification() {
  console.log("=== zedot THEME ENGINE & STOREFRONT BUILDER VERIFICATION ===\n");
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

  // 1. Theme Presets Breadth & Completeness (Section 3 & 19)
  assert(
    AVAILABLE_THEMES.length >= 1 && ZEDOT_COMMERCE_PRO_THEME.presets.length >= 5,
    `Theme Engine exposes 5 complete design presets (found ${ZEDOT_COMMERCE_PRO_THEME.presets.length})`
  );

  const expectedPresetIds = ["editorial", "modern", "luxury", "catalog", "haven"];
  for (const pid of expectedPresetIds) {
    const preset = ZEDOT_COMMERCE_PRO_THEME.presets.find((p) => p.id === pid);
    assert(Boolean(preset), `Preset '${pid}' is registered with name '${preset?.name}'`);

    if (preset) {
      assert(
        Boolean(preset.globalSettings?.colors?.primary && preset.globalSettings?.typography?.headingFont),
        `Preset '${pid}' has valid design tokens (colors and typography)`
      );

      // Verify mandatory template coverage (Section 5)
      const mandatoryTemplates = ["home", "product-default", "collection-default", "new-drops"];
      for (const tId of mandatoryTemplates) {
        assert(
          Boolean(preset.templates[tId]),
          `Preset '${pid}' contains template '${tId}' with ${preset.templates[tId]?.sections?.length || 0} sections`
        );
      }
    }
  }

  // 2. Section & Block Library Breadth (Section 8)
  const registeredSectionKeys = Object.keys(SECTION_REGISTRY);
  assert(
    registeredSectionKeys.length >= 18,
    `Section registry contains comprehensive section library (found ${registeredSectionKeys.length} sections)`
  );

  const mandatorySections = [
    "announcement-bar",
    "main-header",
    "hero-full-bleed",
    "hero-split",
    "featured-collection",
    "product-spotlight",
    "collection-list",
    "testimonials-grid",
    "trust-features-strip",
    "faq-accordion",
    "newsletter-signup",
    "site-footer",
    "product-main",
    "product-recommendations",
    "collection-hero",
    "collection-grid",
    "shop-hub-header",
    "shop-departments",
    "catalog-browse",
    "cart-page-main",
    "contact-form-main",
    "search-page-main",
    "rich-text-page",
  ];

  for (const sKey of mandatorySections) {
    const sec = SECTION_REGISTRY[sKey];
    assert(
      Boolean(sec),
      `Section '${sKey}' is registered in SECTION_REGISTRY with category '${sec?.category}'`
    );

    if (sec) {
      assert(
        Array.isArray(sec.settings) && sec.settings.length >= 0,
        `Section '${sKey}' has a valid settings schema array`
      );
    }
  }

  // 3. Theme Capabilities Manifest
  const caps = ZEDOT_COMMERCE_PRO_THEME.capabilities;
  assert(
    Boolean(caps.cartDrawer && caps.predictiveSearch && caps.quickAdd && caps.productFilters),
    "Theme capabilities declare support for Cart Drawer, Search, Quick Add, and Filters"
  );

  console.log(`\n======================================================`);
  console.log(`THEME VERIFICATION SUMMARY: ${passed}/${total} CHECKS PASSED`);
  console.log(`======================================================\n`);

  if (passed !== total) {
    process.exit(1);
  }
}

runThemeEngineVerification();
