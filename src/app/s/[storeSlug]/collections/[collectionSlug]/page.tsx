import { createStorefrontClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { getStoreThemeDocument } from "@/lib/theme-engine/storage";
import { loadStoreCommerceContext } from "@/lib/theme-engine/bindings";
import { VfsEngine } from "@/lib/theme-engine/vfs-engine";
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
    .select("name, image_url")
    .eq("store_id", store.id)
    .eq("slug", collectionSlug)
    .maybeSingle();

  const title = category?.name ? `${category.name} — ${store.name}` : `Collection — ${store.name}`;
  const description = `Explore ${category?.name || "collections"} at ${store.name}`;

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

  // 2. Load theme from VFS first, with fallback to legacy storage & commerce context
  const [vfsAST, { doc: themeDoc }, commerce] = await Promise.all([
    VfsEngine.getTemplateAST(supabase, store.id, store.id, "collection"),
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

  // 4. Resolve collection template from VFS AST or theme document
  let collectionTemplate: any = null;

  if (vfsAST && vfsAST.sections && vfsAST.order && vfsAST.order.length > 0) {
    const rawSections = vfsAST.sections;
    const sections = vfsAST.order.map((secId) => {
      const sec = rawSections[secId];
      if (!sec) return null;
      const rawBlocks = sec.blocks || {};
      const blockOrder = Array.isArray(sec.block_order) ? sec.block_order : Object.keys(rawBlocks);
      const blocks = blockOrder.map((bId) => {
        const blk = Array.isArray(rawBlocks) ? rawBlocks.find((b: any) => b.id === bId) : (rawBlocks as any)[bId];
        return {
          id: bId,
          type: blk?.type || "block",
          settings: blk?.settings || {},
          disabled: Boolean(blk?.disabled),
        };
      }).filter(Boolean);

      return {
        id: secId,
        type: sec.type,
        settings: sec.settings || {},
        blocks,
        disabled: Boolean(sec.disabled),
      };
    }).filter(Boolean);

    collectionTemplate = {
      id: "collection",
      name: vfsAST.name || "Collection",
      type: "collection",
      sections,
    };
  } else {
    collectionTemplate = 
      themeDoc.published.templates["collection"] ||
      themeDoc.published.templates["home"];
  }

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

