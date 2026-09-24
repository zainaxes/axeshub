"use server";

import { revalidatePath } from "next/cache";
import { slugify } from "@/lib/slugify";
import { MAX_CATEGORY_NAME_LENGTH } from "@/lib/constants";
import type { ActionResult, Category } from "@/lib/types";
import { getStoreAndClient } from "@/lib/current-store";

import { validateImageFile, processImage } from "@/lib/images";
import { uploadOptimizedImage, deleteStorageFile, resolvePublicImageUrl } from "@/lib/storage";

export async function createCategory(
  name: string,
  formData?: FormData
): Promise<ActionResult & { category?: Category }> {
  try {
    if (!name || name.trim().length === 0) {
      return { success: false, error: "Category name is required." };
    }
    if (name.length > MAX_CATEGORY_NAME_LENGTH) {
      return {
        success: false,
        error: `Category name must be under ${MAX_CATEGORY_NAME_LENGTH} characters.`,
      };
    }

    const { storeId, client: supabase } = await getStoreAndClient();
    const slug = slugify(name);

    // Check for duplicate slug
    const { data: existing } = await supabase
      .from("categories")
      .select("id")
      .eq("store_id", storeId)
      .eq("slug", slug)
      .limit(1);

    if (existing && existing.length > 0) {
      return { success: false, error: "A category with this name already exists." };
    }

    // Get max sort order
    const { data: lastCategory } = await supabase
      .from("categories")
      .select("sort_order")
      .eq("store_id", storeId)
      .order("sort_order", { ascending: false })
      .limit(1)
      .single();

    const sortOrder = (lastCategory?.sort_order ?? -1) + 1;

    let storagePath: string | null = null;
    let imageUrl: string | null = null;

    if (formData) {
      const file = formData.get("image") as File | null;
      if (file && file.size > 0) {
        const valErr = validateImageFile(file);
        if (!valErr) {
          const processed = await processImage(file);
          const fileName = `cat_${crypto.randomUUID()}.webp`;
          const uploadRes = await uploadOptimizedImage(
            supabase,
            processed,
            storeId,
            "categories",
            fileName
          );
          if (uploadRes.success) {
            storagePath = uploadRes.storagePath;
            imageUrl = uploadRes.url || resolvePublicImageUrl(uploadRes.storagePath, supabase);
          }
        }
      }
    }

    const { data: newCategory, error } = await supabase
      .from("categories")
      .insert({
        store_id: storeId,
        name: name.trim(),
        slug,
        sort_order: sortOrder,
        image_url: imageUrl,
        storage_path: storagePath,
      })
      .select("*")
      .single();

    if (error || !newCategory) {
      console.error("Category insert error:", error);
      return { success: false, error: "Failed to create category. Please try again." };
    }

    revalidatePath("/dashboard/categories");
    revalidatePath("/dashboard/products");
    revalidatePath("/dashboard");
    return { success: true, category: newCategory as Category };
  } catch (err) {
    console.error("createCategory error:", err);
    return { success: false, error: "Something went wrong." };
  }
}

export async function updateCategory(
  categoryId: string,
  name: string,
  formData?: FormData
): Promise<ActionResult> {
  try {
    if (!name || name.trim().length === 0) {
      return { success: false, error: "Category name is required." };
    }

    const { storeId, client: supabase } = await getStoreAndClient();
    const slug = slugify(name);

    // Check for duplicate slug (excluding current)
    const { data: existing } = await supabase
      .from("categories")
      .select("id, storage_path")
      .eq("store_id", storeId)
      .eq("slug", slug)
      .neq("id", categoryId)
      .limit(1);

    if (existing && existing.length > 0) {
      return { success: false, error: "A category with this name already exists." };
    }

    const updates: Record<string, any> = {
      name: name.trim(),
      slug,
    };

    if (formData) {
      const removeImage = formData.get("removeImage") === "true";
      const file = formData.get("image") as File | null;

      if (removeImage) {
        const { data: currentCat } = await supabase
          .from("categories")
          .select("storage_path")
          .eq("id", categoryId)
          .eq("store_id", storeId)
          .single();
        if (currentCat?.storage_path) {
          await deleteStorageFile(currentCat.storage_path, supabase);
        }
        updates.image_url = null;
        updates.storage_path = null;
      } else if (file && file.size > 0) {
        const valErr = validateImageFile(file);
        if (!valErr) {
          const processed = await processImage(file);
          const fileName = `cat_${crypto.randomUUID()}.webp`;
          const uploadRes = await uploadOptimizedImage(
            supabase,
            processed,
            storeId,
            "categories",
            fileName
          );
          if (uploadRes.success) {
            updates.storage_path = uploadRes.storagePath;
            updates.image_url = uploadRes.url || resolvePublicImageUrl(uploadRes.storagePath, supabase);
          }
        }
      }
    }

    const { error } = await supabase
      .from("categories")
      .update(updates)
      .eq("id", categoryId)
      .eq("store_id", storeId);

    if (error) {
      console.error("Category update error:", error);
      return { success: false, error: "Failed to update category." };
    }

    revalidatePath("/dashboard/categories");
    return { success: true };
  } catch (err) {
    console.error("updateCategory error:", err);
    return { success: false, error: "Something went wrong." };
  }
}

export async function deleteCategory(
  categoryId: string
): Promise<ActionResult> {
  try {
    const { storeId, client: supabase } = await getStoreAndClient();

    // Check for products in this category
    const { count } = await supabase
      .from("products")
      .select("id", { count: "exact" })
      .eq("category_id", categoryId)
      .eq("store_id", storeId);

    if (count && count > 0) {
      return {
        success: false,
        error: `This category has ${count} product${count > 1 ? "s" : ""}. Move or remove them before deleting the category.`,
      };
    }

    const { error } = await supabase
      .from("categories")
      .delete()
      .eq("id", categoryId)
      .eq("store_id", storeId);

    if (error) {
      console.error("Category delete error:", error);
      return { success: false, error: "Failed to delete category." };
    }

    revalidatePath("/dashboard/categories");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (err) {
    console.error("deleteCategory error:", err);
    return { success: false, error: "Something went wrong." };
  }
}

export async function reorderCategories(
  categoryIds: string[]
): Promise<ActionResult> {
  try {
    const { storeId, client: supabase } = await getStoreAndClient();

    const results = await Promise.all(
      categoryIds.map((id, index) =>
        supabase
          .from("categories")
          .update({ sort_order: index })
          .eq("id", id)
          .eq("store_id", storeId)
      )
    );

    const hasError = results.some((r) => r.error);
    if (hasError) {
      return { success: false, error: "Failed to reorder some categories." };
    }

    revalidatePath("/dashboard/categories");
    return { success: true };
  } catch (err) {
    console.error("reorderCategories error:", err);
    return { success: false, error: "Something went wrong." };
  }
}
