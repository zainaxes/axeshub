import { createStorefrontClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { getStoreThemeDocument } from "@/lib/theme-engine/storage";
import { loadStoreCommerceContext } from "@/lib/theme-engine/bindings";
import { StorefrontTemplate } from "@/components/theme-storefront/storefront-template";

export const dynamic = "force-dynamic";

interface CartPageRouteProps {
  params: Promise<{ storeSlug: string }>;
}

export async function generateMetadata({ params }: CartPageRouteProps): Promise<Metadata> {
  const { storeSlug } = await params;
  const supabase = await createStorefrontClient();

  const { data: store } = await supabase
    .from("stores")
    .select("name, slug, theme_config")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (!store) return { title: "Cart | ZEDOT" };

  return {
    title: `Shopping Cart & Order Review — ${store.name || "Store"}`,
    description: `Review your shopping bag and proceed to doorstep Cash on Delivery at ${store.name || "Store"}.`,
  };
}

export default async function LiveCartPage({ params }: CartPageRouteProps) {
  const { storeSlug } = await params;
  const supabase = await createStorefrontClient();

  const { data: store } = await supabase
    .from("stores")
    .select("id, name, slug")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (!store) notFound();

  const [{ doc: themeDoc }, commerce] = await Promise.all([
    getStoreThemeDocument(store.id, supabase),
    loadStoreCommerceContext(store.id, supabase),
  ]);

  // Resolve cart template or fallback to cart page composition
  const template =
    themeDoc.published.templates["cart"] || {
      id: "cart-default",
      name: "Shopping Cart",
      type: "cart" as const,
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-cart-page", type: "cart-page-main", settings: {}, blocks: [] },
        { id: "sec-trust-features", type: "trust-features-strip", settings: {}, blocks: [] },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    };

  return (
    <StorefrontTemplate
      template={template}
      globalSettings={themeDoc.published.globalSettings}
      commerce={commerce}
      isEditorMode={false}
    />
  );
}
