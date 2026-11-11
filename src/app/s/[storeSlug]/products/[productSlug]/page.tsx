import { createStorefrontClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { getStoreThemeDocument } from "@/lib/theme-engine/storage";
import { loadStoreCommerceContext } from "@/lib/theme-engine/bindings";
import { VfsEngine } from "@/lib/theme-engine/vfs-engine";
import { StorefrontTemplate } from "@/components/theme-storefront/storefront-template";
import { resolvePublicImageUrl } from "@/lib/storage";

export const dynamic = "force-dynamic";

interface ProductPageProps {
  params: Promise<{
    storeSlug: string;
    productSlug: string;
  }>;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { storeSlug, productSlug } = await params;
  const supabase = await createStorefrontClient();

  // Find store and product
  const { data: store } = await supabase
    .from("stores")
    .select("id, name")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (!store) return { title: "Store Not Found" };

  const { data: product } = await supabase
    .from("products")
    .select("name, description, price, product_images(storage_path, sort_order)")
    .eq("store_id", store.id)
    .eq("slug", productSlug)
    .maybeSingle();

  if (!product) return { title: "Product Not Found" };

  const title = `${product.name} — ${store.name}`;
  const description = product.description?.slice(0, 160) || `Buy ${product.name} at ${store.name}`;
  const rawImages = (product as any).product_images || [];
  const sorted = [...rawImages].sort((a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0));
  const image = sorted[0]?.storage_path ? resolvePublicImageUrl(sorted[0].storage_path, supabase) : "";

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: image ? [{ url: image }] : [],
    },
  };
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { storeSlug, productSlug } = await params;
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

  // 2. Load theme from VFS first, with fallback to legacy storage & targeted commerce
  const [vfsAST, { doc: themeDoc }, commerce] = await Promise.all([
    VfsEngine.getTemplateAST(supabase, store.id, store.id, "product"),
    getStoreThemeDocument(store.id, supabase),
    loadStoreCommerceContext(store.id, supabase, { activeProductSlug: productSlug }),
  ]);

  // 3. Resolve target product
  const activeProduct =
    commerce.activeProduct ||
    commerce.products.find((p) => p.slug === productSlug || p.id === productSlug);

  if (!activeProduct) {
    notFound();
  }

  // 4. Resolve product template from VFS AST or theme document
  let productTemplate: any = null;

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

    productTemplate = {
      id: "product",
      name: vfsAST.name || "Product",
      type: "product",
      sections,
    };
  } else {
    productTemplate = 
      themeDoc.published.templates["product"] ||
      themeDoc.published.templates["home"];
  }

  return (
    <StorefrontTemplate
      template={productTemplate}
      globalSettings={themeDoc.published.globalSettings}
      commerce={commerce}
      product={activeProduct}
      isEditorMode={false}
    />
  );
}

