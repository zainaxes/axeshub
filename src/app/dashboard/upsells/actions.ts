"use server";

import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { revalidatePath } from "next/cache";
import crypto from "crypto";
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

    if (input.discountType === "percentage") {
      if (input.discountValue <= 0 || input.discountValue > 100) {
        return { success: false, error: "Percentage discount must be between 1 and 100." };
      }
    } else if (input.discountType === "fixed") {
      if (input.discountValue < 0) {
        return { success: false, error: "Fixed discount amount cannot be negative." };
      }
    }

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    // Verify offered product belongs to this store (IDOR resistance)
    const { data: offerProd } = await supabase
      .from("products")
      .select("id")
      .eq("id", input.offerProductId)
      .eq("store_id", ctx.storeId)
      .maybeSingle();

    if (!offerProd) {
      return { success: false, error: "Selected offer product not found or does not belong to this store." };
    }

    // Verify trigger product if provided
    if (input.triggerProductId) {
      const { data: triggerProd } = await supabase
        .from("products")
        .select("id")
        .eq("id", input.triggerProductId)
        .eq("store_id", ctx.storeId)
        .maybeSingle();

      if (!triggerProd) {
        return { success: false, error: "Selected trigger product not found or does not belong to this store." };
      }
    }

    // 1. Try relational upsell_offers table first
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

    if (!error && data) {
      revalidatePath("/dashboard/upsells");
      return { success: true, id: data.id };
    }

    // 2. Resilient fallback: store in theme_config.upsell_offers
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    if (!storeRow) {
      return { success: false, error: "Failed to locate store record." };
    }

    const tc = (storeRow.theme_config as any) || {};
    const existingOffers: any[] = Array.isArray(tc.upsell_offers) ? [...tc.upsell_offers] : [];
    const newOfferId = crypto.randomUUID();

    const newOffer = {
      id: newOfferId,
      store_id: ctx.storeId,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      offer_type: input.offerType,
      trigger_product_id: input.triggerProductId || null,
      offer_product_id: input.offerProductId,
      discount_type: input.discountType,
      discount_value: input.discountValue || 0,
      is_active: true,
      impressions_count: 0,
      conversions_count: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    existingOffers.unshift(newOffer);

    const { error: updateErr } = await supabase
      .from("stores")
      .update({
        theme_config: { ...tc, upsell_offers: existingOffers },
        updated_at: new Date().toISOString(),
      })
      .eq("id", ctx.storeId);

    if (updateErr) {
      return { success: false, error: updateErr.message };
    }

    revalidatePath("/dashboard/upsells");
    return { success: true, id: newOfferId };
  } catch (err: any) {
    return { success: false, error: err.message || "An unexpected error occurred." };
  }
}

export async function toggleUpsellActive(id: string, currentState: boolean): Promise<ActionResult> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    // 1. Try relational table
    const { error } = await supabase
      .from("upsell_offers")
      .update({ is_active: !currentState, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("store_id", ctx.storeId);

    if (!error) {
      revalidatePath("/dashboard/upsells");
      return { success: true };
    }

    // 2. Resilient fallback: update theme_config.upsell_offers
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    if (storeRow) {
      const tc = (storeRow.theme_config as any) || {};
      const existingOffers: any[] = Array.isArray(tc.upsell_offers) ? [...tc.upsell_offers] : [];
      const updatedOffers = existingOffers.map((o) =>
        o.id === id ? { ...o, is_active: !currentState, updated_at: new Date().toISOString() } : o
      );

      await supabase
        .from("stores")
        .update({
          theme_config: { ...tc, upsell_offers: updatedOffers },
          updated_at: new Date().toISOString(),
        })
        .eq("id", ctx.storeId);
    }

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

    // 1. Try relational table
    const { error } = await supabase
      .from("upsell_offers")
      .delete()
      .eq("id", id)
      .eq("store_id", ctx.storeId);

    if (!error) {
      revalidatePath("/dashboard/upsells");
      return { success: true };
    }

    // 2. Resilient fallback: remove from theme_config.upsell_offers
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    if (storeRow) {
      const tc = (storeRow.theme_config as any) || {};
      const existingOffers: any[] = Array.isArray(tc.upsell_offers) ? [...tc.upsell_offers] : [];
      const filteredOffers = existingOffers.filter((o) => o.id !== id);

      await supabase
        .from("stores")
        .update({
          theme_config: { ...tc, upsell_offers: filteredOffers },
          updated_at: new Date().toISOString(),
        })
        .eq("id", ctx.storeId);
    }

    revalidatePath("/dashboard/upsells");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to delete offer." };
  }
}
