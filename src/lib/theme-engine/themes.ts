/**
 * APPIFY UNIFIED ECOMMERCE THEME DEFINITION
 * 
 * One complete, professionally designed, fully connected ecommerce theme.
 * All pages inherit this unified design system, typography, color palette,
 * header, footer, cart drawer, and responsive containers.
 */

import { ThemeDefinition, ThemePreset, GlobalThemeSettings, TemplateDefinition } from "./types";

function createAppifyGlobalSettings(overrides: Partial<GlobalThemeSettings> = {}): GlobalThemeSettings {
  return {
    brand: {
      name: "Axes Store",
      tagline: "Modern Commerce",
      ...overrides.brand,
    },
    colors: {
      primary: "#111827",
      background: "#ffffff",
      surface: "#f9fafb",
      text: "#111827",
      mutedText: "#4b5563",
      border: "#e5e7eb",
      accent: "#1e3f20",
      saleBadge: "#dc2626",
      success: "#16a34a",
      ...overrides.colors,
    },
    typography: {
      headingFont: "Plus Jakarta Sans, sans-serif",
      bodyFont: "Inter, sans-serif",
      headingScale: 1.05,
      bodyScale: 1.0,
      letterSpacing: "-0.015em",
      ...overrides.typography,
    },
    layout: {
      maxContentWidth: 1360,
      sectionSpacing: 56,
      cardGap: 24,
      containerPadding: 24,
      ...overrides.layout,
    },
    buttons: {
      borderRadius: 8,
      style: "filled",
      textTransform: "none",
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

export const APPIFY_TEMPLATES: Record<string, TemplateDefinition> = {
  home: {
    id: "home",
    name: "Homepage",
    type: "home",
    sections: [
      {
        id: "sec-announcement",
        type: "announcement-bar",
        settings: {
          text: "Complimentary Express Delivery Nationwide • Cash on Delivery & Card Available",
          showDeliveryBadge: true,
        },
        blocks: [],
      },
      {
        id: "sec-header",
        type: "main-header",
        settings: {
          layout: "left",
          isSticky: true,
          showSearch: true,
          showWishlist: true,
          showCart: true,
        },
        blocks: [],
      },
      {
        id: "sec-hero",
        type: "hero-full-bleed",
        settings: {
          eyebrow: "NEW SEASON CAPSULE",
          heading: "Engineered Essentials & Modern Living",
          subheading: "Minimalist silhouettes, durable materials, and everyday functional design.",
          desktopImage: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?q=80&w=1600&auto=format&fit=crop",
          primaryCtaText: "Shop All Products",
          primaryCtaLink: "/shop",
          secondaryCtaText: "Explore Collections",
          secondaryCtaLink: "#collections",
        },
        blocks: [],
      },
      {
        id: "sec-collections",
        type: "shop-departments",
        settings: {
          title: "Featured Collections",
          subtitle: "Browse curated departments and seasonal capsules.",
        },
        blocks: [],
      },
      {
        id: "sec-products",
        type: "featured-collection",
        settings: {
          title: "Best Sellers",
          subtitle: "Top-rated items loved by our community.",
          limit: 8,
        },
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
          title: "Customer Reviews",
          subtitle: "Verified experiences from real shoppers.",
        },
        blocks: [],
      },
      {
        id: "sec-footer",
        type: "site-footer",
        settings: {
          showNewsletter: true,
          showSocials: true,
        },
        blocks: [],
      },
    ],
  },
  shop: {
    id: "shop",
    name: "Shop Catalog",
    type: "shop",
    sections: [
      { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
      { id: "sec-catalog", type: "catalog-grid", settings: { title: "All Products", perPage: 24, showFilters: true, showSorting: true }, blocks: [] },
      { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
    ],
  },
  product: {
    id: "product",
    name: "Product Details",
    type: "product",
    sections: [
      { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
      { id: "sec-product-details", type: "product-page-main", settings: { showStockAlert: true, showStickyAddToCart: true }, blocks: [] },
      { id: "sec-related-products", type: "related-products-slider", settings: { title: "Complete The Look" }, blocks: [] },
      { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
    ],
  },
  collection: {
    id: "collection",
    name: "Collection View",
    type: "collection",
    sections: [
      { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
      { id: "sec-collection-banner", type: "collection-hero-banner", settings: {}, blocks: [] },
      { id: "sec-collection-grid", type: "collection-products-grid", settings: { perPage: 24 }, blocks: [] },
      { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
    ],
  },
  cart: {
    id: "cart",
    name: "Cart",
    type: "cart",
    sections: [
      { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
      { id: "sec-cart-page", type: "cart-page-content", settings: {}, blocks: [] },
      { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
    ],
  },
  search: {
    id: "search",
    name: "Search Results",
    type: "search",
    sections: [
      { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
      { id: "sec-search-results", type: "search-results-grid", settings: {}, blocks: [] },
      { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
    ],
  },
  page: {
    id: "page",
    name: "Standard Content Page",
    type: "page",
    sections: [
      { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
      { id: "sec-page-content", type: "rich-text-page", settings: {}, blocks: [] },
      { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
    ],
  },
};

export const APPIFY_PRESET: ThemePreset = {
  id: "appify_default",
  name: "Appify Unified",
  description: "One complete, production-grade ecommerce theme. Every page connects to the same design system, live product catalogue, cart, and shared header/footer.",
  thumbnail: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?q=80&w=800&auto=format&fit=crop",
  globalSettings: createAppifyGlobalSettings(),
  templates: APPIFY_TEMPLATES,
};

export const THEME_APPIFY: ThemeDefinition = {
  id: "appify",
  slug: "appify",
  name: "Appify",
  developer: "AxesHub Core",
  version: "1.0.0",
  description: "Unified commercial storefront architecture with shared header, footer, global typography, GrapesJS full page builder, and live product catalog bindings.",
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
  presets: [APPIFY_PRESET],
  defaultPresetId: "appify_default",
  badge: "OFFICIAL UNIFIED",
};

/**
 * Single source of truth: ONLY Appify is available across the system.
 */
export const AVAILABLE_THEMES: ThemeDefinition[] = [THEME_APPIFY];

export function findThemeAndPreset(idOrSlug: string): { theme: ThemeDefinition; preset: ThemePreset } {
  return { theme: THEME_APPIFY, preset: APPIFY_PRESET };
}
