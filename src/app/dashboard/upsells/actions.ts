"use server";

import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { revalidatePath } from "next/cache";
import type { ActionResult, UpsellDiscountType, UpsellOfferType } from "@/lib/types";

export interface CreateUpsellInput {
  title: string;
  description?: string;
  offerType: UpsellOfferType;
  triggerProductId?: string | null;
  offerProductId: string;
  discountType: UpsellDiscountType;
  discountValue: number;
}

export async function createUpsellOffer(input: CreateUpsellInput): Promise<ActionResult & { id?: string }> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized" };

    if (!input.title.trim()) {
      return { success: false, error: "Offer title is required." };
    }

    if (!input.offerProductId) {
      return { success: false, error: "Please select a product to offer." };
    }

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const { data, error } = await supabase
      .from("upsell_offers")
      .insert({
        store_id: ctx.storeId,
        title: input.title.trim(),
        description: input.description?.trim() || null,
        offer_type: input.offerType,
        trigger_product_id: input.triggerProductId || null,
        offer_product_id: input.offerProductId,
        discount_type: input.discountType,
        discount_value: input.discountValue || 0,
        is_active: true,
      })
      .select("id")
      .single();

    if (error) {
      console.error("createUpsellOffer error:", error);
      return { success: false, error: error.message };
    }

    revalidatePath("/dashboard/upsells");
    return { success: true, id: data.id };
  } catch (err: any) {
    return { success: false, error: err.message || "An unexpected error occurred." };
  }
}

export async function toggleUpsellActive(id: string, currentState: boolean): Promise<ActionResult> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const { error } = await supabase
      .from("upsell_offers")
      .update({ is_active: !currentState, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("store_id", ctx.storeId);

    if (error) return { success: false, error: error.message };

    revalidatePath("/dashboard/upsells");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to update offer." };
  }
}

export async function deleteUpsellOffer(id: string): Promise<ActionResult> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const { error } = await supabase
      .from("upsell_offers")
      .delete()
      .eq("id", id)
      .eq("store_id", ctx.storeId);

    if (error) return { success: false, error: error.message };

    revalidatePath("/dashboard/upsells");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to delete offer." };
  }
}
