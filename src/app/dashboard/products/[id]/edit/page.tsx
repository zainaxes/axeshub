import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { ProductControlPane } from "@/components/shopify-core-upgrade";
import { notFound, redirect } from "next/navigation";
import type { ProductImage } from "@/lib/types";
import { resolvePublicImageUrl } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function EditProductPage(
  props: {
    params: Promise<{ id: string }>;
  }
) {
  const { id } = await props.params;
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const storeId = ctx.storeId;
  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Fetch product
  const { data: product } = await supabase
    .from("products")
    .select("*")
    .eq("id", id)
    .eq("store_id", storeId)
    .single();

  if (!product) notFound();

  // Fetch variants
  const { data: variants } = await supabase
    .from("product_variants")
    .select("*")
    .eq("product_id", id)
    .eq("store_id", storeId)
    .order("created_at");

  // Fetch images
  const { data: images } = await supabase
    .from("product_images")
    .select("*")
    .eq("product_id", id)
    .eq("store_id", storeId)
    .order("sort_order");

  // Fetch categories and store currency
  const [{ data: categories }, { data: storeRow }] = await Promise.all([
    supabase.from("categories").select("*").eq("store_id", storeId).order("sort_order"),
    supabase.from("stores").select("theme_config").eq("id", storeId).maybeSingle(),
  ]);

  const currencyCode = String(
    (storeRow as any)?.theme_config?.general_settings?.currency ||
      (storeRow as any)?.theme_config?.currency ||
      "PKR"
  ).toUpperCase();

  // Format images with public URLs (supports Cloudflare R2 & Supabase)
  const formattedImages = (images ?? []).map((img) => ({
    ...img,
    url: resolvePublicImageUrl(img.storage_path, supabase),
  }));

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold tracking-tight text-[#000000]">Edit product</h1>
      <ProductControlPane
        product={product}
        categories={categories ?? []}
        variants={variants ?? []}
        images={formattedImages}
        mode="edit"
        currencyCode={currencyCode}
      />
    </div>
  );
}

