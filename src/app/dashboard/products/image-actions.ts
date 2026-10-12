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

/**
 * Upload a 3D Model file (.glb / .gltf) for interactive 360/3D engine inspection
 */
export async function uploadProduct3DModel(
  productId: string,
  formData: FormData
): Promise<ActionResult & { modelUrl?: string }> {
  try {
    const { storeId, client: supabase, ctx } = await getStoreAndClient();
    const file = formData.get("model") as File | null;

    if (!file) {
      return { success: false, error: "No 3D model file provided." };
    }

    const ext = file.name.split(".").pop()?.toLowerCase();
    if (ext !== "glb" && ext !== "gltf") {
      return { success: false, error: "Only .glb and .gltf 3D model files are supported." };
    }

    const maxModelBytes = 60 * 1024 * 1024; // 60MB max
    if (file.size > maxModelBytes) {
      return { success: false, error: "3D model file exceeds maximum 60MB limit." };
    }

    // 1. Delete previous 3D model records and storage file if exists
    const { data: existingModels } = await supabase
      .from("product_images")
      .select("id, storage_path")
      .eq("product_id", productId)
      .eq("store_id", storeId)
      .eq("alt_text", "[3D_MODEL]");

    if (existingModels && existingModels.length > 0) {
      for (const m of existingModels) {
        await supabase.from("product_images").delete().eq("id", m.id);
        if (!m.storage_path.startsWith("http")) {
          await deleteStorageFile(m.storage_path, supabase);
        }
      }
    }

    // 2. Read array buffer and upload
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const fileName = `${crypto.randomUUID()}.${ext}`;
    const contentType = ext === "glb" ? "model/gltf-binary" : "model/gltf+json";

    const uploadResult = await uploadOptimizedImage(
      supabase,
      buffer,
      storeId,
      productId,
      fileName,
      contentType
    );

    if (!uploadResult.success) {
      return { success: false, error: uploadResult.error || "Failed to upload 3D model." };
    }

    // 3. Insert record in product_images tagged with [3D_MODEL]
    const { error: dbError } = await supabase.from("product_images").insert({
      product_id: productId,
      store_id: storeId,
      storage_path: uploadResult.storagePath,
      alt_text: "[3D_MODEL]",
      sort_order: 9999,
    });

    if (dbError) {
      console.error("3D model DB record error:", dbError);
      return { success: false, error: "Uploaded model file but failed to save record." };
    }

    revalidatePath(`/dashboard/products/${productId}/edit`);
    revalidatePath("/dashboard/products");
    if (ctx?.storeSlug) {
      revalidatePath(`/s/${ctx.storeSlug}`);
      revalidatePath(`/s/${ctx.storeSlug}/products`);
    }

    return { success: true, modelUrl: uploadResult.url };
  } catch (err: unknown) {
    console.error("uploadProduct3DModel error:", err);
    return { success: false, error: "Failed to upload 3D model. Please try again." };
  }
}

/**
 * Save an external 3D Model CDN URL (e.g. from Sketchfab, Shopify CDN, etc.)
 */
export async function saveProduct3DModelUrl(
  productId: string,
  url: string
): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, ctx } = await getStoreAndClient();
    const cleanUrl = url.trim();

    if (!cleanUrl.startsWith("http://") && !cleanUrl.startsWith("https://")) {
      return { success: false, error: "Please provide a valid https:// URL to a .glb 3D model." };
    }

    // Remove existing 3D model records
    const { data: existingModels } = await supabase
      .from("product_images")
      .select("id, storage_path")
      .eq("product_id", productId)
      .eq("store_id", storeId)
      .eq("alt_text", "[3D_MODEL]");

    if (existingModels && existingModels.length > 0) {
      for (const m of existingModels) {
        await supabase.from("product_images").delete().eq("id", m.id);
        if (!m.storage_path.startsWith("http")) {
          await deleteStorageFile(m.storage_path, supabase);
        }
      }
    }

    // Insert URL record
    await supabase.from("product_images").insert({
      product_id: productId,
      store_id: storeId,
      storage_path: cleanUrl,
      alt_text: "[3D_MODEL]",
      sort_order: 9999,
    });

    revalidatePath(`/dashboard/products/${productId}/edit`);
    if (ctx?.storeSlug) {
      revalidatePath(`/s/${ctx.storeSlug}`);
      revalidatePath(`/s/${ctx.storeSlug}/products`);
    }

    return { success: true };
  } catch (err) {
    console.error("saveProduct3DModelUrl error:", err);
    return { success: false, error: "Failed to save 3D model URL." };
  }
}

/**
 * Delete 3D Model for a product
 */
export async function deleteProduct3DModel(productId: string): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, ctx } = await getStoreAndClient();

    const { data: existingModels } = await supabase
      .from("product_images")
      .select("id, storage_path")
      .eq("product_id", productId)
      .eq("store_id", storeId)
      .eq("alt_text", "[3D_MODEL]");

    if (existingModels && existingModels.length > 0) {
      for (const m of existingModels) {
        await supabase.from("product_images").delete().eq("id", m.id);
        if (!m.storage_path.startsWith("http")) {
          await deleteStorageFile(m.storage_path, supabase);
        }
      }
    }

    revalidatePath(`/dashboard/products/${productId}/edit`);
    if (ctx?.storeSlug) {
      revalidatePath(`/s/${ctx.storeSlug}`);
      revalidatePath(`/s/${ctx.storeSlug}/products`);
    }

    return { success: true };
  } catch (err) {
    console.error("deleteProduct3DModel error:", err);
    return { success: false, error: "Failed to delete 3D model." };
  }
}

/**
 * Upload sequence of 360 Spin Turntable Images
 */
export async function uploadProduct360Images(
  productId: string,
  formData: FormData
): Promise<ActionResult & { count?: number }> {
  try {
    const { storeId, client: supabase, ctx } = await getStoreAndClient();
    const files = formData.getAll("images360") as File[];

    if (!files || files.length === 0) {
      return { success: false, error: "No 360 spin images selected." };
    }

    let uploadedCount = 0;
    // Sequential sort_order starting at 1000 so 360 frames maintain proper rotational order
    let sortOrder = 1000;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const processed = await processImage(file);
        const fileName = `spin_${i}_${crypto.randomUUID()}.webp`;

        const uploadResult = await uploadOptimizedImage(
          supabase,
          processed,
          storeId,
          productId,
          fileName,
          "image/webp"
        );

        if (!uploadResult.success) continue;

        await supabase.from("product_images").insert({
          product_id: productId,
          store_id: storeId,
          storage_path: uploadResult.storagePath,
          alt_text: "[360_VIEW]",
          sort_order: sortOrder + i,
        });

        uploadedCount++;
      } catch (err) {
        console.error(`360 frame ${i} error:`, err);
      }
    }

    if (uploadedCount === 0) {
      return { success: false, error: "Could not upload 360 spin images." };
    }

    revalidatePath(`/dashboard/products/${productId}/edit`);
    if (ctx?.storeSlug) {
      revalidatePath(`/s/${ctx.storeSlug}`);
      revalidatePath(`/s/${ctx.storeSlug}/products`);
    }

    return { success: true, count: uploadedCount };
  } catch (err) {
    console.error("uploadProduct360Images error:", err);
    return { success: false, error: "Failed to upload 360 images." };
  }
}

/**
 * Delete all 360 spin turntable images for a product
 */
export async function deleteProduct360Images(productId: string): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, ctx } = await getStoreAndClient();

    const { data: existingSpins } = await supabase
      .from("product_images")
      .select("id, storage_path")
      .eq("product_id", productId)
      .eq("store_id", storeId)
      .eq("alt_text", "[360_VIEW]");

    if (existingSpins && existingSpins.length > 0) {
      for (const s of existingSpins) {
        await supabase.from("product_images").delete().eq("id", s.id);
        if (!s.storage_path.startsWith("http")) {
          await deleteStorageFile(s.storage_path, supabase);
        }
      }
    }

    revalidatePath(`/dashboard/products/${productId}/edit`);
    if (ctx?.storeSlug) {
      revalidatePath(`/s/${ctx.storeSlug}`);
      revalidatePath(`/s/${ctx.storeSlug}/products`);
    }

    return { success: true };
  } catch (err) {
    console.error("deleteProduct360Images error:", err);
    return { success: false, error: "Failed to delete 360 spin images." };
  }
}

