"use server";

import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { revalidatePath } from "next/cache";
import crypto from "crypto";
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

    // If target product is specified, verify it belongs to this store (IDOR resistance)
    if (input.productId) {
      const { data: prod } = await supabase
        .from("products")
        .select("id")
        .eq("id", input.productId)
        .eq("store_id", ctx.storeId)
        .maybeSingle();

      if (!prod) {
        return { success: false, error: "Selected product does not exist in this store." };
      }
    }

    // 1. Try relational table first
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

    if (!error && data) {
      revalidatePath("/dashboard/bundles");
      return { success: true, id: data.id };
    }

    // 2. Resilient fallback: store in theme_config.quantity_breaks
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    if (!storeRow) {
      return { success: false, error: "Failed to locate store record." };
    }

    const tc = (storeRow.theme_config as any) || {};
    const existingBreaks: any[] = Array.isArray(tc.quantity_breaks) ? [...tc.quantity_breaks] : [];
    const newBreakId = crypto.randomUUID();

    const newBreak = {
      id: newBreakId,
      store_id: ctx.storeId,
      product_id: input.productId || null,
      min_quantity: Number(input.minQuantity),
      discount_percentage: Number(input.discountPercentage),
      badge_label: input.badgeLabel?.trim() || null,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    existingBreaks.push(newBreak);
    // Sort by min_quantity ascending
    existingBreaks.sort((a, b) => a.min_quantity - b.min_quantity);

    const { error: updateErr } = await supabase
      .from("stores")
      .update({
        theme_config: { ...tc, quantity_breaks: existingBreaks },
        updated_at: new Date().toISOString(),
      })
      .eq("id", ctx.storeId);

    if (updateErr) {
      return { success: false, error: updateErr.message };
    }

    revalidatePath("/dashboard/bundles");
    return { success: true, id: newBreakId };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to create volume discount." };
  }
}

export async function toggleQuantityBreak(id: string, currentState: boolean): Promise<ActionResult> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    // 1. Try relational table
    const { error } = await supabase
      .from("quantity_breaks")
      .update({ is_active: !currentState, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("store_id", ctx.storeId);

    if (!error) {
      revalidatePath("/dashboard/bundles");
      return { success: true };
    }

    // 2. Resilient fallback: update in theme_config.quantity_breaks
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    if (storeRow) {
      const tc = (storeRow.theme_config as any) || {};
      const existingBreaks: any[] = Array.isArray(tc.quantity_breaks) ? [...tc.quantity_breaks] : [];
      const updatedBreaks = existingBreaks.map((b) =>
        b.id === id ? { ...b, is_active: !currentState, updated_at: new Date().toISOString() } : b
      );

      await supabase
        .from("stores")
        .update({
          theme_config: { ...tc, quantity_breaks: updatedBreaks },
          updated_at: new Date().toISOString(),
        })
        .eq("id", ctx.storeId);
    }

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

    // 1. Try relational table
    const { error } = await supabase
      .from("quantity_breaks")
      .delete()
      .eq("id", id)
      .eq("store_id", ctx.storeId);

    if (!error) {
      revalidatePath("/dashboard/bundles");
      return { success: true };
    }

    // 2. Resilient fallback: delete from theme_config.quantity_breaks
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    if (storeRow) {
      const tc = (storeRow.theme_config as any) || {};
      const existingBreaks: any[] = Array.isArray(tc.quantity_breaks) ? [...tc.quantity_breaks] : [];
      const filteredBreaks = existingBreaks.filter((b) => b.id !== id);

      await supabase
        .from("stores")
        .update({
          theme_config: { ...tc, quantity_breaks: filteredBreaks },
          updated_at: new Date().toISOString(),
        })
        .eq("id", ctx.storeId);
    }

    revalidatePath("/dashboard/bundles");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to delete volume tier." };
  }
}
