import { SupabaseClient } from "@supabase/supabase-js";

/**
 * Atomically adjusts product stock quantity by delta (e.g. -1, -5).
 * Uses Optimistic Concurrency Control (Compare-And-Swap) to prevent race conditions.
 * Guarantees stock cannot become negative and concurrent orders cannot overwrite each other.
 */
export async function adjustProductStockAtomic(
  supabase: SupabaseClient,
  productId: string,
  delta: number,
  maxRetries = 10
): Promise<{ success: boolean; newStock?: number; error?: string }> {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    // 1. Fetch current stock
    const { data: product, error: readError } = await supabase
      .from("products")
      .select("stock_quantity, stock_tracking_enabled")
      .eq("id", productId)
      .single();

    if (readError || !product) {
      return { success: false, error: "Product not found." };
    }

    if (!product.stock_tracking_enabled) {
      return { success: true };
    }

    const currentStock = product.stock_quantity;
    const targetStock = currentStock + delta;

    if (targetStock < 0) {
      return { success: false, error: "Insufficient stock." };
    }

    // 2. Atomic Compare-And-Swap update
    // Only updates if stock_quantity has NOT changed since we read it
    const { data: updated, error: updateError } = await supabase
      .from("products")
      .update({ stock_quantity: targetStock })
      .eq("id", productId)
      .eq("stock_quantity", currentStock)
      .select("stock_quantity");

    if (!updateError && updated && updated.length > 0) {
      return { success: true, newStock: updated[0].stock_quantity };
    }

    // Conflict detected: Another concurrent transaction updated the row.
    // Add small random jitter (5-25ms) to prevent lock contention storm
    await new Promise((resolve) => setTimeout(resolve, Math.floor(Math.random() * 20) + 5));
  }

  return { success: false, error: "Failed to update stock due to high concurrent traffic. Please retry." };
}

/**
 * Atomically adjusts variant stock quantity by delta.
 */
export async function adjustVariantStockAtomic(
  supabase: SupabaseClient,
  variantId: string,
  delta: number,
  maxRetries = 10
): Promise<{ success: boolean; newStock?: number; error?: string }> {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const { data: variant, error: readError } = await supabase
      .from("product_variants")
      .select("stock_quantity")
      .eq("id", variantId)
      .single();

    if (readError || !variant) {
      return { success: false, error: "Variant not found." };
    }

    const currentStock = variant.stock_quantity;
    const targetStock = currentStock + delta;

    if (targetStock < 0) {
      return { success: false, error: "Insufficient variant stock." };
    }

    const { data: updated, error: updateError } = await supabase
      .from("product_variants")
      .update({ stock_quantity: targetStock })
      .eq("id", variantId)
      .eq("stock_quantity", currentStock)
      .select("stock_quantity");

    if (!updateError && updated && updated.length > 0) {
      return { success: true, newStock: updated[0].stock_quantity };
    }

    await new Promise((resolve) => setTimeout(resolve, Math.floor(Math.random() * 20) + 5));
  }

  return { success: false, error: "Failed to update variant stock due to high concurrent traffic." };
}
