import { isR2Configured, uploadToR2, deleteFromR2, deleteManyFromR2, getR2PublicUrl } from "./r2";
import type { SupabaseClient } from "@supabase/supabase-js";

export const R2_PREFIX = "r2:";

export interface UploadImageResult {
  success: boolean;
  storagePath: string;
  url: string;
  isR2: boolean;
  error?: string;
}

/**
 * Dual-Engine Image Uploader:
 * 1. If Cloudflare R2 is configured in environment variables, uploads directly to R2
 *    and saves path as `r2:<key>`.
 * 2. If R2 is not configured, uploads to Supabase `product-images` storage bucket.
 */
export async function uploadOptimizedImage(
  supabase: SupabaseClient,
  buffer: Buffer,
  storeId: string,
  productId: string,
  fileName: string,
  contentType: string = "image/webp"
): Promise<UploadImageResult> {
  const relativeKey = `${storeId}/${productId}/${fileName}`;

  if (isR2Configured()) {
    const r2Result = await uploadToR2(buffer, relativeKey, contentType);
    if (r2Result.success) {
      return {
        success: true,
        storagePath: `${R2_PREFIX}${relativeKey}`,
        url: r2Result.url,
        isR2: true,
      };
    }
    console.warn("R2 upload failed, attempting fallback to Supabase Storage:", r2Result.error);
  }

  // Supabase storage fallback
  const { error: uploadError } = await supabase.storage
    .from("product-images")
    .upload(relativeKey, buffer, {
      contentType,
      upsert: true,
    });

  if (uploadError) {
    return {
      success: false,
      storagePath: "",
      url: "",
      isR2: false,
      error: uploadError.message,
    };
  }

  const { data } = supabase.storage.from("product-images").getPublicUrl(relativeKey);

  return {
    success: true,
    storagePath: relativeKey,
    url: data.publicUrl,
    isR2: false,
  };
}

/**
 * Resolves the public URL for any image stored either in Cloudflare R2 or Supabase.
 */
export function resolvePublicImageUrl(
  storagePath: string,
  supabase?: SupabaseClient
): string {
  if (!storagePath) return "";

  if (storagePath.startsWith("http://") || storagePath.startsWith("https://")) {
    return storagePath;
  }

  if (storagePath.startsWith(R2_PREFIX)) {
    const r2Key = storagePath.slice(R2_PREFIX.length);
    return getR2PublicUrl(r2Key);
  }

  // Supabase public URL
  if (supabase) {
    const { data } = supabase.storage.from("product-images").getPublicUrl(storagePath);
    return data.publicUrl;
  }

  const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  return `${projectUrl}/storage/v1/object/public/product-images/${storagePath}`;
}

/**
 * Deletes an image file from the appropriate storage backend (R2 or Supabase).
 */
export async function deleteStorageFile(
  storagePath: string,
  supabase?: SupabaseClient
): Promise<void> {
  if (!storagePath) return;

  if (storagePath.startsWith(R2_PREFIX)) {
    const r2Key = storagePath.slice(R2_PREFIX.length);
    await deleteFromR2(r2Key);
    return;
  }

  if (supabase) {
    await supabase.storage.from("product-images").remove([storagePath]);
  }
}

/**
 * Deletes multiple files across both R2 and Supabase storage in batch.
 */
export async function deleteManyStorageFiles(
  storagePaths: string[],
  supabase?: SupabaseClient
): Promise<void> {
  if (storagePaths.length === 0) return;

  const r2Keys: string[] = [];
  const supabasePaths: string[] = [];

  for (const path of storagePaths) {
    if (path.startsWith(R2_PREFIX)) {
      r2Keys.push(path.slice(R2_PREFIX.length));
    } else {
      supabasePaths.push(path);
    }
  }

  if (r2Keys.length > 0) {
    await deleteManyFromR2(r2Keys);
  }

  if (supabasePaths.length > 0 && supabase) {
    await supabase.storage.from("product-images").remove(supabasePaths);
  }
}
