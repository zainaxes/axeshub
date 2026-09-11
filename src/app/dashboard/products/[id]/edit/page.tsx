import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { ProductForm } from "@/components/product-form";
import { notFound, redirect } from "next/navigation";
import type { ProductImage } from "@/lib/types";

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

  // Fetch categories
  const { data: categories } = await supabase
    .from("categories")
    .select("*")
    .eq("store_id", storeId)
    .order("sort_order");

  // Format images with public URLs
  const formattedImages = (images ?? []).map((img) => {
    const {
      data: { publicUrl },
    } = supabase.storage.from("product-images").getPublicUrl(img.storage_path);

    return {
      ...img,
      url: publicUrl,
    };
  });

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-6">Edit product</h1>
      <ProductForm
        product={product}
        categories={categories ?? []}
        variants={variants ?? []}
        images={formattedImages}
        mode="edit"
      />
    </div>
  );
}
