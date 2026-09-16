import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";
import type { PublicProduct, PublicProductImage, PublicProductVariant, PublicCategory } from "@/lib/types";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { resolvePublicImageUrl } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  props: { params: Promise<{ store: string; slug: string }> }
) {
  const { store: storeSlug, slug: productSlug } = await props.params;

  // Rate limit: 60 requests per minute per IP
  const rateCheck = checkRateLimit(getClientIp(_req), 60);
  if (!rateCheck.allowed) return rateCheck.response;

  const supabase = createAdminClient();

  // Resolve store
  const { data: store } = await supabase
    .from("stores")
    .select("id")
    .eq("slug", storeSlug)
    .single();

  if (!store) {
    return NextResponse.json({ error: "Store not found" }, { status: 404 });
  }

  // Fetch product â€” only published
  const { data: product, error } = await supabase
    .from("products")
    .select(
      "id, name, slug, description, price, sale_price, stock_quantity, stock_tracking_enabled, status, product_images(id, storage_path, alt_text, sort_order), product_variants(id, name, stock_quantity), categories(id, name, slug, sort_order)"
    )
    .eq("store_id", store.id)
    .eq("slug", productSlug)
    .eq("status", "published")
    .single();

  if (error || !product) {
    return NextResponse.json(
      { error: "Product not found" },
      { status: 404 }
    );
  }

  // Transform
  const imgs = (product.product_images as { id: string; storage_path: string; alt_text: string | null; sort_order: number }[] | null) ?? [];
  const sortedImgs = [...imgs].sort((a, b) => a.sort_order - b.sort_order);

  const images: PublicProductImage[] = sortedImgs.map((img) => ({
    id: img.id,
    url: resolvePublicImageUrl(img.storage_path, supabase),
    altText: img.alt_text,
    sortOrder: img.sort_order,
  }));

  const variants: PublicProductVariant[] = (
    (product.product_variants as { id: string; name: string; stock_quantity: number }[] | null) ?? []
  ).map((v) => ({
    id: v.id,
    name: v.name,
    stock: v.stock_quantity,
  }));

  const cat = product.categories as unknown as { id: string; name: string; slug: string; sort_order: number } | null;
  const category: PublicCategory | null = cat
    ? { id: cat.id, name: cat.name, slug: cat.slug, sortOrder: cat.sort_order }
    : null;

  const totalStock =
    product.stock_tracking_enabled === false
      ? 9999
      : variants.length > 0
      ? variants.reduce((sum, v) => sum + v.stock, 0)
      : product.stock_quantity;

  const isHero = Boolean(
    (category && ["new-arrivals", "hero", "featured"].includes(category.slug.toLowerCase())) ||
    (product.description && product.description.toLowerCase().includes("[hero]")) ||
    (product as any).is_hero_featured
  );

  const publicProduct: PublicProduct = {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    price: Number(product.price),
    salePrice: product.sale_price ? Number(product.sale_price) : null,
    stock: totalStock,
    status: product.status,
    isHero,
    images,
    variants,
    category,
  };

  return NextResponse.json(
    { data: publicProduct },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
      },
    }
  );
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}



