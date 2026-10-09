"use server";

import { validateImageFile, processImage } from "@/lib/images";
import { uploadOptimizedImage, deleteStorageFile } from "@/lib/storage";
import { MAX_IMAGES_PER_PRODUCT } from "@/lib/constants";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/types";
import { getStoreAndClient } from "@/lib/current-store";

export async function uploadProductImages(
  productId: string,
  formData: FormData
): Promise<ActionResult & { uploadedCount?: number }> {
  try {
    const { storeId, client: supabase, ctx } = await getStoreAndClient();

    // Check how many images the product already has
    const { count: existingCount } = await supabase
      .from("product_images")
      .select("id", { count: "exact" })
      .eq("product_id", productId)
      .eq("store_id", storeId);

    const files = formData.getAll("images") as File[];
    if (files.length === 0) {
      return { success: false, error: "No images selected." };
    }

    const remaining = MAX_IMAGES_PER_PRODUCT - (existingCount ?? 0);
    if (remaining <= 0) {
      return {
        success: false,
        error: `Maximum ${MAX_IMAGES_PER_PRODUCT} images per product.`,
      };
    }

    const filesToUpload = files.slice(0, remaining);
    let uploadedCount = 0;

    // Get current max sort_order
    const { data: lastImage } = await supabase
      .from("product_images")
      .select("sort_order")
      .eq("product_id", productId)
      .eq("store_id", storeId)
      .order("sort_order", { ascending: false })
      .limit(1)
      .single();

    let sortOrder = (lastImage?.sort_order ?? -1) + 1;

    for (const file of filesToUpload) {
      const validationError = validateImageFile(file);
      if (validationError) {
        console.error(`Image validation failed: ${validationError}`);
        continue;
      }

      try {
        const processed = await processImage(file);
        const fileName = `${crypto.randomUUID()}.webp`;

        const uploadResult = await uploadOptimizedImage(
          supabase,
          processed,
          storeId,
          productId,
          fileName
        );

        if (!uploadResult.success) {
          console.error("Storage upload error:", uploadResult.error);
          continue;
        }

        // Insert image record
        await supabase.from("product_images").insert({
          product_id: productId,
          store_id: storeId,
          storage_path: uploadResult.storagePath,
          alt_text: null,
          sort_order: sortOrder,
        });

        sortOrder++;
        uploadedCount++;
      } catch (err) {
        console.error("Image processing error:", err);
        continue;
      }
    }

    if (uploadedCount === 0) {
      return {
        success: false,
        error: "We couldn't upload the images. Please try again.",
      };
    }

    revalidatePath(`/dashboard/products/${productId}/edit`);
    revalidatePath("/dashboard/products");
    revalidatePath("/dashboard");
    if (ctx?.storeSlug) {
      revalidatePath(`/s/${ctx.storeSlug}`);
      revalidatePath(`/s/${ctx.storeSlug}/products`);
      revalidatePath(`/s/${ctx.storeSlug}/shop`);
      revalidatePath(`/s/${ctx.storeSlug}/new-drops`);
    }
    return { success: true, uploadedCount };
  } catch (err) {
    console.error("uploadProductImages error:", err);
    return {
      success: false,
      error: "We couldn't upload the images. Please try again.",
    };
  }
}

export async function deleteProductImage(
  imageId: string
): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, ctx } = await getStoreAndClient();

    // Get image record
    const { data: image } = await supabase
      .from("product_images")
      .select("id, product_id, storage_path")
      .eq("id", imageId)
      .eq("store_id", storeId)
      .single();

    if (!image) {
      return { success: false, error: "Image not found." };
    }

    // Delete record first
    const { error: deleteError } = await supabase
      .from("product_images")
      .delete()
      .eq("id", imageId)
      .eq("store_id", storeId);

    if (deleteError) {
      console.error("deleteProductImage db error:", deleteError);
      return { success: false, error: "Failed to delete image record." };
    }

    // Clean up storage only if no other product/record is referencing this storage path (safe for duplicates)
    const { count } = await supabase
      .from("product_images")
      .select("id", { count: "exact" })
      .eq("storage_path", image.storage_path);

    if (!count || count === 0) {
      await deleteStorageFile(image.storage_path, supabase);
    }

    revalidatePath(`/dashboard/products/${image.product_id}/edit`);
    revalidatePath("/dashboard/products");
    revalidatePath("/dashboard");
    if (ctx?.storeSlug) {
      revalidatePath(`/s/${ctx.storeSlug}`);
      revalidatePath(`/s/${ctx.storeSlug}/products`);
      revalidatePath(`/s/${ctx.storeSlug}/shop`);
      revalidatePath(`/s/${ctx.storeSlug}/new-drops`);
    }
    return { success: true };
  } catch (err) {
    console.error("deleteProductImage error:", err);
    return { success: false, error: "Failed to delete image." };
  }
}

export async function reorderProductImages(
  productId: string,
  imageIds: string[]
): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, ctx } = await getStoreAndClient();

    // Update sort_order for all images in parallel
    const results = await Promise.all(
      imageIds.map((id, index) =>
        supabase
          .from("product_images")
          .update({ sort_order: index })
          .eq("id", id)
          .eq("store_id", storeId)
      )
    );

    const hasError = results.some((r) => r.error);
    if (hasError) {
      return { success: false, error: "Failed to reorder some images." };
    }

    revalidatePath(`/dashboard/products/${productId}/edit`);
    if (ctx?.storeSlug) {
      revalidatePath(`/s/${ctx.storeSlug}`);
      revalidatePath(`/s/${ctx.storeSlug}/products`);
    }
    return { success: true };
  } catch (err) {
    console.error("reorderProductImages error:", err);
    return { success: false, error: "Failed to reorder images." };
  }
}

export async function updateImageAltText(
  imageId: string,
  altText: string
): Promise<ActionResult> {
  try {
    const { storeId, client: supabase } = await getStoreAndClient();

    await supabase
      .from("product_images")
      .update({ alt_text: altText.trim() || null })
      .eq("id", imageId)
      .eq("store_id", storeId);

    return { success: true };
  } catch (err) {
    console.error("updateImageAltText error:", err);
    return { success: false, error: "Failed to update alt text." };
  }
}
