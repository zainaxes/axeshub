import { createStorefrontClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { getStoreThemeDocument } from "@/lib/theme-engine/storage";
import { loadStoreCommerceContext } from "@/lib/theme-engine/bindings";
import { APPIFY_TEMPLATES } from "@/lib/theme-engine/themes";
import { StorefrontTemplate } from "@/components/theme-storefront/storefront-template";

export const dynamic = "force-dynamic";

interface ShopPageProps {
  params: Promise<{ storeSlug: string }>;
}

export async function generateMetadata({ params }: ShopPageProps): Promise<Metadata> {
  const { storeSlug } = await params;
  const supabase = await createStorefrontClient();

  const { data: store } = await supabase
    .from("stores")
    .select("name, slug, theme_config")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (!store) return { title: "Shop Not Found | Axes Hub" };

  return {
    title: `Shop Catalog — ${store.name || "Store"}`,
    description: `Browse curated departments and products at ${store.name || "Store"}.`,
  };
}

export default async function LiveShopPage({ params }: ShopPageProps) {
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

  const template =
    themeDoc?.published?.templates?.["shop"] ||
    APPIFY_TEMPLATES.shop;

  return (
    <StorefrontTemplate
      template={template}
      globalSettings={themeDoc.published.globalSettings}
      commerce={commerce}
      isEditorMode={false}
    />
  );
}
