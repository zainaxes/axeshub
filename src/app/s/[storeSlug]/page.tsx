import { createStorefrontClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { getStoreThemeDocument } from "@/lib/theme-engine/storage";
import { loadStoreCommerceContext } from "@/lib/theme-engine/bindings";
import { APPIFY_TEMPLATES } from "@/lib/theme-engine/themes";
import { StorefrontTemplate } from "@/components/theme-storefront/storefront-template";

export const dynamic = "force-dynamic";

interface StorefrontProps {
  params: Promise<{ storeSlug: string }>;
}

export async function generateMetadata({ params }: StorefrontProps): Promise<Metadata> {
  const { storeSlug } = await params;
  const supabase = await createStorefrontClient();

  const { data: store } = await supabase
    .from("stores")
    .select("name, slug, theme_config")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (!store) {
    return { title: "Store Not Found | Axes Hub" };
  }

  const brandName = store.name || "Store";
  const bio = (store.theme_config as any)?.bio || `Shop the latest collections at ${brandName}`;

  return {
    title: `${brandName} — Official Store`,
    description: bio,
    openGraph: {
      title: `${brandName} — Official Store`,
      description: bio,
    },
  };
}

export default async function LiveStorefrontPage({ params }: StorefrontProps) {
  const { storeSlug } = await params;
  const supabase = await createStorefrontClient();

  // 1. Resolve Store Slug or Custom Domain to Store ID
  let store: { id: string; name: string; slug: string; theme_config?: any } | null = null;

  const { data: storeBySlug } = await supabase
    .from("stores")
    .select("id, name, slug, theme_config")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (storeBySlug) {
    store = storeBySlug;
  } else {
    // Check if storeSlug is actually a custom domain lookup
    const { data: storeByDomain } = await supabase
      .from("stores")
      .select("id, name, slug, theme_config")
      .filter("theme_config->>custom_domain", "eq", storeSlug.toLowerCase())
      .maybeSingle();

    if (storeByDomain) {
      store = storeByDomain;
    }
  }

  if (!store) {
    notFound();
  }

  // 2. Load store theme document and commerce context
  const [{ doc: themeDoc }, commerce] = await Promise.all([
    getStoreThemeDocument(store.id, supabase),
    loadStoreCommerceContext(store.id, supabase),
  ]);

  const template =
    themeDoc?.published?.templates?.["home"] ||
    APPIFY_TEMPLATES.home;

  // 3. Render the live unified theme template
  return (
    <StorefrontTemplate
      template={template}
      globalSettings={themeDoc.published.globalSettings}
      commerce={commerce}
      isEditorMode={false}
    />
  );
}
