"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { slugify } from "@/lib/slugify";
import { MAX_PRODUCT_NAME_LENGTH } from "@/lib/constants";
import type { ActionResult } from "@/lib/types";
import { deleteManyStorageFiles } from "@/lib/storage";

import { getStoreAndClient } from "@/lib/current-store";

/** Get the current store_id and scoped Supabase client */
async function getStoreId(): Promise<string> {
  const { storeId } = await getStoreAndClient();
  return storeId;
}

/** Generate a unique slug within the store */
async function generateUniqueSlug(
  supabase: Awaited<ReturnType<typeof getStoreAndClient>>["client"],
  name: string,
  storeId: string,
  excludeProductId?: string
): Promise<string> {
  const base = slugify(name);
  let slug = base;
  let counter = 1;

  while (true) {
    const query = supabase
      .from("products")
      .select("id")
      .eq("store_id", storeId)
      .eq("slug", slug);

    if (excludeProductId) {
      query.neq("id", excludeProductId);
    }

    const { data } = await query.limit(1);
    if (!data || data.length === 0) break;

    counter++;
    slug = `${base}-${counter}`;
  }

  return slug;
}

interface ProductFormData {
  name: string;
  price: number;
  salePrice: number | null;
  costPerItem?: number | null;
  sku?: string | null;
  barcode?: string | null;
  categoryId: string | null;
  description: string | null;
  overview?: string | null;
  productCare?: string | null;
  stockTrackingEnabled: boolean;
  stockQuantity: number;
  status: string;
  isHeroFeatured?: boolean;
  productType?: string | null;
  vendor?: string | null;
  publishingChannels?: string[];
  catalogs?: string[];
  shippingRequired?: boolean;
  weight?: number | null;
  weightUnit?: string | null;
  tags?: string[];
  collections?: string[];
  seoTitle?: string | null;
  seoDescription?: string | null;
  seoHandle?: string | null;
  variants: { id?: string; name: string; stockQuantity: number; costPerItem?: number | null; sku?: string | null; barcode?: string | null }[];
}

function validateProduct(data: ProductFormData): string | null {
  if (!data.name || data.name.trim().length === 0) {
    return "Product name is required.";
  }
  if (data.name.length > MAX_PRODUCT_NAME_LENGTH) {
    return `Product name must be under ${MAX_PRODUCT_NAME_LENGTH} characters.`;
  }
  if (data.price < 0) {
    return "Price cannot be negative.";
  }
  if (data.salePrice !== null && data.salePrice < 0) {
    return "Sale price cannot be negative.";
  }
  if (data.salePrice !== null && data.salePrice > data.price) {
    return "Sale price cannot exceed the regular price.";
  }
  if (data.costPerItem !== null && data.costPerItem !== undefined && data.costPerItem < 0) {
    return "Cost per item cannot be negative.";
  }
  if (data.stockQuantity < 0) {
    return "Stock quantity cannot be negative.";
  }
  if (data.status !== "published" && data.status !== "draft") {
    return "Invalid product status.";
  }
  return null;
}

export async function createProduct(
  data: ProductFormData
): Promise<ActionResult & { productId?: string }> {
  try {
    const { storeId, client: supabase } = await getStoreAndClient();
    const error = validateProduct(data);
    if (error) return { success: false, error };
    const slug = await generateUniqueSlug(supabase, data.name, storeId);

    // Validate category belongs to store if provided
    if (data.categoryId) {
      const { data: cat } = await supabase
        .from("categories")
        .select("id")
        .eq("id", data.categoryId)
        .eq("store_id", storeId)
        .single();

      if (!cat) return { success: false, error: "Invalid category." };
    }

    const totalVariantStock = data.variants.reduce((sum, v) => sum + (Number(v.stockQuantity) || 0), 0);
    const finalStockQuantity = data.variants.length > 0 ? totalVariantStock : data.stockQuantity;

    // Insert product
    const { data: product, error: insertError } = await supabase
      .from("products")
      .insert({
        store_id: storeId,
        category_id: data.categoryId,
        name: data.name.trim(),
        slug,
        description: data.description?.trim() || null,
        overview: data.overview?.trim() || null,
        product_care: data.productCare?.trim() || null,
        price: data.price,
        sale_price: data.salePrice,
        cost_per_item: data.costPerItem || null,
        sku: data.sku?.trim() || null,
        barcode: data.barcode?.trim() || null,
        stock_tracking_enabled: data.stockTrackingEnabled,
        stock_quantity: finalStockQuantity,
        status: data.status,
        is_hero_featured: Boolean(data.isHeroFeatured),
        product_type: data.productType || null,
        vendor: data.vendor || "My Store",
        publishing_channels: data.publishingChannels || ["online_store", "pos"],
        catalogs: data.catalogs || [],
        shipping_required: data.shippingRequired ?? true,
        weight: data.weight || null,
        weight_unit: data.weightUnit || "kg",
        tags: data.tags || [],
        collections: data.collections || [],
        seo_title: data.seoTitle || null,
        seo_description: data.seoDescription || null,
        seo_handle: data.seoHandle || null,
      })
      .select("id")
      .single();

    if (insertError || !product) {
      console.error("Product insert error:", insertError);
      return { success: false, error: "Failed to create product. Please try again." };
    }

    // Insert variants
    if (data.variants.length > 0) {
      const variantRows = data.variants.map((v) => ({
        product_id: product.id,
        store_id: storeId,
        name: v.name.trim(),
        stock_quantity: v.stockQuantity,
        cost_per_item: v.costPerItem || null,
        sku: v.sku?.trim() || null,
        barcode: v.barcode?.trim() || null,
      }));

      const { error: variantError } = await supabase
        .from("product_variants")
        .insert(variantRows);

      if (variantError) {
        console.error("Variant insert error:", variantError);
      }
    }

    revalidatePath("/dashboard/products");
    revalidatePath("/dashboard");
    return { success: true, productId: product.id };
  } catch (err) {
    console.error("createProduct error:", err);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}

export async function updateProduct(
  productId: string,
  data: ProductFormData
): Promise<ActionResult> {
  try {
    const { storeId, client: supabase } = await getStoreAndClient();
    const error = validateProduct(data);
    if (error) return { success: false, error };

    const slug = await generateUniqueSlug(supabase, data.name, storeId, productId);

    // Validate category
    if (data.categoryId) {
      const { data: cat } = await supabase
        .from("categories")
        .select("id")
        .eq("id", data.categoryId)
        .eq("store_id", storeId)
        .single();

      if (!cat) return { success: false, error: "Invalid category." };
    }

    const totalVariantStock = data.variants.length > 0
      ? data.variants.reduce((sum, v) => sum + (Number(v.stockQuantity) || 0), 0)
      : data.stockQuantity;

    // Update product
    const { error: updateError } = await supabase
      .from("products")
      .update({
        category_id: data.categoryId,
        name: data.name.trim(),
        slug,
        description: data.description?.trim() || null,
        overview: data.overview?.trim() || null,
        product_care: data.productCare?.trim() || null,
        price: data.price,
        sale_price: data.salePrice,
        cost_per_item: data.costPerItem || null,
        sku: data.sku?.trim() || null,
        barcode: data.barcode?.trim() || null,
        stock_tracking_enabled: data.stockTrackingEnabled,
        stock_quantity: totalVariantStock,
        status: data.status,
        is_hero_featured: Boolean(data.isHeroFeatured),
        product_type: data.productType || null,
        vendor: data.vendor || "My Store",
        publishing_channels: data.publishingChannels || ["online_store", "pos"],
        catalogs: data.catalogs || [],
        shipping_required: data.shippingRequired ?? true,
        weight: data.weight || null,
        weight_unit: data.weightUnit || "kg",
        tags: data.tags || [],
        collections: data.collections || [],
        seo_title: data.seoTitle || null,
        seo_description: data.seoDescription || null,
        seo_handle: data.seoHandle || null,
      })
      .eq("id", productId)
      .eq("store_id", storeId);

    if (updateError) {
      console.error("Product update error:", updateError);
      return { success: false, error: "Failed to update product. Please try again." };
    }

    // Sync variants: delete existing, insert new
    await supabase
      .from("product_variants")
      .delete()
      .eq("product_id", productId)
      .eq("store_id", storeId);

    if (data.variants.length > 0) {
      const variantRows = data.variants.map((v) => ({
        product_id: productId,
        store_id: storeId,
        name: v.name.trim(),
        stock_quantity: v.stockQuantity,
        cost_per_item: v.costPerItem || null,
        sku: v.sku?.trim() || null,
        barcode: v.barcode?.trim() || null,
      }));

      await supabase.from("product_variants").insert(variantRows);
    }

    revalidatePath("/dashboard/products");
    revalidatePath(`/dashboard/products/${productId}/edit`);
    revalidatePath("/dashboard");
    return { success: true };
  } catch (err) {
    console.error("updateProduct error:", err);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}

export async function deleteProduct(productId: string): Promise<ActionResult> {
  try {
    const { storeId, client: supabase } = await getStoreAndClient();

    // Get image storage paths before deleting
    const { data: images } = await supabase
      .from("product_images")
      .select("storage_path")
      .eq("product_id", productId)
      .eq("store_id", storeId);

    // Delete product (cascades to images and variants)
    const { error } = await supabase
      .from("products")
      .delete()
      .eq("id", productId)
      .eq("store_id", storeId);

    if (error) {
      console.error("Product delete error:", error);
      return { success: false, error: "Failed to delete product. Please try again." };
    }

    // Clean up storage files: only delete if not referenced by any other product (safe for duplicates)
    if (images && images.length > 0) {
      const pathsToDelete: string[] = [];
      for (const img of images) {
        const { count } = await supabase
          .from("product_images")
          .select("id", { count: "exact" })
          .eq("storage_path", img.storage_path);

        if (!count || count === 0) {
          pathsToDelete.push(img.storage_path);
        }
      }

      if (pathsToDelete.length > 0) {
        await deleteManyStorageFiles(pathsToDelete, supabase);
      }
    }

    revalidatePath("/dashboard/products");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (err) {
    console.error("deleteProduct error:", err);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}

export async function duplicateProduct(
  productId: string
): Promise<ActionResult & { productId?: string }> {
  try {
    const { storeId, client: supabase } = await getStoreAndClient();

    // Fetch original product
    const { data: original } = await supabase
      .from("products")
      .select("*, product_variants(*)")
      .eq("id", productId)
      .eq("store_id", storeId)
      .single();

    if (!original) {
      return { success: false, error: "Product not found." };
    }

    const newName = `${original.name} (Copy)`;
    const slug = await generateUniqueSlug(supabase, newName, storeId);

    // Insert duplicate
    const { data: newProduct, error: insertError } = await supabase
      .from("products")
      .insert({
        store_id: storeId,
        category_id: original.category_id,
        name: newName,
        slug,
        description: original.description,
        price: original.price,
        sale_price: original.sale_price,
        stock_tracking_enabled: original.stock_tracking_enabled,
        stock_quantity: original.stock_quantity,
        status: "draft",
      })
      .select("id")
      .single();

    if (insertError || !newProduct) {
      console.error("Product duplicate error:", insertError);
      return { success: false, error: "Failed to duplicate product." };
    }

    // Duplicate variants
    if (original.product_variants && original.product_variants.length > 0) {
      const variantRows = original.product_variants.map(
        (v: { name: string; stock_quantity: number }) => ({
          product_id: newProduct.id,
          store_id: storeId,
          name: v.name,
          stock_quantity: v.stock_quantity,
        })
      );
      await supabase.from("product_variants").insert(variantRows);
    }

    // Copy image references (point to same storage files)
    const { data: images } = await supabase
      .from("product_images")
      .select("storage_path, alt_text, sort_order")
      .eq("product_id", productId)
      .eq("store_id", storeId)
      .order("sort_order");

    if (images && images.length > 0) {
      const imageRows = images.map((img) => ({
        product_id: newProduct.id,
        store_id: storeId,
        storage_path: img.storage_path,
        alt_text: img.alt_text,
        sort_order: img.sort_order,
      }));
      await supabase.from("product_images").insert(imageRows);
    }

    revalidatePath("/dashboard/products");
    revalidatePath("/dashboard");
    return { success: true, productId: newProduct.id };
  } catch (err) {
    console.error("duplicateProduct error:", err);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}

export async function toggleProductStatus(
  productId: string,
  newStatus: "published" | "draft"
): Promise<ActionResult> {
  try {
    const { storeId, client: supabase } = await getStoreAndClient();

    const { error } = await supabase
      .from("products")
      .update({ status: newStatus })
      .eq("id", productId)
      .eq("store_id", storeId);

    if (error) {
      console.error("Toggle status error:", error);
      return { success: false, error: "Failed to update status." };
    }

    revalidatePath("/dashboard/products");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (err) {
    console.error("toggleProductStatus error:", err);
    return { success: false, error: "Something went wrong." };
  }
}

export async function toggleProductStock(
  productId: string
): Promise<ActionResult & { inStock?: boolean; stockQuantity?: number }> {
  try {
    const { storeId, client: supabase } = await getStoreAndClient();

    // Fetch product and its variants
    const { data: product, error: fetchErr } = await supabase
      .from("products")
      .select("id, stock_quantity, stock_tracking_enabled, product_variants(id, stock_quantity)")
      .eq("id", productId)
      .eq("store_id", storeId)
      .single();

    if (fetchErr || !product) {
      return { success: false, error: "Product not found." };
    }

    const variants = (product.product_variants as { id: string; stock_quantity: number }[]) || [];
    const hasPositiveStock = product.stock_quantity > 0 || variants.some((v) => v.stock_quantity > 0);
    const currentlyInStock = product.stock_tracking_enabled ? hasPositiveStock : true;

    if (currentlyInStock) {
      // Toggle to OUT OF STOCK
      await supabase
        .from("products")
        .update({
          stock_quantity: 0,
          stock_tracking_enabled: true,
        })
        .eq("id", productId)
        .eq("store_id", storeId);

      if (variants.length > 0) {
        await supabase
          .from("product_variants")
          .update({ stock_quantity: 0 })
          .eq("product_id", productId)
          .eq("store_id", storeId);
      }

      revalidatePath("/dashboard/products");
      revalidatePath("/dashboard");
      return { success: true, inStock: false, stockQuantity: 0 };
    } else {
      // Toggle to IN STOCK
      let newStock = 20;
      if (variants.length > 0) {
        newStock = 0;
        for (const v of variants) {
          const vStock = v.stock_quantity > 0 ? v.stock_quantity : 15;
          newStock += vStock;
          await supabase
            .from("product_variants")
            .update({ stock_quantity: vStock })
            .eq("id", v.id)
            .eq("store_id", storeId);
        }
      }

      await supabase
        .from("products")
        .update({
          stock_quantity: newStock,
          stock_tracking_enabled: true,
        })
        .eq("id", productId)
        .eq("store_id", storeId);

      revalidatePath("/dashboard/products");
      revalidatePath("/dashboard");
      return { success: true, inStock: true, stockQuantity: newStock };
    }
  } catch (err) {
    console.error("toggleProductStock error:", err);
    return { success: false, error: "Failed to toggle stock status." };
  }
}


