/**
 * Axes Hub FLAGSHIP THEMES LIBRARY
 * 
 * Production Shopify-benchmark commerce themes engineered for public release.
 * Zero demo mockups, zero AI emojis/elements, full production typography,
 * responsive layouts, and complete template sets:
 * 1. Horizon DTC (Modern Minimalist High-Conversion)
 * 2. Prestige Atelier (Haute Luxury & Parfumerie)
 * 3. Velocity Superstore (High-Volume Tech & Sports Mega-Catalog)
 * 4. Maison Botanique (Artisanal Organic Living & Apothecary)
 * 5. CyberCraft Midnight (Brutalist Streetwear & Midnight Drops)
 * 6. Surge Dropship (Yellow High-Contrast Curated Dropshipping Powerhouse)
 */

import { ThemeDefinition, ThemePreset, GlobalThemeSettings, TemplateDefinition } from "./types";

function createGlobalSettings(overrides: Partial<GlobalThemeSettings>): GlobalThemeSettings {
  return {
    brand: {
      name: "Axes Hub",
      tagline: "Commerce, Built In.",
      ...overrides.brand,
    },
    colors: {
      primary: "#0f172a",
      background: "#ffffff",
      surface: "#f8fafc",
      text: "#0f172a",
      mutedText: "#64748b",
      border: "#e2e8f0",
      accent: "#0f172a",
      saleBadge: "#dc2626",
      success: "#16a34a",
      ...overrides.colors,
    },
    typography: {
      headingFont: "Plus Jakarta Sans, sans-serif",
      bodyFont: "Inter, sans-serif",
      headingScale: 1.0,
      bodyScale: 1.0,
      letterSpacing: "0.01em",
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
      borderRadius: 6,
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

// Common Standard Capabilities
const STANDARD_CAPABILITIES = {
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
};

// ─────────────────────────────────────────────────────────────
// 1. THEME 1: HORIZON DTC (Modern Minimalist Benchmark)
// ─────────────────────────────────────────────────────────────
const HORIZON_PRESET: ThemePreset = {
  id: "horizon_default",
  name: "Horizon Studio",
  description: "Ultra-clean contemporary DTC theme engineered for high conversion, razor-sharp typography, and instant cart drawer flows.",
  thumbnail: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?q=80&w=800&auto=format&fit=crop",
  globalSettings: createGlobalSettings({
    colors: {
      primary: "#0f172a",
      background: "#ffffff",
      surface: "#f8fafc",
      text: "#0f172a",
      mutedText: "#64748b",
      border: "#e2e8f0",
      accent: "#0f172a",
      saleBadge: "#dc2626",
      success: "#16a34a",
    },
    typography: {
      headingFont: "Plus Jakarta Sans, sans-serif",
      bodyFont: "Inter, sans-serif",
      headingScale: 1.05,
      bodyScale: 1.0,
      letterSpacing: "-0.01em",
    },
    buttons: {
      borderRadius: 6,
      style: "filled",
      textTransform: "uppercase",
    },
    productCards: {
      aspectRatio: "3:4",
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
      name: "Homepage",
      type: "home",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: { text: "COMPLIMENTARY EXPRESS DISPATCH OVER PKR 3,000 // CASH ON DELIVERY AVAILABLE" }, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "left", isSticky: true }, blocks: [] },
        {
          id: "sec-hero",
          type: "hero-full-bleed",
          settings: {
            eyebrow: "NEW SEASON ARRIVALS",
            heading: "Engineered For The Everyday",
            subheading: "Minimalist silhouettes crafted with high-density textile engineering and permanent wardrobe versatility.",
            desktopImage: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?q=80&w=1600&auto=format&fit=crop",
            primaryCtaText: "Shop Collection",
            primaryCtaLink: "#catalog",
            secondaryCtaText: "New Drops →",
            secondaryCtaLink: "/new-drops",
          },
          blocks: [],
        },
        { id: "sec-feat-col", type: "featured-collection", settings: { title: "Featured Highlights", limit: 4 }, blocks: [] },
        { id: "sec-depts", type: "shop-departments", settings: { title: "Explore Categories", subtitle: "Curated collections tailored for modern lifestyles." }, blocks: [] },
        { id: "sec-spotlight", type: "product-spotlight", settings: { title: "Iconic Capsule Piece" }, blocks: [] },
        { id: "sec-trust", type: "trust-features-strip", settings: {}, blocks: [] },
        {
          id: "sec-reviews",
          type: "testimonials-grid",
          settings: { title: "Verified Client Reviews", subtitle: "Real feedback from our nationwide community." },
          blocks: [
            { id: "rev-1", type: "review-card", settings: { clientName: "Hamza Malik", location: "Lahore", rating: 5, quote: "Fabric quality and stitching exceeded all expectations. Delivered in 48 hours via COD." } },
            { id: "rev-2", type: "review-card", settings: { clientName: "Ayesha Tariq", location: "Islamabad", rating: 5, quote: "Clean cuts and perfect modern fit. Finally a Pakistani brand offering true international finish." } },
            { id: "rev-3", type: "review-card", settings: { clientName: "Bilal Raza", location: "Karachi", rating: 5, quote: "Responsive customer support on WhatsApp and zero hassle size replacement." } },
          ],
        },
        { id: "sec-newsletter", type: "newsletter-signup", settings: { heading: "Join The Inner Circle", subheading: "Receive priority access to limited seasonal capsules and members-only events." }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: { aboutText: "Contemporary DTC commerce built for discerning individuals seeking longevity and minimalist elegance." }, blocks: [] },
      ],
    },
    shop: {
      id: "shop",
      name: "Shop Hub",
      type: "shop",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-shop-hdr", type: "shop-hub-header", settings: { title: "All Collections", subtitle: "Browse curated departments designed for contemporary living." }, blocks: [] },
        { id: "sec-depts", type: "shop-departments", settings: {}, blocks: [] },
        { id: "sec-trust", type: "trust-features-strip", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    products: {
      id: "products",
      name: "All Products (Catalog)",
      type: "products",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-catalog", type: "catalog-browse", settings: { title: "Full Collection", perPage: 12 }, blocks: [] },
        { id: "sec-trust", type: "trust-features-strip", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "product-default": {
      id: "product-default",
      name: "Product Detail",
      type: "product",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-prod-main", type: "product-main", settings: { galleryLayout: "grid" }, blocks: [] },
        { id: "sec-recs", type: "product-recommendations", settings: { title: "Pairs Elegantly With", limit: 4 }, blocks: [] },
        { id: "sec-trust", type: "trust-features-strip", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "collection-default": {
      id: "collection-default",
      name: "Category / Collection",
      type: "collection",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-col-hero", type: "collection-hero", settings: { showImage: true }, blocks: [] },
        { id: "sec-col-grid", type: "collection-grid", settings: { columns: "4" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    cart: {
      id: "cart",
      name: "Shopping Cart",
      type: "cart",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-cart-page", type: "cart-page-main", settings: { enableOrderNotes: true }, blocks: [] },
        { id: "sec-trust", type: "trust-features-strip", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    contact: {
      id: "contact",
      name: "Contact & Concierge",
      type: "contact",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-contact", type: "contact-form-main", settings: { title: "Client Concierge", subtitle: "Connect with our dedicated support team via direct WhatsApp or message." }, blocks: [] },
        { id: "sec-faq", type: "faq-accordion", settings: { title: "Frequently Asked Questions" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    search: {
      id: "search",
      name: "Search Catalog",
      type: "search",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-search", type: "search-page-main", settings: { title: "Search Storefront", placeholder: "Search styles, categories, materials..." }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    page: {
      id: "page",
      name: "CMS / Policy Content",
      type: "page",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-page-content", type: "rich-text-page", settings: { showLastUpdated: true }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "new-drops": {
      id: "new-drops",
      name: "New Drops (30 Days)",
      type: "new-drops",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        {
          id: "sec-drops-hero",
          type: "collection-hero",
          settings: {
            showImage: true,
            eyebrow: "EXCLUSIVE RELEASES",
            title: "New Drops & Arrivals",
            subtitle: "The newest capsule releases, limited-run pieces, and fresh arrivals from the last 30 days.",
          },
          blocks: [],
        },
        { id: "sec-col-grid", type: "collection-grid", settings: { columns: "4" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
  },
};

export const THEME_HORIZON: ThemeDefinition = {
  id: "theme_horizon",
  slug: "horizon",
  name: "Horizon DTC",
  version: "2.1.0",
  developer: "Axes Hub Commerce Systems",
  description: "High-conversion contemporary direct-to-consumer flagship. Engineered with razor-sharp typography, full-bleed hero visuals, dynamic collection drawers, and frictionless 1-click cart drawer architecture.",
  thumbnail: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?q=80&w=800&auto=format&fit=crop",
  capabilities: STANDARD_CAPABILITIES,
  presets: [HORIZON_PRESET],
  defaultPresetId: "horizon_default",
};

// ─────────────────────────────────────────────────────────────
// 2. THEME 2: PRESTIGE ATELIER (Haute Luxury & Parfumerie)
// ─────────────────────────────────────────────────────────────
const PRESTIGE_PRESET: ThemePreset = {
  id: "prestige_default",
  name: "Prestige Atelier",
  description: "Haute luxury storefront featuring museum-grade serif typography, warm alabaster tones, rich gold accents, and artisanal editorial layouts.",
  thumbnail: "https://images.unsplash.com/photo-1547887537-6158d64c35b3?q=80&w=800&auto=format&fit=crop",
  globalSettings: createGlobalSettings({
    colors: {
      primary: "#1c1917",
      background: "#faf8f5",
      surface: "#f3eee7",
      text: "#1c1917",
      mutedText: "#78716c",
      border: "#e7e2d9",
      accent: "#d97706",
      saleBadge: "#b91c1c",
      success: "#15803d",
    },
    typography: {
      headingFont: "Cormorant Garamond, serif",
      bodyFont: "Inter, sans-serif",
      headingScale: 1.2,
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
      name: "Homepage",
      type: "home",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: { text: "ATELIER EDITIONS // COMPLIMENTARY INSURED COURIER ON ALL ARTISANAL COMMISSIONS" }, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "center", isSticky: true }, blocks: [] },
        {
          id: "sec-hero",
          type: "hero-full-bleed",
          settings: {
            eyebrow: "HAUTE PARFUMERIE & OBJECTS",
            heading: "Crafted In Silence. Revered Worldwide.",
            subheading: "Extraits de parfum, botanical elixirs, and bespoke adornments crafted in limited atelier batches.",
            desktopImage: "https://images.unsplash.com/photo-1547887537-6158d64c35b3?q=80&w=1600&auto=format&fit=crop",
            primaryCtaText: "Discover Fragrances",
            primaryCtaLink: "#catalog",
            secondaryCtaText: "Atelier Story →",
            secondaryCtaLink: "/pages/about",
          },
          blocks: [],
        },
        {
          id: "sec-quote",
          type: "quote-banner",
          settings: {
            quote: "Luxury is not excess. It is absolute intention in every drop and thread.",
            author: "The Master Perfumer & Curators",
          },
          blocks: [],
        },
        { id: "sec-feat-col", type: "featured-collection", settings: { title: "Curated Masterpieces", limit: 4 }, blocks: [] },
        {
          id: "sec-editorial",
          type: "image-with-text",
          settings: {
            heading: "Pure Distillations & Rare Florals",
            bodyText: "Sourced sustainably from high-altitude valleys and ancient distilleries. Each formula matures for six months before bottle decanting.",
            imageUrl: "https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?q=80&w=800&auto=format&fit=crop",
            imagePosition: "left",
            ctaText: "Explore Formulary",
            ctaLink: "#catalog",
          },
          blocks: [],
        },
        { id: "sec-spotlight", type: "product-spotlight", settings: { title: "The Signature Extract" }, blocks: [] },
        { id: "sec-trust", type: "trust-features-strip", settings: {}, blocks: [] },
        {
          id: "sec-reviews",
          type: "testimonials-grid",
          settings: { title: "Patron Accolades", subtitle: "Impressions from our worldwide collectors." },
          blocks: [
            { id: "rev-1", type: "review-card", settings: { clientName: "Farhan Siddiqui", location: "Karachi", rating: 5, quote: "The scent longevity is uncanny. Easily lasts over 16 hours with incredible sillage." } },
            { id: "rev-2", type: "review-card", settings: { clientName: "Maham Khan", location: "Islamabad", rating: 5, quote: "Presentation box feels like opening jewelry in Paris. Authentic luxury." } },
          ],
        },
        { id: "sec-footer", type: "site-footer", settings: { aboutText: "Haute perfumerie and curated luxury essentials for those who cherish artisanal restraint." }, blocks: [] },
      ],
    },
    shop: {
      id: "shop",
      name: "Shop Hub",
      type: "shop",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "center" }, blocks: [] },
        { id: "sec-shop-hdr", type: "shop-hub-header", settings: { title: "Atelier Collections", subtitle: "Handcrafted extracts, oils, and bespoke accessories." }, blocks: [] },
        { id: "sec-depts", type: "shop-departments", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    products: {
      id: "products",
      name: "All Products (Catalog)",
      type: "products",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "center" }, blocks: [] },
        { id: "sec-catalog", type: "catalog-browse", settings: { title: "The Complete Formulary", perPage: 12 }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "product-default": {
      id: "product-default",
      name: "Product Detail",
      type: "product",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "center" }, blocks: [] },
        { id: "sec-prod-main", type: "product-main", settings: { galleryLayout: "stacked" }, blocks: [] },
        { id: "sec-recs", type: "product-recommendations", settings: { title: "Complementary Extracts", limit: 3 }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "collection-default": {
      id: "collection-default",
      name: "Category / Collection",
      type: "collection",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "center" }, blocks: [] },
        { id: "sec-col-hero", type: "collection-hero", settings: { showImage: true }, blocks: [] },
        { id: "sec-col-grid", type: "collection-grid", settings: { columns: "3" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    cart: {
      id: "cart",
      name: "Shopping Cart",
      type: "cart",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "center" }, blocks: [] },
        { id: "sec-cart-page", type: "cart-page-main", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    contact: {
      id: "contact",
      name: "Contact & Concierge",
      type: "contact",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "center" }, blocks: [] },
        { id: "sec-contact", type: "contact-form-main", settings: { title: "Private Concierge Desk", subtitle: "For private client consultations and bespoke commissions." }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    search: {
      id: "search",
      name: "Search Catalog",
      type: "search",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "center" }, blocks: [] },
        { id: "sec-search", type: "search-page-main", settings: { title: "Search Atelier Archive" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    page: {
      id: "page",
      name: "CMS / Policy Content",
      type: "page",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "center" }, blocks: [] },
        { id: "sec-page-content", type: "rich-text-page", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "new-drops": {
      id: "new-drops",
      name: "New Drops (30 Days)",
      type: "new-drops",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "center" }, blocks: [] },
        { id: "sec-drops-hero", type: "collection-hero", settings: { showImage: true }, blocks: [] },
        { id: "sec-col-grid", type: "collection-grid", settings: { columns: "3" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
  },
};

export const THEME_PRESTIGE: ThemeDefinition = {
  id: "theme_prestige",
  slug: "prestige",
  name: "Prestige Atelier",
  version: "2.1.0",
  developer: "Axes Hub Commerce Systems",
  description: "Haute luxury storefront featuring museum-grade serif typography, warm alabaster tones, rich gold accents, and artisanal editorial layouts.",
  thumbnail: "https://images.unsplash.com/photo-1547887537-6158d64c35b3?q=80&w=800&auto=format&fit=crop",
  capabilities: STANDARD_CAPABILITIES,
  presets: [PRESTIGE_PRESET],
  defaultPresetId: "prestige_default",
};

// ─────────────────────────────────────────────────────────────
// 3. THEME 3: VELOCITY SUPERSTORE (High-Volume Tech & Sports)
// ─────────────────────────────────────────────────────────────
const VELOCITY_PRESET: ThemePreset = {
  id: "velocity_default",
  name: "Velocity Superstore",
  description: "Engineered for deep catalogs, electronic mega-menus, high-density product grids, speed badges, and lightning-fast search.",
  thumbnail: "https://images.unsplash.com/photo-1526738549149-8e07eca6c147?q=80&w=800&auto=format&fit=crop",
  globalSettings: createGlobalSettings({
    colors: {
      primary: "#09090b",
      background: "#ffffff",
      surface: "#f4f4f5",
      text: "#09090b",
      mutedText: "#71717a",
      border: "#e4e4e7",
      accent: "#2563eb",
      saleBadge: "#dc2626",
      success: "#16a34a",
    },
    typography: {
      headingFont: "Montserrat, sans-serif",
      bodyFont: "Inter, sans-serif",
      headingScale: 1.1,
      bodyScale: 1.0,
      letterSpacing: "-0.02em",
    },
    buttons: {
      borderRadius: 9999,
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
      name: "Homepage",
      type: "home",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: { text: "MEGA SALE: UP TO 40% OFF TOP ELECTRONICS & GEAR // EXPRESS DISPATCH IN 24 HOURS" }, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "left", isSticky: true }, blocks: [] },
        {
          id: "sec-hero",
          type: "hero-split",
          settings: {
            eyebrow: "NEXT-GEN HARDWARE & APPAREL",
            heading: "Built For Speed. Tuned For Performance.",
            subheading: "Browse hundreds of genuine accessories, gear, and high-performance hardware with instant local delivery.",
            desktopImage: "https://images.unsplash.com/photo-1526738549149-8e07eca6c147?q=80&w=1200&auto=format&fit=crop",
            primaryCtaText: "Explore Deals",
            primaryCtaLink: "#catalog",
          },
          blocks: [],
        },
        { id: "sec-depts", type: "shop-departments", settings: { title: "Shop By Department", subtitle: "Explore high-density inventory across our top product categories." }, blocks: [] },
        { id: "sec-feat-col", type: "featured-collection", settings: { title: "Fast-Moving Best Sellers", limit: 6 }, blocks: [] },
        { id: "sec-spotlight", type: "product-spotlight", settings: { title: "Deal of The Week" }, blocks: [] },
        { id: "sec-trust", type: "trust-features-strip", settings: {}, blocks: [] },
        { id: "sec-newsletter", type: "newsletter-signup", settings: { heading: "Instant Price Drop Alerts", subheading: "Never miss a flash discount or restock notification." }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: { aboutText: "Nationwide high-volume retail destination offering authentic technology and equipment with 100% genuine warranties." }, blocks: [] },
      ],
    },
    shop: {
      id: "shop",
      name: "Shop Hub",
      type: "shop",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-shop-hdr", type: "shop-hub-header", settings: { title: "All Departments" }, blocks: [] },
        { id: "sec-depts", type: "shop-departments", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    products: {
      id: "products",
      name: "All Products (Catalog)",
      type: "products",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-catalog", type: "catalog-browse", settings: { title: "Full Inventory Index", perPage: 16 }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "product-default": {
      id: "product-default",
      name: "Product Detail",
      type: "product",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-prod-main", type: "product-main", settings: { galleryLayout: "grid" }, blocks: [] },
        { id: "sec-recs", type: "product-recommendations", settings: { title: "Frequently Bought Together", limit: 4 }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "collection-default": {
      id: "collection-default",
      name: "Category / Collection",
      type: "collection",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-col-hero", type: "collection-hero", settings: { showImage: true }, blocks: [] },
        { id: "sec-col-grid", type: "collection-grid", settings: { columns: "4" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    cart: {
      id: "cart",
      name: "Shopping Cart",
      type: "cart",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-cart-page", type: "cart-page-main", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    contact: {
      id: "contact",
      name: "Contact & Concierge",
      type: "contact",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-contact", type: "contact-form-main", settings: { title: "Customer Care & Order Tracking" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    search: {
      id: "search",
      name: "Search Catalog",
      type: "search",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-search", type: "search-page-main", settings: { title: "Instant Catalog Search" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    page: {
      id: "page",
      name: "CMS / Policy Content",
      type: "page",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-page-content", type: "rich-text-page", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "new-drops": {
      id: "new-drops",
      name: "New Drops (30 Days)",
      type: "new-drops",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-drops-hero", type: "collection-hero", settings: { showImage: true }, blocks: [] },
        { id: "sec-col-grid", type: "collection-grid", settings: { columns: "4" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
  },
};

export const THEME_VELOCITY: ThemeDefinition = {
  id: "theme_velocity",
  slug: "velocity",
  name: "Velocity Superstore",
  version: "2.1.0",
  developer: "Axes Hub Commerce Systems",
  description: "Engineered for deep catalogs, electronic mega-menus, high-density product grids, speed badges, and lightning-fast search.",
  thumbnail: "https://images.unsplash.com/photo-1526738549149-8e07eca6c147?q=80&w=800&auto=format&fit=crop",
  capabilities: STANDARD_CAPABILITIES,
  presets: [VELOCITY_PRESET],
  defaultPresetId: "velocity_default",
};

// ─────────────────────────────────────────────────────────────
// 4. THEME 4: MAISON BOTANIQUE (Artisanal Organic Living)
// ─────────────────────────────────────────────────────────────
const MAISON_PRESET: ThemePreset = {
  id: "maison_default",
  name: "Maison Botanique",
  description: "Warm organic storefront tailored for apothecary, sustainable living, wellness, and conscious living with terracotta & olive accents.",
  thumbnail: "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?q=80&w=800&auto=format&fit=crop",
  globalSettings: createGlobalSettings({
    colors: {
      primary: "#283618",
      background: "#fdfbf7",
      surface: "#f6f3e6",
      text: "#283618",
      mutedText: "#606c38",
      border: "#e6e1cd",
      accent: "#bc6c25",
      saleBadge: "#bc6c25",
      success: "#283618",
    },
    typography: {
      headingFont: "Syne, sans-serif",
      bodyFont: "Outfit, sans-serif",
      headingScale: 1.1,
      bodyScale: 1.0,
      letterSpacing: "0.01em",
    },
    buttons: {
      borderRadius: 12,
      style: "filled",
      textTransform: "capitalize",
    },
    productCards: {
      aspectRatio: "4:5",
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
      name: "Homepage",
      type: "home",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: { text: "100% NATURAL BOTANICAL SOURCING // CERTIFIED CRUELTY FREE & SUSTAINABLY PACKAGED" }, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "center", isSticky: true }, blocks: [] },
        {
          id: "sec-hero",
          type: "hero-split",
          settings: {
            eyebrow: "ORGANIC APOTHECARY & LIVING",
            heading: "Nourishment Rooted In Earth",
            subheading: "Small-batch restorative botanicals, pure carrier oils, and organic living essentials made without synthetics.",
            desktopImage: "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?q=80&w=1200&auto=format&fit=crop",
            primaryCtaText: "Explore Botanicals",
            primaryCtaLink: "#catalog",
            secondaryCtaText: "Our Philosophy →",
            secondaryCtaLink: "/pages/about",
          },
          blocks: [],
        },
        { id: "sec-depts", type: "shop-departments", settings: { title: "Botanical Rituals", subtitle: "Select your daily restoration regimen." }, blocks: [] },
        { id: "sec-feat-col", type: "featured-collection", settings: { title: "Harvest Favorites", limit: 4 }, blocks: [] },
        {
          id: "sec-editorial",
          type: "image-with-text",
          settings: {
            heading: "Zero Synthetics. 100% Transparent.",
            bodyText: "Every formula contains active cold-pressed botanicals, zero parabens, zero fillers. Good for your skin, gentle on the planet.",
            imageUrl: "https://images.unsplash.com/photo-1556228720-195a672e8a03?q=80&w=800&auto=format&fit=crop",
            imagePosition: "right",
            ctaText: "Read Ingredient Standards",
            ctaLink: "/pages/ingredients",
          },
          blocks: [],
        },
        { id: "sec-trust", type: "trust-features-strip", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: { aboutText: "Conscious apothecary and homeware crafted with reverence for natural flora and holistic health." }, blocks: [] },
      ],
    },
    shop: {
      id: "shop",
      name: "Shop Hub",
      type: "shop",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "center" }, blocks: [] },
        { id: "sec-shop-hdr", type: "shop-hub-header", settings: { title: "Botanical Formulary" }, blocks: [] },
        { id: "sec-depts", type: "shop-departments", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    products: {
      id: "products",
      name: "All Products (Catalog)",
      type: "products",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "center" }, blocks: [] },
        { id: "sec-catalog", type: "catalog-browse", settings: { title: "All Formulations", perPage: 12 }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "product-default": {
      id: "product-default",
      name: "Product Detail",
      type: "product",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "center" }, blocks: [] },
        { id: "sec-prod-main", type: "product-main", settings: { galleryLayout: "grid" }, blocks: [] },
        { id: "sec-recs", type: "product-recommendations", settings: { title: "Complete The Ritual", limit: 3 }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "collection-default": {
      id: "collection-default",
      name: "Category / Collection",
      type: "collection",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "center" }, blocks: [] },
        { id: "sec-col-hero", type: "collection-hero", settings: { showImage: true }, blocks: [] },
        { id: "sec-col-grid", type: "collection-grid", settings: { columns: "3" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    cart: {
      id: "cart",
      name: "Shopping Cart",
      type: "cart",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "center" }, blocks: [] },
        { id: "sec-cart-page", type: "cart-page-main", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    contact: {
      id: "contact",
      name: "Contact & Concierge",
      type: "contact",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "center" }, blocks: [] },
        { id: "sec-contact", type: "contact-form-main", settings: { title: "Get in Touch With Our Herbalist Team" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    search: {
      id: "search",
      name: "Search Catalog",
      type: "search",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "center" }, blocks: [] },
        { id: "sec-search", type: "search-page-main", settings: { title: "Search Botanicals" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    page: {
      id: "page",
      name: "CMS / Policy Content",
      type: "page",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "center" }, blocks: [] },
        { id: "sec-page-content", type: "rich-text-page", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "new-drops": {
      id: "new-drops",
      name: "New Drops (30 Days)",
      type: "new-drops",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "center" }, blocks: [] },
        { id: "sec-drops-hero", type: "collection-hero", settings: { showImage: true }, blocks: [] },
        { id: "sec-col-grid", type: "collection-grid", settings: { columns: "3" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
  },
};

export const THEME_MAISON: ThemeDefinition = {
  id: "theme_maison",
  slug: "maison",
  name: "Maison Botanique",
  version: "2.1.0",
  developer: "Axes Hub Commerce Systems",
  description: "Warm organic storefront tailored for apothecary, sustainable living, wellness, and conscious living with terracotta & olive accents.",
  thumbnail: "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?q=80&w=800&auto=format&fit=crop",
  capabilities: STANDARD_CAPABILITIES,
  presets: [MAISON_PRESET],
  defaultPresetId: "maison_default",
};

// ─────────────────────────────────────────────────────────────
// 5. THEME 5: CYBERCRAFT MIDNIGHT (Brutalist Streetwear & Midnight Drops)
// ─────────────────────────────────────────────────────────────
const CYBERCRAFT_PRESET: ThemePreset = {
  id: "cybercraft_default",
  name: "CyberCraft Midnight",
  description: "Pitch-black darkroom aesthetic built for hype streetwear, midnight limited drops, technical apparel, and neon high-contrast accents.",
  thumbnail: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?q=80&w=800&auto=format&fit=crop",
  globalSettings: createGlobalSettings({
    colors: {
      primary: "#0a0a0c",
      background: "#0a0a0c",
      surface: "#141418",
      text: "#f4f4f5",
      mutedText: "#a1a1aa",
      border: "#27272a",
      accent: "#a3e635",
      saleBadge: "#ef4444",
      success: "#a3e635",
    },
    typography: {
      headingFont: "Syne, sans-serif",
      bodyFont: "JetBrains Mono, monospace",
      headingScale: 1.15,
      bodyScale: 0.95,
      letterSpacing: "0.05em",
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
      showSwatches: true,
      titleLines: 2,
    },
  }),
  templates: {
    home: {
      id: "home",
      name: "Homepage",
      type: "home",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: { text: "SYSTEM_DROP_04 // ONLINE NOW // LIMITED 150 UNITS WORLDWIDE // NO RESTOCKS" }, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "left", isSticky: true }, blocks: [] },
        {
          id: "sec-hero",
          type: "hero-full-bleed",
          settings: {
            eyebrow: "SPEC_04 // TECHNICAL APPAREL",
            heading: "Engineered For The Concrete Grid",
            subheading: "Heavyweight 480GSM loopback cotton, Fidlock magnetic closures, and storm-proof bonded seams.",
            desktopImage: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?q=80&w=1600&auto=format&fit=crop",
            primaryCtaText: "Access Drop",
            primaryCtaLink: "#catalog",
            secondaryCtaText: "Archived Releases →",
            secondaryCtaLink: "/new-drops",
          },
          blocks: [],
        },
        { id: "sec-feat-col", type: "featured-collection", settings: { title: "Live Release Catalog", limit: 4 }, blocks: [] },
        { id: "sec-depts", type: "shop-departments", settings: { title: "Gear Sectors", subtitle: "Industrial silhouettes sorted by operational utility." }, blocks: [] },
        { id: "sec-spotlight", type: "product-spotlight", settings: { title: "Hero Tactical Piece" }, blocks: [] },
        { id: "sec-trust", type: "trust-features-strip", settings: {}, blocks: [] },
        { id: "sec-newsletter", type: "newsletter-signup", settings: { heading: "Drop Notification Relay", subheading: "Enter your contact frequency for priority cryptographic release codes." }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: { aboutText: "Brutalist technical garments engineered for modern urban survival and limited rotation." }, blocks: [] },
      ],
    },
    shop: {
      id: "shop",
      name: "Shop Hub",
      type: "shop",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-shop-hdr", type: "shop-hub-header", settings: { title: "Hardware Sectors" }, blocks: [] },
        { id: "sec-depts", type: "shop-departments", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    products: {
      id: "products",
      name: "All Products (Catalog)",
      type: "products",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-catalog", type: "catalog-browse", settings: { title: "Archival Registry", perPage: 12 }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "product-default": {
      id: "product-default",
      name: "Product Detail",
      type: "product",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-prod-main", type: "product-main", settings: { galleryLayout: "stacked" }, blocks: [] },
        { id: "sec-recs", type: "product-recommendations", settings: { title: "System Pairings", limit: 3 }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "collection-default": {
      id: "collection-default",
      name: "Category / Collection",
      type: "collection",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-col-hero", type: "collection-hero", settings: { showImage: true }, blocks: [] },
        { id: "sec-col-grid", type: "collection-grid", settings: { columns: "4" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    cart: {
      id: "cart",
      name: "Shopping Cart",
      type: "cart",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-cart-page", type: "cart-page-main", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    contact: {
      id: "contact",
      name: "Contact & Concierge",
      type: "contact",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-contact", type: "contact-form-main", settings: { title: "Comms Terminal" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    search: {
      id: "search",
      name: "Search Catalog",
      type: "search",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-search", type: "search-page-main", settings: { title: "Search Terminal" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    page: {
      id: "page",
      name: "CMS / Policy Content",
      type: "page",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-page-content", type: "rich-text-page", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "new-drops": {
      id: "new-drops",
      name: "New Drops (30 Days)",
      type: "new-drops",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-drops-hero", type: "collection-hero", settings: { showImage: true }, blocks: [] },
        { id: "sec-col-grid", type: "collection-grid", settings: { columns: "4" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
  },
};

export const THEME_CYBERCRAFT: ThemeDefinition = {
  id: "theme_cybercraft",
  slug: "cybercraft",
  name: "CyberCraft Midnight",
  version: "2.1.0",
  developer: "Axes Hub Commerce Systems",
  description: "Pitch-black darkroom aesthetic built for hype streetwear, midnight limited drops, technical apparel, and neon high-contrast accents.",
  thumbnail: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?q=80&w=800&auto=format&fit=crop",
  capabilities: STANDARD_CAPABILITIES,
  presets: [CYBERCRAFT_PRESET],
  defaultPresetId: "cybercraft_default",
};

// ─────────────────────────────────────────────────────────────
// 6. THEME 6: ZED PRO (STAR PRO - Axes Pro Circular Engine)
// ─────────────────────────────────────────────────────────────
const ZED_PRO_PRESET: ThemePreset = {
  id: "zed_pro_default",
  name: "Zed Pro Studio",
  description: "High-fashion interactive circular engine crafted by Axes Hub Creative Engineering. Features dynamic rotational inertia, front/back garment flip, right-anchored preview card, slide-over obsidian drawer, and view switching between Circle, ROW, Grid, and Store modes.",
  thumbnail: "/img/themes/zed-pro-thumb.jpg",
  globalSettings: createGlobalSettings({
    brand: {
      name: "Axes Hub Boutique",
      tagline: "Architectural Streetwear & Limited Studio Capsules",
    },
    colors: {
      primary: "#141414",
      background: "#F4F3F0",
      surface: "#141414",
      text: "#000000",
      mutedText: "#737373",
      border: "#E5E2DC",
      accent: "#141414",
      saleBadge: "#141414",
      success: "#16a34a",
    },
    typography: {
      headingFont: "Inter, sans-serif",
      bodyFont: "Inter, sans-serif",
      headingScale: 1.0,
      bodyScale: 1.0,
      letterSpacing: "-0.01em",
    },
    layout: {
      maxContentWidth: 1440,
      sectionSpacing: 0,
      cardGap: 24,
      containerPadding: 32,
    },
    buttons: {
      borderRadius: 9999,
      style: "pill",
      textTransform: "none",
    },
    productCards: {
      aspectRatio: "1:1",
      showSecondImageOnHover: true,
      showQuickAdd: true,
      showBadges: true,
      showSwatches: true,
      titleLines: 1,
    },
  }),
  templates: {
    home: {
      id: "home",
      name: "Homepage (Interactive Circle)",
      type: "home",
      sections: [
        {
          id: "sec-zp-engine",
          type: "zed-pro-engine",
          settings: {
            defaultView: "Circle",
            brandTitle: "Axes Hub Boutique",
            shippingNotice: "Due to high demand please allow 7 weeks for your order to arrive.",
          },
          blocks: [],
        },
      ],
    },
    shop: {
      id: "shop",
      name: "Shop Hub (Editorial Showcase)",
      type: "shop",
      sections: [
        {
          id: "sec-zp-engine",
          type: "zed-pro-engine",
          settings: {
            defaultView: "Store",
            brandTitle: "Axes Hub Boutique",
          },
          blocks: [],
        },
      ],
    },
    products: {
      id: "products",
      name: "All Products (Minimalist Grid)",
      type: "products",
      sections: [
        {
          id: "sec-zp-engine",
          type: "zed-pro-engine",
          settings: {
            defaultView: "Grid",
            brandTitle: "Axes Hub Boutique",
          },
          blocks: [],
        },
      ],
    },
    "product-default": {
      id: "product-default",
      name: "Product Detail (Obsidian Drawer)",
      type: "product",
      sections: [
        {
          id: "sec-zp-engine",
          type: "zed-pro-engine",
          settings: {
            defaultView: "Circle",
            brandTitle: "Axes Hub Boutique",
          },
          blocks: [],
        },
      ],
    },
    "collection-default": {
      id: "collection-default",
      name: "Category / Collection (ROW Arc)",
      type: "collection",
      sections: [
        {
          id: "sec-zp-engine",
          type: "zed-pro-engine",
          settings: {
            defaultView: "ROW -",
            brandTitle: "Axes Hub Boutique",
          },
          blocks: [],
        },
      ],
    },
    cart: {
      id: "cart",
      name: "Cart Overview",
      type: "cart",
      sections: [
        {
          id: "sec-zp-engine",
          type: "zed-pro-engine",
          settings: {
            defaultView: "Circle",
            brandTitle: "Axes Hub Boutique",
          },
          blocks: [],
        },
      ],
    },
  },
};

export const THEME_ZED_PRO: ThemeDefinition = {
  id: "theme_zed_pro",
  slug: "zed-pro",
  name: "Zed Pro",
  version: "1.0.0",
  developer: "Axes Hub Creative Engineering",
  description: "Flagship Star Pro high-fashion interactive circular engine crafted by Axes Hub Creative Engineering. Features dynamic rotational inertia, front/back garment flip, right-anchored preview card, slide-over obsidian drawer, and seamless view switching between Circle, ROW, Grid, and Store modes.",
  thumbnail: "/img/themes/zed-pro-thumb.jpg",
  badge: "STAR PRO",
  isPro: true,
  isStar: true,
  capabilities: STANDARD_CAPABILITIES,
  presets: [ZED_PRO_PRESET],
  defaultPresetId: "zed_pro_default",
};

// ─────────────────────────────────────────────────────────────
// 6. THEME 6: SURGE DROPSHIP (Yellow High-Contrast Curated Dropshipping)
// ─────────────────────────────────────────────────────────────
const SURGE_PRESET: ThemePreset = {
  id: "surge_default",
  name: "Surge Dropship",
  description: "Ultra-clean, yellow high-contrast dropshipping powerhouse. Curated catalog architecture, no AI fluff, premium Syne/DM Sans typography, full-width responsive layout engineered for maximum conversion on a dropshipping store.",
  thumbnail: "https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?q=80&w=800&auto=format&fit=crop",
  globalSettings: createGlobalSettings({
    brand: {
      name: "ZedDrop",
      tagline: "Curated. Fast. Direct.",
    },
    colors: {
      primary: "#FACC15",
      background: "#FACC15",
      surface: "#FFFFFF",
      text: "#09090B",
      mutedText: "#3F3F46",
      border: "#09090B",
      accent: "#09090B",
      saleBadge: "#EF4444",
      success: "#16A34A",
    },
    typography: {
      headingFont: "Syne, sans-serif",
      bodyFont: "DM Sans, sans-serif",
      headingScale: 1.15,
      bodyScale: 1.0,
      letterSpacing: "-0.01em",
    },
    layout: {
      maxContentWidth: 1440,
      sectionSpacing: 80,
      cardGap: 20,
      containerPadding: 32,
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
      showSwatches: true,
      titleLines: 2,
    },
  }),
  templates: {
    home: {
      id: "home",
      name: "Homepage",
      type: "home",
      sections: [
        {
          id: "sec-ann",
          type: "announcement-bar",
          settings: {
            text: "FREE SHIPPING ON ORDERS OVER PKR 2,500 // CASH ON DELIVERY NATIONWIDE // 7-DAY EASY RETURNS",
            bgColor: "#09090B",
            textColor: "#FACC15",
          },
          blocks: [],
        },
        {
          id: "sec-hdr",
          type: "main-header",
          settings: { layout: "left", isSticky: true, enableSearch: true, enableCartDrawer: true },
          blocks: [],
        },
        {
          id: "sec-hero",
          type: "hero-full-bleed",
          settings: {
            eyebrow: "CURATED DROPSHIP CATALOG — 2026",
            heading: "Everything You Need, Delivered Fast.",
            subheading: "300+ premium products across 20 categories. Sourced globally, delivered locally. COD available nationwide.",
            desktopImage: "https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?q=80&w=1600&auto=format&fit=crop",
            primaryCtaText: "Shop All Products",
            primaryCtaLink: "/products",
            secondaryCtaText: "Browse Categories →",
            secondaryCtaLink: "/shop",
            overlayStrength: 40,
          },
          blocks: [],
        },
        {
          id: "sec-depts",
          type: "shop-departments",
          settings: {
            title: "Browse Categories",
            subtitle: "20 curated departments. Thousands of products.",
          },
          blocks: [],
        },
        {
          id: "sec-feat-col",
          type: "featured-collection",
          settings: {
            heading: "Trending This Week",
            subheading: "Fast-moving products across all departments — always in stock.",
            productLimit: 8,
            columnsDesktop: "4",
            showQuickAdd: true,
            showSaleBadges: true,
          },
          blocks: [],
        },
        {
          id: "sec-editorial-split",
          type: "image-with-text",
          settings: {
            heading: "Nationwide COD Delivery",
            bodyText: "Every order ships within 24 hours. Cash on delivery available at checkout — no card required. Track your order in real time.",
            imageUrl: "https://images.unsplash.com/photo-1524758631624-e2822e304c36?q=80&w=800&auto=format&fit=crop",
            imagePosition: "right",
            ctaText: "See All Products",
            ctaLink: "/products",
          },
          blocks: [],
        },
        {
          id: "sec-spotlight",
          type: "product-spotlight",
          settings: { badge: "DEAL OF THE WEEK", title: "Most Wanted Item" },
          blocks: [],
        },
        {
          id: "sec-trust",
          type: "trust-features-strip",
          settings: {},
          blocks: [],
        },
        {
          id: "sec-reviews",
          type: "testimonials-grid",
          settings: {
            title: "Trusted By Thousands",
            subtitle: "Real orders. Real customers. Real reviews.",
          },
          blocks: [
            { id: "rev-1", type: "review-card", settings: { clientName: "Sara Nawaz", location: "Lahore", rating: 5, quote: "Super fast delivery and product quality exceeded my expectations. Will order again!" } },
            { id: "rev-2", type: "review-card", settings: { clientName: "Usman Riaz", location: "Karachi", rating: 5, quote: "Cash on delivery made it so easy. Got my order in 2 days. Genuine product." } },
            { id: "rev-3", type: "review-card", settings: { clientName: "Fatima Javed", location: "Islamabad", rating: 5, quote: "Largest selection I've found in one place. Great packaging and tracking updates." } },
          ],
        },
        {
          id: "sec-newsletter",
          type: "newsletter-signup",
          settings: {
            heading: "Get Exclusive Deals First",
            subheading: "Join 50,000+ shoppers. Get early access to flash sales and restocks.",
          },
          blocks: [],
        },
        {
          id: "sec-footer",
          type: "site-footer",
          settings: {
            aboutText: "ZedDrop is a curated multi-category dropshipping store delivering premium products nationwide with COD, real-time tracking, and zero-hassle returns.",
          },
          blocks: [],
        },
      ],
    },
    shop: {
      id: "shop",
      name: "Shop Hub",
      type: "shop",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: { text: "FREE SHIPPING OVER PKR 2,500 // COD AVAILABLE", bgColor: "#09090B", textColor: "#FACC15" }, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "left", isSticky: true }, blocks: [] },
        { id: "sec-shop-hdr", type: "shop-hub-header", settings: { title: "All Departments", subtitle: "20 curated categories. Shop everything in one place." }, blocks: [] },
        { id: "sec-depts", type: "shop-departments", settings: {}, blocks: [] },
        { id: "sec-trust", type: "trust-features-strip", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    products: {
      id: "products",
      name: "All Products (Catalog)",
      type: "products",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: { text: "FREE SHIPPING OVER PKR 2,500 // COD AVAILABLE", bgColor: "#09090B", textColor: "#FACC15" }, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "left", isSticky: true }, blocks: [] },
        { id: "sec-catalog", type: "catalog-browse", settings: { title: "Full Catalog", perPage: 16 }, blocks: [] },
        { id: "sec-trust", type: "trust-features-strip", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "product-default": {
      id: "product-default",
      name: "Product Detail",
      type: "product",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: { text: "COD AVAILABLE // FREE RETURNS WITHIN 7 DAYS", bgColor: "#09090B", textColor: "#FACC15" }, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "left", isSticky: true }, blocks: [] },
        { id: "sec-prod-main", type: "product-main", settings: { galleryLayout: "grid" }, blocks: [] },
        { id: "sec-recs", type: "product-recommendations", settings: { title: "You May Also Like", limit: 4 }, blocks: [] },
        { id: "sec-trust", type: "trust-features-strip", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "collection-default": {
      id: "collection-default",
      name: "Category / Collection",
      type: "collection",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: { text: "FREE SHIPPING OVER PKR 2,500 // COD AVAILABLE", bgColor: "#09090B", textColor: "#FACC15" }, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "left", isSticky: true }, blocks: [] },
        { id: "sec-col-hero", type: "collection-hero", settings: { showImage: true }, blocks: [] },
        { id: "sec-col-grid", type: "collection-grid", settings: { columns: "4" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    cart: {
      id: "cart",
      name: "Shopping Cart",
      type: "cart",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: { text: "FREE SHIPPING OVER PKR 2,500 // COD AVAILABLE", bgColor: "#09090B", textColor: "#FACC15" }, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "left", isSticky: true }, blocks: [] },
        { id: "sec-cart-page", type: "cart-page-main", settings: { enableOrderNotes: true }, blocks: [] },
        { id: "sec-trust", type: "trust-features-strip", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    contact: {
      id: "contact",
      name: "Contact",
      type: "contact",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: { bgColor: "#09090B", textColor: "#FACC15" }, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "left", isSticky: true }, blocks: [] },
        { id: "sec-contact", type: "contact-form-main", settings: { title: "Contact Support", subtitle: "Questions about your order? We respond within 2 hours on WhatsApp." }, blocks: [] },
        { id: "sec-faq", type: "faq-accordion", settings: { title: "Frequently Asked Questions" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    search: {
      id: "search",
      name: "Search Catalog",
      type: "search",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: { bgColor: "#09090B", textColor: "#FACC15" }, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "left", isSticky: true }, blocks: [] },
        { id: "sec-search", type: "search-page-main", settings: { title: "Search Products", placeholder: "Search 300+ products across all categories..." }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    page: {
      id: "page",
      name: "CMS Page",
      type: "page",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: { bgColor: "#09090B", textColor: "#FACC15" }, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "left", isSticky: true }, blocks: [] },
        { id: "sec-page-content", type: "rich-text-page", settings: { showLastUpdated: true }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
    "new-drops": {
      id: "new-drops",
      name: "New Arrivals",
      type: "new-drops",
      sections: [
        { id: "sec-ann", type: "announcement-bar", settings: { text: "NEW ARRIVALS DROPPING WEEKLY // FREE SHIPPING ON ALL NEW ITEMS", bgColor: "#09090B", textColor: "#FACC15" }, blocks: [] },
        { id: "sec-hdr", type: "main-header", settings: { layout: "left", isSticky: true }, blocks: [] },
        {
          id: "sec-drops-hero",
          type: "collection-hero",
          settings: {
            showImage: true,
            eyebrow: "FRESH INVENTORY",
            title: "New Arrivals",
            subtitle: "The latest additions to our catalog — new products added weekly from our global suppliers.",
          },
          blocks: [],
        },
        { id: "sec-col-grid", type: "collection-grid", settings: { columns: "4" }, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    },
  },
};

export const THEME_SURGE: ThemeDefinition = {
  id: "theme_surge",
  slug: "surge",
  name: "Surge Dropship",
  version: "1.0.0",
  developer: "Axes Hub Commerce Systems",
  description: "Ultra-clean yellow high-contrast dropshipping powerhouse. Zero AI design, premium Syne/DM Sans typography, full-width responsive layout with 20+ section types engineered for maximum conversion.",
  thumbnail: "https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?q=80&w=800&auto=format&fit=crop",
  capabilities: STANDARD_CAPABILITIES,
  presets: [SURGE_PRESET],
  defaultPresetId: "surge_default",
  badge: "DROPSHIP",
};

// ─────────────────────────────────────────────────────────────
// MASTER LIST OF PRODUCTION FLAGSHIP THEMES
// ─────────────────────────────────────────────────────────────
export const AVAILABLE_THEMES: ThemeDefinition[] = [
  THEME_ZED_PRO,
  THEME_SURGE,
  THEME_HORIZON,
  THEME_PRESTIGE,
  THEME_VELOCITY,
  THEME_MAISON,
  THEME_CYBERCRAFT,
];

// Helper to look up any theme or preset by id or slug
export function findThemeAndPreset(idOrSlug: string): { theme: ThemeDefinition; preset: ThemePreset } {
  // 1. Try finding by theme id or slug
  const matchedTheme = AVAILABLE_THEMES.find(
    (t) => t.id === idOrSlug || t.slug === idOrSlug
  );
  if (matchedTheme) {
    const preset = matchedTheme.presets.find((p) => p.id === matchedTheme.defaultPresetId) || matchedTheme.presets[0];
    return { theme: matchedTheme, preset };
  }

  // 2. Try finding by preset id
  for (const theme of AVAILABLE_THEMES) {
    const p = theme.presets.find((pr) => pr.id === idOrSlug);
    if (p) return { theme, preset: p };
  }

  // 3. Fallback to Horizon DTC default
  return { theme: THEME_HORIZON, preset: HORIZON_PRESET };
}
