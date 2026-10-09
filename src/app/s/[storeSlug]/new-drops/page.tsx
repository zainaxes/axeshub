import { createStorefrontClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { getStoreThemeDocument } from "@/lib/theme-engine/storage";
import { loadStoreCommerceContext } from "@/lib/theme-engine/bindings";
import { StorefrontTemplate } from "@/components/theme-storefront/storefront-template";

export const dynamic = "force-dynamic";

interface NewDropsPageProps {
  params: Promise<{
    storeSlug: string;
  }>;
}

export async function generateMetadata({ params }: NewDropsPageProps): Promise<Metadata> {
  const { storeSlug } = await params;
  const supabase = await createStorefrontClient();

  const { data: store } = await supabase
    .from("stores")
    .select("name")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (!store) return { title: "Store Not Found" };

  return {
    title: `New Drops & Latest Releases — ${store.name}`,
    description: `Discover the freshest arrivals and limited edition drops available now at ${store.name}.`,
  };
}

export default async function NewDropsPage({ params }: NewDropsPageProps) {
  const { storeSlug } = await params;
  const supabase = await createStorefrontClient();

  // 1. Resolve store
  const { data: store } = await supabase
    .from("stores")
    .select("id, name, slug")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (!store) {
    notFound();
  }

  // 2. Load theme document and commerce context
  const [{ doc: themeDoc }, commerce] = await Promise.all([
    getStoreThemeDocument(store.id, supabase),
    loadStoreCommerceContext(store.id, supabase),
  ]);

  // 3. Resolve new-drops template
  const newDropsTemplate = 
    themeDoc.published.templates["new-drops"] ||
    themeDoc.published.templates["collection"] ||
    themeDoc.published.templates["home"];

  return (
    <StorefrontTemplate
      template={newDropsTemplate}
      globalSettings={themeDoc.published.globalSettings}
      commerce={commerce}
      isEditorMode={false}
    />
  );
}

