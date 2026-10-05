"use server";

import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/types";

export interface CreateQuantityBreakInput {
  productId?: string | null;
  minQuantity: number;
  discountPercentage: number;
  badgeLabel?: string;
}

export async function createQuantityBreak(input: CreateQuantityBreakInput): Promise<ActionResult & { id?: string }> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized" };

    if (!input.minQuantity || input.minQuantity < 2) {
      return { success: false, error: "Minimum quantity must be 2 or greater." };
    }

    if (!input.discountPercentage || input.discountPercentage <= 0 || input.discountPercentage > 100) {
      return { success: false, error: "Discount must be between 1% and 100%." };
    }

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const { data, error } = await supabase
      .from("quantity_breaks")
      .insert({
        store_id: ctx.storeId,
        product_id: input.productId || null,
        min_quantity: Number(input.minQuantity),
        discount_percentage: Number(input.discountPercentage),
        badge_label: input.badgeLabel?.trim() || null,
        is_active: true,
      })
      .select("id")
      .single();

    if (error) return { success: false, error: error.message };

    revalidatePath("/dashboard/bundles");
    return { success: true, id: data.id };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to create volume discount." };
  }
}

export async function toggleQuantityBreak(id: string, currentState: boolean): Promise<ActionResult> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const { error } = await supabase
      .from("quantity_breaks")
      .update({ is_active: !currentState, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("store_id", ctx.storeId);

    if (error) return { success: false, error: error.message };

    revalidatePath("/dashboard/bundles");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to update state." };
  }
}

export async function deleteQuantityBreak(id: string): Promise<ActionResult> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const { error } = await supabase
      .from("quantity_breaks")
      .delete()
      .eq("id", id)
      .eq("store_id", ctx.storeId);

    if (error) return { success: false, error: error.message };

    revalidatePath("/dashboard/bundles");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to delete volume tier." };
  }
}
