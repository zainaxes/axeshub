import { createStorefrontClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { getStoreThemeDocument } from "@/lib/theme-engine/storage";
import { loadStoreCommerceContext } from "@/lib/theme-engine/bindings";
import { StorefrontTemplate } from "@/components/theme-storefront/storefront-template";

export const dynamic = "force-dynamic";

interface SearchPageRouteProps {
  params: Promise<{ storeSlug: string }>;
  searchParams?: Promise<{ q?: string }>;
}

export async function generateMetadata({ params }: SearchPageRouteProps): Promise<Metadata> {
  const { storeSlug } = await params;
  const supabase = await createStorefrontClient();

  const { data: store } = await supabase
    .from("stores")
    .select("name, slug, theme_config")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (!store) return { title: "Search | Axes Hub" };

  return {
    title: `Search Catalog — ${store.name || "Store"}`,
    description: `Search apparel, footwear, and accessories at ${store.name || "Store"}.`,
  };
}

export default async function LiveSearchPage({ params, searchParams }: SearchPageRouteProps) {
  const { storeSlug } = await params;
  const sParams = searchParams ? await searchParams : {};
  const query = sParams.q || "";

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

  // Resolve search template or fallback to search composition
  const template =
    themeDoc.published.templates["search"] || {
      id: "search-default",
      name: "Search Catalog",
      type: "search" as const,
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-search-main", type: "search-page-main", settings: { initialQuery: query }, blocks: [] },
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
