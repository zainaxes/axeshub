import { SupabaseClient } from "@supabase/supabase-js";
import { APPIFY_TEMPLATES } from "@/lib/theme-engine/themes";

export interface DefaultAppifyPageDefinition {
  pageName: string;
  pageSlug: string;
  pageType: string;
  isSystem: boolean;
  isRequired: boolean;
  isEnabled: boolean;
  showInNavigation: boolean;
  navLocation: "main" | "footer" | "both" | "none";
  sortOrder: number;
  seoTitle: string;
  seoDescription: string;
  html?: string;
  css?: string;
}

export const APPIFY_DEFAULT_PAGES: DefaultAppifyPageDefinition[] = [
  {
    pageName: "Home",
    pageSlug: "home",
    pageType: "home",
    isSystem: true,
    isRequired: true,
    isEnabled: true,
    showInNavigation: true,
    navLocation: "main",
    sortOrder: 1,
    seoTitle: "Home — Official Store",
    seoDescription: "Discover curated modern goods, capsule collections, and timeless essentials.",
  },
  {
    pageName: "Shop",
    pageSlug: "shop",
    pageType: "shop",
    isSystem: true,
    isRequired: true,
    isEnabled: true,
    showInNavigation: true,
    navLocation: "main",
    sortOrder: 2,
    seoTitle: "Shop All Products",
    seoDescription: "Explore our complete catalog of high-grade apparel, lifestyle accessories, and daily essentials.",
  },
  {
    pageName: "Collections",
    pageSlug: "collections",
    pageType: "collection",
    isSystem: true,
    isRequired: false,
    isEnabled: true,
    showInNavigation: true,
    navLocation: "main",
    sortOrder: 3,
    seoTitle: "Featured Collections",
    seoDescription: "Explore curated capsules and departmental categories.",
  },
  {
    pageName: "Cart",
    pageSlug: "cart",
    pageType: "cart",
    isSystem: true,
    isRequired: true,
    isEnabled: true,
    showInNavigation: false,
    navLocation: "none",
    sortOrder: 4,
    seoTitle: "Shopping Cart",
    seoDescription: "Review your selected items and proceed to seamless checkout.",
  },
  {
    pageName: "Wishlist",
    pageSlug: "wishlist",
    pageType: "wishlist",
    isSystem: true,
    isRequired: false,
    isEnabled: true,
    showInNavigation: false,
    navLocation: "none",
    sortOrder: 5,
    seoTitle: "Your Saved Items",
    seoDescription: "View items saved for later purchase.",
  },
  {
    pageName: "Search",
    pageSlug: "search",
    pageType: "search",
    isSystem: true,
    isRequired: false,
    isEnabled: true,
    showInNavigation: false,
    navLocation: "none",
    sortOrder: 6,
    seoTitle: "Search Store",
    seoDescription: "Find products and collections across our entire catalog.",
  },
  {
    pageName: "About Us",
    pageSlug: "about",
    pageType: "page",
    isSystem: false,
    isRequired: false,
    isEnabled: true,
    showInNavigation: true,
    navLocation: "both",
    sortOrder: 7,
    seoTitle: "About Us",
    seoDescription: "Our vision, craftsmanship standards, and dedication to timeless product design.",
  },
  {
    pageName: "Contact",
    pageSlug: "contact",
    pageType: "contact",
    isSystem: false,
    isRequired: false,
    isEnabled: true,
    showInNavigation: true,
    navLocation: "both",
    sortOrder: 8,
    seoTitle: "Contact Support & Concierge",
    seoDescription: "Get in touch with customer care for orders, exchanges, and general inquiries.",
  },
  {
    pageName: "FAQ",
    pageSlug: "faq",
    pageType: "page",
    isSystem: false,
    isRequired: false,
    isEnabled: true,
    showInNavigation: false,
    navLocation: "footer",
    sortOrder: 9,
    seoTitle: "Frequently Asked Questions",
    seoDescription: "Answers to shipping timelines, payment options, and return procedures.",
  },
  {
    pageName: "Terms & Conditions",
    pageSlug: "terms-and-conditions",
    pageType: "page",
    isSystem: false,
    isRequired: false,
    isEnabled: true,
    showInNavigation: false,
    navLocation: "footer",
    sortOrder: 10,
    seoTitle: "Terms of Service",
    seoDescription: "Store terms of service, acceptable use, and purchase agreement policies.",
  },
  {
    pageName: "Privacy Policy",
    pageSlug: "privacy-policy",
    pageType: "page",
    isSystem: false,
    isRequired: false,
    isEnabled: true,
    showInNavigation: false,
    navLocation: "footer",
    sortOrder: 11,
    seoTitle: "Privacy Policy",
    seoDescription: "How we protect, encrypt, and handle personal shopper data.",
  },
  {
    pageName: "Refund & Returns",
    pageSlug: "refund-policy",
    pageType: "page",
    isSystem: false,
    isRequired: false,
    isEnabled: true,
    showInNavigation: false,
    navLocation: "footer",
    sortOrder: 12,
    seoTitle: "Refund & Return Policy",
    seoDescription: "30-day exchange windows, refund conditions, and return parcel guidelines.",
  },
  {
    pageName: "Shipping Policy",
    pageSlug: "shipping-policy",
    pageType: "page",
    isSystem: false,
    isRequired: false,
    isEnabled: true,
    showInNavigation: false,
    navLocation: "footer",
    sortOrder: 13,
    seoTitle: "Shipping & Delivery Policy",
    seoDescription: "Domestic dispatch times, courier tracking, and express fulfillment details.",
  },
];

/**
 * Idempotently seeds Appify's complete default pages into the database for a store.
 * If a page already exists, it is untouched; missing pages are inserted safely.
 */
export async function seedAppifyDefaultPages(
  client: SupabaseClient,
  storeId: string
): Promise<{ seededCount: number }> {
  let seededCount = 0;

  for (const def of APPIFY_DEFAULT_PAGES) {
    const { data: existing } = await client
      .from("builder_pages")
      .select("id")
      .eq("store_id", storeId)
      .eq("page_slug", def.pageSlug)
      .maybeSingle();

    if (!existing) {
      await client.from("builder_pages").insert({
        store_id: storeId,
        page_name: def.pageName,
        page_slug: def.pageSlug,
        theme_id: "appify",
        page_type: def.pageType,
        is_system: def.isSystem,
        is_required: def.isRequired,
        is_enabled: def.isEnabled,
        show_in_navigation: def.showInNavigation,
        nav_location: def.navLocation,
        sort_order: def.sortOrder,
        seo_title: def.seoTitle,
        seo_description: def.seoDescription,
        is_published: true,
        revision: 1,
        schema_version: 1,
        renderer_version: "1.0.0",
      });
      seededCount++;
    }
  }

  return { seededCount };
}
