/**
 * ZEDOT THEME FAMILIES & PRESETS LIBRARY
 * 
 * Production themes and presets delivering complete, professionally composed
 * storefront layouts across Home, Product, Collection, and New Drops.
 */

import { ThemeDefinition, ThemePreset, GlobalThemeSettings, TemplateDefinition } from "./types";

// Base global settings generator
function createGlobalSettings(overrides: Partial<GlobalThemeSettings>): GlobalThemeSettings {
  return {
    brand: {
      name: "ZEDOT",
      tagline: "Commerce, Built In.",
      ...overrides.brand,
    },
    colors: {
      primary: "#000000",
      background: "#ffffff",
      surface: "#f8fafc",
      text: "#0f172a",
      mutedText: "#64748b",
      border: "#e2e8f0",
      accent: "#10b981",
      saleBadge: "#ef4444",
      success: "#10b981",
      ...overrides.colors,
    },
    typography: {
      headingFont: "Montserrat, sans-serif",
      bodyFont: "Inter, sans-serif",
      headingScale: 1.0,
      bodyScale: 1.0,
      letterSpacing: "0.02em",
      ...overrides.typography,
    },
    layout: {
      maxContentWidth: 1400,
      sectionSpacing: 64,
      cardGap: 24,
      containerPadding: 24,
      ...overrides.layout,
    },
    buttons: {
      borderRadius: 8,
      style: "filled",
      textTransform: "uppercase",
      ...overrides.buttons,
    },
    productCards: {
      aspectRatio: "3:4",
      showSecondImageOnHover: true,
      showQuickAdd: true,
      showBadges: true,
      showSwatches: true,
      titleLines: 2,
      ...overrides.productCards,
    },
  };
}

// ─────────────────────────────────────────────────────────────
// PRESET 1: EDITORIAL (High Fashion, Storytelling, Restraint)
// ─────────────────────────────────────────────────────────────
const EDITORIAL_PRESET: ThemePreset = {
  id: "editorial",
  name: "Editorial Atelier",
  description: "Magazine-style storytelling, rich imagery, refined spacing, and asymmetric layouts.",
  thumbnail: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?q=80&w=600&auto=format&fit=crop",
  globalSettings: createGlobalSettings({
    colors: {
      primary: "#1c1917",
      background: "#fafaf9",
      surface: "#f5f5f4",
      text: "#292524",
      mutedText: "#78716c",
      border: "#e7e5e4",
      accent: "#000000",
      saleBadge: "#b91c1c",
      success: "#15803d",
    },
    typography: {
      headingFont: "Playfair Display, serif",
      bodyFont: "Inter, sans-serif",
      headingScale: 1.15,
      bodyScale: 1.0,
      letterSpacing: "0.04em",
    },
    buttons: {
      borderRadius: 0,
      style: "filled",
      textTransform: "uppercase",
    },
    productCards: {
      aspectRatio: "3:4",
      showSecondImageOnHover: true,
      showQuickAdd: true,
      showBadges: true,
      showSwatches: false,
      titleLines: 1,
    },
  }),
  templates: {
    home: {
      id: "home",
      name: "Home — Editorial",
      type: "home",
      sections: [
        {
          id: "sec-announce",
          type: "announcement-bar",
          settings: {
            text: "AUTUMN ARCHIVE RELEASE // COMPLIMENTARY EXPRESS DISPATCH",
            bgColor: "#1c1917",
            textColor: "#fafaf9",
          },
          blocks: [],
        },
        {
          id: "sec-header",
          type: "main-header",
          settings: { layout: "left", isSticky: true, enableSearch: true, enableCartDrawer: true },
          blocks: [],
        },
        {
          id: "sec-hero",
          type: "hero-split",
          settings: {
            eyebrow: "VOL. 04 / WINTER ARCHIVE",
            heading: "Architectural Caliber Silhouettes",
            bodyText: "Crafted without compromise. Precision tailoring, heavyweight cottons, and calibrated seams designed for permanence.",
            imageSide: "right",
            imageUrl: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?q=80&w=1200&auto=format&fit=crop",
            ctaText: "Explore The Capsule",
            ctaLink: "#catalog",
          },
          blocks: [],
        },
        {
          id: "sec-trust-strip",
          type: "trust-features-strip",
          settings: {},
          blocks: [],
        },
        {
          id: "sec-featured",
          type: "featured-collection",
          settings: {
            heading: "Current Rotations",
            subheading: "Pieces engineered for immediate wardrobe elevation.",
            columnsDesktop: "4",
            productLimit: 8,
          },
          blocks: [],
        },
        {
          id: "sec-quote",
          type: "quote-banner",
          settings: {
            quote: "“Simplicity is not the absence of clutter, that's a consequence of simplicity. Simplicity is somehow essentially describing the purpose and place of an object and product.”",
            author: "ZEDOT Atelier Principles",
            themeMode: "muted",
          },
          blocks: [],
        },
        {
          id: "sec-new-drops",
          type: "new-drops-section",
          settings: {
            heading: "Recent Additions",
            subheading: "Curated within the past 30 days.",
            limit: 4,
          },
          blocks: [],
        },
        {
          id: "sec-categories",
          type: "collection-list",
          settings: {
            heading: "The Taxonomy",
            subheading: "Categorized by form and functional intent.",
            cardStyle: "overlay",
            columns: "3",
          },
          blocks: [],
        },
        {
          id: "sec-reviews",
          type: "testimonials-grid",
          settings: {
            heading: "Verified Patron Reviews",
            subheading: "Authentic assessments from verified deliveries across Pakistan.",
          },
          blocks: [
            {
              id: "rev-1",
              type: "review-card",
              settings: {
                clientName: "Zaid Tariq",
                location: "Lahore",
                rating: 5,
                quote: "The drape and weight are truly architectural. Better than anything I've ordered online locally.",
              },
            },
            {
              id: "rev-2",
              type: "review-card",
              settings: {
                clientName: "Sara A.",
                location: "Karachi",
                rating: 5,
                quote: "Trax courier arrived in 48 hours. The packaging was immaculate.",
              },
            },
          ],
        },
        {
          id: "sec-faq",
          type: "faq-accordion",
          settings: {
            heading: "Frequently Asked Questions",
            subheading: "Answers regarding sizing, couriers, and payment.",
          },
          blocks: [
            {
              id: "faq-1",
              type: "faq-item",
              settings: {
                question: "Do you offer Cash on Delivery (COD)?",
                answer: "Yes, COD is supported nationwide across all cities in Pakistan.",
              },
            },
            {
              id: "faq-2",
              type: "faq-item",
              settings: {
                question: "Can I exchange if the size does not fit?",
                answer: "We provide seamless 7-day doorstep size exchanges via our automated logistics portal.",
              },
            },
          ],
        },
        {
          id: "sec-newsletter",
          type: "newsletter-signup",
          settings: {
            heading: "Subscribe to Private Releases",
            subheading: "Patrons receive private 24-hour advance access to restricted capsule releases.",
          },
          blocks: [],
        },
        {
          id: "sec-footer",
          type: "site-footer",
          settings: {},
          blocks: [],
        },
      ],
    },
    "product-default": {
      id: "product-default",
      name: "Product — Editorial Detail",
      type: "product",
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-header", type: "main-header", settings: { isSticky: true }, blocks: [] },
        { id: "sec-prod-main", type: "product-main", settings: { galleryLayout: "stacked", enableStickyCart: true }, blocks: [] },
        { id: "sec-trust-strip", type: "trust-features-strip", settings: {}, blocks: [] },
        { id: "sec-recs", type: "product-recommendations", settings: { heading: "Complementary Pieces", limit: 4 }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "collection-default": {
      id: "collection-default",
      name: "Collection — Editorial Catalog",
      type: "collection",
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-header", type: "main-header", settings: { isSticky: true }, blocks: [] },
        { id: "sec-col-hero", type: "collection-hero", settings: { showImage: true }, blocks: [] },
        { id: "sec-col-grid", type: "collection-grid", settings: { columns: "4", enableSorting: true, enablePriceFilter: true }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "new-drops": {
      id: "new-drops",
      name: "New Drops — Capsule Launch",
      type: "new-drops",
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-header", type: "main-header", settings: { isSticky: true }, blocks: [] },
        {
          id: "sec-hero-drop",
          type: "hero-full-bleed",
          settings: {
            eyebrow: "OFFICIAL CALENDAR DROP",
            heading: "30-Day Fresh Releases",
            subheading: "Active items published in the last 30 days. Real-time availability.",
            height: "medium",
          },
          blocks: [],
        },
        { id: "sec-col-grid", type: "collection-grid", settings: { columns: "4" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
  },
};

// ─────────────────────────────────────────────────────────────
// PRESET 2: MODERN (High Contrast Noir & Emerald Accents)
// ─────────────────────────────────────────────────────────────
const MODERN_PRESET: ThemePreset = {
  id: "modern",
  name: "Modern Noir",
  description: "Sleek dark interface, sharp typography, high conversion product cards, and emerald highlights.",
  thumbnail: "https://images.unsplash.com/photo-1469334031218-e382a71b716b?q=80&w=600&auto=format&fit=crop",
  globalSettings: createGlobalSettings({
    colors: {
      primary: "#10b981",
      background: "#09090b",
      surface: "#18181b",
      text: "#f4f4f5",
      mutedText: "#a1a1aa",
      border: "#27272a",
      accent: "#10b981",
      saleBadge: "#ef4444",
      success: "#10b981",
    },
    typography: {
      headingFont: "Montserrat, sans-serif",
      bodyFont: "Inter, sans-serif",
      headingScale: 1.05,
      bodyScale: 1.0,
      letterSpacing: "0.03em",
    },
    buttons: {
      borderRadius: 10,
      style: "filled",
      textTransform: "uppercase",
    },
    productCards: {
      aspectRatio: "1:1",
      showSecondImageOnHover: true,
      showQuickAdd: true,
      showBadges: true,
      showSwatches: true,
      titleLines: 2,
    },
  }),
  templates: {
    home: {
      id: "home",
      name: "Home — Modern Noir",
      type: "home",
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: { bgColor: "#10b981", textColor: "#000000" }, blocks: [] },
        { id: "sec-header", type: "main-header", settings: { isSticky: true }, blocks: [] },
        {
          id: "sec-hero",
          type: "hero-full-bleed",
          settings: {
            eyebrow: "ZEDOT COMMERCE CORE",
            heading: "Why Buy What Should Be Built In?",
            subheading: "Built around your business. Not around third-party apps.",
            height: "large",
            primaryCtaText: "Shop Signature Pieces",
            secondaryCtaText: "Latest 30-Day Drops",
          },
          blocks: [],
        },
        { id: "sec-promo", type: "promo-countdown", settings: {}, blocks: [] },
        { id: "sec-featured", type: "featured-collection", settings: { columnsDesktop: "4", productLimit: 8 }, blocks: [] },
        { id: "sec-trust-strip", type: "trust-features-strip", settings: {}, blocks: [] },
        { id: "sec-new-drops", type: "new-drops-section", settings: { limit: 4 }, blocks: [] },
        { id: "sec-categories", type: "collection-list", settings: { columns: "4" }, blocks: [] },
        { id: "sec-newsletter", type: "newsletter-signup", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "product-default": {
      id: "product-default",
      name: "Product — Modern Commerce",
      type: "product",
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-prod-main", type: "product-main", settings: { galleryLayout: "thumbnails", enableStickyCart: true }, blocks: [] },
        { id: "sec-recs", type: "product-recommendations", settings: { limit: 4 }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "collection-default": {
      id: "collection-default",
      name: "Collection — Modern Grid",
      type: "collection",
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-col-hero", type: "collection-hero", settings: {}, blocks: [] },
        { id: "sec-col-grid", type: "collection-grid", settings: { columns: "4" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "new-drops": {
      id: "new-drops",
      name: "New Drops — Modern",
      type: "new-drops",
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-col-grid", type: "collection-grid", settings: { columns: "4" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
  },
};

// ─────────────────────────────────────────────────────────────
// PRESET 3: LUXURY (High-End Haute Parfumerie & Precision)
// ─────────────────────────────────────────────────────────────
const LUXURY_PRESET: ThemePreset = {
  id: "luxury",
  name: "Haute Luxury",
  description: "Refined gold accents, generous letter spacing, centered branding, and minimalist elegance.",
  thumbnail: "https://images.unsplash.com/photo-1541643600914-78b084683601?q=80&w=600&auto=format&fit=crop",
  globalSettings: createGlobalSettings({
    colors: {
      primary: "#d4af37",
      background: "#0c0a09",
      surface: "#1c1917",
      text: "#f5f5f4",
      mutedText: "#a8a29e",
      border: "#292524",
      accent: "#d4af37",
      saleBadge: "#b91c1c",
      success: "#d4af37",
    },
    typography: {
      headingFont: "Cinzel, serif",
      bodyFont: "Inter, sans-serif",
      headingScale: 1.1,
      bodyScale: 1.0,
      letterSpacing: "0.08em",
    },
    buttons: {
      borderRadius: 0,
      style: "outline",
      textTransform: "uppercase",
    },
    productCards: {
      aspectRatio: "3:4",
      showSecondImageOnHover: true,
      showQuickAdd: true,
      showBadges: true,
      showSwatches: false,
      titleLines: 1,
    },
  }),
  templates: {
    home: {
      id: "home",
      name: "Home — Luxury",
      type: "home",
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: { text: "PRIVATE ATELIER DISPATCH // HAND-CALIBRATED FRAGRANCE & APPAREL", bgColor: "#1c1917", textColor: "#d4af37" }, blocks: [] },
        { id: "sec-header", type: "main-header", settings: { layout: "center", isSticky: true }, blocks: [] },
        {
          id: "sec-hero",
          type: "hero-full-bleed",
          settings: {
            eyebrow: "PRECISION CRAFTSMANSHIP",
            heading: "Perfection In Every Drop",
            subheading: "An uncompromising sensory journey. Crafted in limited numbers for patrons of distinction.",
            overlayStrength: 50,
          },
          blocks: [],
        },
        { id: "sec-trust-strip", type: "trust-features-strip", settings: {}, blocks: [] },
        { id: "sec-featured", type: "featured-collection", settings: { heading: "Curated Acquisitions", columnsDesktop: "3", productLimit: 6 }, blocks: [] },
        { id: "sec-quote", type: "quote-banner", settings: { quote: "“True luxury whispers. It does not shout.”", author: "ZEDOT Signature Collection", themeMode: "dark" }, blocks: [] },
        { id: "sec-categories", type: "collection-list", settings: { heading: "Explore The Collections", columns: "3" }, blocks: [] },
        { id: "sec-newsletter", type: "newsletter-signup", settings: { heading: "Atelier Membership" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "product-default": {
      id: "product-default",
      name: "Product — Luxury",
      type: "product",
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-prod-main", type: "product-main", settings: { galleryLayout: "stacked" }, blocks: [] },
        { id: "sec-recs", type: "product-recommendations", settings: { limit: 3 }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "collection-default": {
      id: "collection-default",
      name: "Collection — Luxury",
      type: "collection",
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-col-hero", type: "collection-hero", settings: {}, blocks: [] },
        { id: "sec-col-grid", type: "collection-grid", settings: { columns: "3" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "new-drops": {
      id: "new-drops",
      name: "New Drops — Luxury",
      type: "new-drops",
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-col-grid", type: "collection-grid", settings: { columns: "3" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
  },
};

// ─────────────────────────────────────────────────────────────
// PRESET 4: CATALOG (High Volume, Dense Grid, Rapid Discovery)
// ─────────────────────────────────────────────────────────────
const CATALOG_PRESET: ThemePreset = {
  id: "catalog",
  name: "Catalog Engine",
  description: "Optimized for large inventories, dense browsing, instant filtering, and fast checkout.",
  thumbnail: "https://images.unsplash.com/photo-1472851294608-062f824d29cc?q=80&w=600&auto=format&fit=crop",
  globalSettings: createGlobalSettings({
    colors: {
      primary: "#2563eb",
      background: "#ffffff",
      surface: "#f8fafc",
      text: "#0f172a",
      mutedText: "#64748b",
      border: "#e2e8f0",
      accent: "#2563eb",
      saleBadge: "#dc2626",
      success: "#16a34a",
    },
    layout: {
      maxContentWidth: 1500,
      sectionSpacing: 48,
      cardGap: 16,
      containerPadding: 20,
    },
    productCards: {
      aspectRatio: "1:1",
      showSecondImageOnHover: true,
      showQuickAdd: true,
      showBadges: true,
      showSwatches: true,
      titleLines: 2,
    },
  }),
  templates: {
    home: {
      id: "home",
      name: "Home — Catalog",
      type: "home",
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-header", type: "main-header", settings: { enableSearch: true }, blocks: [] },
        { id: "sec-categories", type: "collection-list", settings: { columns: "6" }, blocks: [] },
        { id: "sec-promo", type: "promo-countdown", settings: {}, blocks: [] },
        { id: "sec-featured", type: "featured-collection", settings: { columnsDesktop: "4", productLimit: 12 }, blocks: [] },
        { id: "sec-new-drops", type: "new-drops-section", settings: { limit: 8 }, blocks: [] },
        { id: "sec-trust-strip", type: "trust-features-strip", settings: {}, blocks: [] },
        { id: "sec-newsletter", type: "newsletter-signup", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "product-default": {
      id: "product-default",
      name: "Product — Catalog",
      type: "product",
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-prod-main", type: "product-main", settings: { galleryLayout: "thumbnails" }, blocks: [] },
        { id: "sec-recs", type: "product-recommendations", settings: { limit: 6 }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "collection-default": {
      id: "collection-default",
      name: "Collection — Catalog",
      type: "collection",
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-col-grid", type: "collection-grid", settings: { columns: "4", enableSorting: true, enablePriceFilter: true }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "new-drops": {
      id: "new-drops",
      name: "New Drops — Catalog",
      type: "new-drops",
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-col-grid", type: "collection-grid", settings: { columns: "4" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
  },
};

// ─────────────────────────────────────────────────────────────
// PRESET 5: HAVEN (Home, Living, Earthy & Calm Lifestyle)
// ─────────────────────────────────────────────────────────────
const HAVEN_PRESET: ThemePreset = {
  id: "haven",
  name: "Haven Living",
  description: "Warm organic palette, rounded surfaces, lifestyle storytelling, and peaceful commerce.",
  thumbnail: "https://images.unsplash.com/photo-1513694203232-719a280e022f?q=80&w=600&auto=format&fit=crop",
  globalSettings: createGlobalSettings({
    colors: {
      primary: "#78350f",
      background: "#fefcf8",
      surface: "#f7f2ea",
      text: "#292524",
      mutedText: "#78716c",
      border: "#e7e0d3",
      accent: "#b45309",
      saleBadge: "#b91c1c",
      success: "#047857",
    },
    typography: {
      headingFont: "Playfair Display, serif",
      bodyFont: "Inter, sans-serif",
      headingScale: 1.1,
      bodyScale: 1.0,
      letterSpacing: "0.02em",
    },
    buttons: {
      borderRadius: 16,
      style: "filled",
      textTransform: "none",
    },
    productCards: {
      aspectRatio: "4:5",
      showSecondImageOnHover: true,
      showQuickAdd: true,
      showBadges: true,
      showSwatches: false,
      titleLines: 2,
    },
  }),
  templates: {
    home: {
      id: "home",
      name: "Home — Haven Living",
      type: "home",
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: { bgColor: "#78350f", textColor: "#fefcf8" }, blocks: [] },
        { id: "sec-header", type: "main-header", settings: { isSticky: true }, blocks: [] },
        {
          id: "sec-hero",
          type: "hero-split",
          settings: {
            eyebrow: "ORGANIC ESSENTIALS",
            heading: "Crafted for Everyday Living",
            bodyText: "Rooted in slow living and natural fibers. Thoughtfully proportioned objects and apparel created to endure.",
            imageUrl: "https://images.unsplash.com/photo-1513694203232-719a280e022f?q=80&w=1200&auto=format&fit=crop",
            ctaText: "Explore Living Collection",
          },
          blocks: [],
        },
        { id: "sec-trust-strip", type: "trust-features-strip", settings: {}, blocks: [] },
        { id: "sec-categories", type: "collection-list", settings: { columns: "3" }, blocks: [] },
        { id: "sec-featured", type: "featured-collection", settings: { columnsDesktop: "3", productLimit: 6 }, blocks: [] },
        { id: "sec-quote", type: "quote-banner", settings: { quote: "“Your space should be a haven of simplicity and calm.”", author: "Haven Living Ethos", themeMode: "muted" }, blocks: [] },
        { id: "sec-reviews", type: "testimonials-grid", settings: {}, blocks: [] },
        { id: "sec-newsletter", type: "newsletter-signup", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "product-default": {
      id: "product-default",
      name: "Product — Haven",
      type: "product",
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-prod-main", type: "product-main", settings: { galleryLayout: "stacked" }, blocks: [] },
        { id: "sec-recs", type: "product-recommendations", settings: { limit: 4 }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "collection-default": {
      id: "collection-default",
      name: "Collection — Haven",
      type: "collection",
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-col-hero", type: "collection-hero", settings: { showImage: true }, blocks: [] },
        { id: "sec-col-grid", type: "collection-grid", settings: { columns: "3" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "new-drops": {
      id: "new-drops",
      name: "New Drops — Haven",
      type: "new-drops",
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-col-grid", type: "collection-grid", settings: { columns: "3" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
  },
};

// ─────────────────────────────────────────────────────────────
// MASTER THEME DEFINITION: ZEDOT COMMERCE PRO
// ─────────────────────────────────────────────────────────────
export const ZEDOT_COMMERCE_PRO_THEME: ThemeDefinition = {
  id: "theme_zedot_pro",
  slug: "zedot-commerce-pro",
  name: "Zedot Commerce Pro",
  version: "2.0.0",
  developer: "Zedot Atelier Engineering",
  description: "Enterprise-grade multi-template commerce theme engine featuring high conversion architecture, rich editorial composition, dynamic 30-day new drops, and zero app-tax.",
  thumbnail: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?q=80&w=800&auto=format&fit=crop",
  capabilities: {
    megaMenu: true,
    predictiveSearch: true,
    quickView: true,
    quickAdd: true,
    productFilters: true,
    productSorting: true,
    swatches: true,
    stickyHeader: true,
    stickyAddToCart: true,
    productRecommendations: true,
    cartDrawer: true,
    productTabs: true,
    newDropsEngine: true,
  },
  presets: [EDITORIAL_PRESET, MODERN_PRESET, LUXURY_PRESET, CATALOG_PRESET, HAVEN_PRESET],
  defaultPresetId: "editorial",
};

export const AVAILABLE_THEMES: ThemeDefinition[] = [ZEDOT_COMMERCE_PRO_THEME];
