import { AVAILABLE_THEMES } from "../../src/lib/theme-engine/themes";
import { SECTION_REGISTRY } from "../../src/lib/theme-engine/registry";

async function runThemeEngineVerification() {
  console.log("=== ZEDOT THEME ENGINE & STOREFRONT BUILDER VERIFICATION ===\n");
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

  // 1. Verify 5 Flagship Standalone Themes
  assert(
    AVAILABLE_THEMES.length === 5,
    `Theme Engine exposes 5 standalone Shopify-grade themes (found ${AVAILABLE_THEMES.length})`
  );

  const expectedThemeIds = [
    "theme_horizon",
    "theme_prestige",
    "theme_velocity",
    "theme_maison",
    "theme_cybercraft",
  ];

  for (const tid of expectedThemeIds) {
    const theme = AVAILABLE_THEMES.find((t) => t.id === tid);
    assert(Boolean(theme), `Theme '${tid}' is registered: '${theme?.name}'`);

    if (theme) {
      const preset = theme.presets[0];
      assert(
        Boolean(preset?.globalSettings?.colors?.primary && preset?.globalSettings?.typography?.headingFont),
        `Theme '${tid}' has valid design tokens (colors and typography)`
      );

      // Verify template coverage
      const mandatoryTemplates = ["home", "shop", "products", "cart", "contact", "search", "page", "new-drops"];
      for (const tId of mandatoryTemplates) {
        assert(
          Boolean(preset?.templates[tId]),
          `Theme '${tid}' contains template '${tId}' with ${preset?.templates[tId]?.sections?.length || 0} sections`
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
  const caps = AVAILABLE_THEMES[0].capabilities;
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
