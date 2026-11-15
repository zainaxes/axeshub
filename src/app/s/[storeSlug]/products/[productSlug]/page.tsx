import { createStorefrontClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { getStoreThemeDocument } from "@/lib/theme-engine/storage";
import { loadStoreCommerceContext } from "@/lib/theme-engine/bindings";
import { APPIFY_TEMPLATES } from "@/lib/theme-engine/themes";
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

  // 2. Load theme document and targeted commerce context
  const [{ doc: themeDoc }, commerce] = await Promise.all([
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

  // 4. Resolve product template with resilient Appify fallback
  const productTemplate =
    themeDoc?.published?.templates?.["product"] ||
    APPIFY_TEMPLATES.product;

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
