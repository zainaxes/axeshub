import { createStorefrontClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { getStoreThemeDocument } from "@/lib/theme-engine/storage";
import { loadStoreCommerceContext } from "@/lib/theme-engine/bindings";
import { APPIFY_TEMPLATES } from "@/lib/theme-engine/themes";
import { StorefrontTemplate } from "@/components/theme-storefront/storefront-template";

export const dynamic = "force-dynamic";

interface CollectionPageProps {
  params: Promise<{
    storeSlug: string;
    collectionSlug: string;
  }>;
}

export async function generateMetadata({ params }: CollectionPageProps): Promise<Metadata> {
  const { storeSlug, collectionSlug } = await params;
  const supabase = await createStorefrontClient();

  const { data: store } = await supabase
    .from("stores")
    .select("id, name")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (!store) return { title: "Store Not Found" };

  const { data: category } = await supabase
    .from("categories")
    .select("name, description, image_url")
    .eq("store_id", store.id)
    .eq("slug", collectionSlug)
    .maybeSingle();

  const title = category?.name ? `${category.name} Collection — ${store.name}` : `Collection — ${store.name}`;
  const description = category?.description?.slice(0, 160) || `Browse the latest collection at ${store.name}.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: category?.image_url ? [{ url: category.image_url }] : [],
    },
  };
}

export default async function CollectionDetailPage({ params }: CollectionPageProps) {
  const { storeSlug, collectionSlug } = await params;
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

  // 2. Load theme document & commerce context
  const [{ doc: themeDoc }, commerce] = await Promise.all([
    getStoreThemeDocument(store.id, supabase),
    loadStoreCommerceContext(store.id, supabase),
  ]);

  // 3. Find target collection/category
  const activeCategory = commerce.categories.find(
    (c) => c.slug === collectionSlug || c.id === collectionSlug
  );

  // If no category matched, allow "all" or 404
  if (!activeCategory && collectionSlug !== "all") {
    notFound();
  }

  // 4. Resolve collection template with resilient Appify fallback
  const collectionTemplate =
    themeDoc?.published?.templates?.["collection"] ||
    APPIFY_TEMPLATES.collection;

  return (
    <StorefrontTemplate
      template={collectionTemplate}
      globalSettings={themeDoc.published.globalSettings}
      commerce={commerce}
      category={activeCategory || null}
      isEditorMode={false}
    />
  );
}
