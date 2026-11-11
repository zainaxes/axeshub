import { createStorefrontClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { getStoreThemeDocument } from "@/lib/theme-engine/storage";
import { loadStoreCommerceContext } from "@/lib/theme-engine/bindings";
import { StorefrontTemplate } from "@/components/theme-storefront/storefront-template";

export const dynamic = "force-dynamic";

interface ProductsCatalogPageProps {
  params: Promise<{ storeSlug: string }>;
}

export async function generateMetadata({ params }: ProductsCatalogPageProps): Promise<Metadata> {
  const { storeSlug } = await params;
  const supabase = await createStorefrontClient();

  const { data: store } = await supabase
    .from("stores")
    .select("name, slug, theme_config")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (!store) return { title: "Products Not Found | Axes Hub" };

  return {
    title: `All Products Catalog — ${store.name || "Store"}`,
    description: `Browse all products and available inventory at ${store.name || "Store"}. Filter by department, price, and availability.`,
  };
}

export default async function LiveProductsCatalogPage({ params }: ProductsCatalogPageProps) {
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

  // Resolve products template or fallback to catalog composition
  const template =
    themeDoc.published.templates["products"] || {
      id: "products-default",
      name: "All Products Catalog",
      type: "products" as const,
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-catalog-grid", type: "catalog-browse", settings: {}, blocks: [] },
        { id: "sec-trust-strip", type: "trust-features-strip", settings: {}, blocks: [] },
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
