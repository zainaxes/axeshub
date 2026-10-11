"use server";

import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/types";

async function updateModerationConfig(
  supabase: any,
  storeId: string,
  reviewId: string,
  updates: Record<string, any>
) {
  const { data: storeRow } = await supabase
    .from("stores")
    .select("theme_config")
    .eq("id", storeId)
    .single();

  if (storeRow) {
    const tc = (storeRow.theme_config as any) || {};
    const modMap = { ...(tc.review_moderation || {}) };
    modMap[reviewId] = {
      ...(modMap[reviewId] || {}),
      ...updates,
      updated_at: new Date().toISOString(),
    };

    await supabase
      .from("stores")
      .update({
        theme_config: { ...tc, review_moderation: modMap },
        updated_at: new Date().toISOString(),
      })
      .eq("id", storeId);
  }
}

export async function updateReviewStatus(
  reviewId: string,
  status: "published" | "pending" | "rejected"
): Promise<ActionResult> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    // 1. Try relational update if column exists
    const { error } = await supabase
      .from("store_reviews")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", reviewId)
      .eq("store_id", ctx.storeId);

    // 2. Fallback to review_moderation metadata in theme_config
    if (error) {
      await updateModerationConfig(supabase, ctx.storeId, reviewId, { status });
    }

    revalidatePath("/dashboard/reviews");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to update review status." };
  }
}

export async function toggleReviewPinned(
  reviewId: string,
  currentState: boolean
): Promise<ActionResult> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    // 1. Try relational update
    const { error } = await supabase
      .from("store_reviews")
      .update({ is_pinned: !currentState, updated_at: new Date().toISOString() })
      .eq("id", reviewId)
      .eq("store_id", ctx.storeId);

    // 2. Fallback to review_moderation metadata in theme_config
    if (error) {
      await updateModerationConfig(supabase, ctx.storeId, reviewId, { is_pinned: !currentState });
    }

    revalidatePath("/dashboard/reviews");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to update pin state." };
  }
}

export async function replyToReview(
  reviewId: string,
  replyText: string
): Promise<ActionResult> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized" };

    if (!replyText.trim()) {
      return { success: false, error: "Reply text cannot be empty." };
    }

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    // 1. Try relational update
    const { error } = await supabase
      .from("store_reviews")
      .update({
        merchant_reply: replyText.trim(),
        replied_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", reviewId)
      .eq("store_id", ctx.storeId);

    // 2. Fallback to review_moderation metadata in theme_config
    if (error) {
      await updateModerationConfig(supabase, ctx.storeId, reviewId, {
        merchant_reply: replyText.trim(),
        replied_at: new Date().toISOString(),
      });
    }

    revalidatePath("/dashboard/reviews");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to post reply." };
  }
}

export async function deleteReview(reviewId: string): Promise<ActionResult> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const { error } = await supabase
      .from("store_reviews")
      .delete()
      .eq("id", reviewId)
      .eq("store_id", ctx.storeId);

    if (error) return { success: false, error: error.message };

    // Clean up moderation config
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    if (storeRow) {
      const tc = (storeRow.theme_config as any) || {};
      const modMap = { ...(tc.review_moderation || {}) };
      delete modMap[reviewId];

      await supabase
        .from("stores")
        .update({
          theme_config: { ...tc, review_moderation: modMap },
          updated_at: new Date().toISOString(),
        })
        .eq("id", ctx.storeId);
    }

    revalidatePath("/dashboard/reviews");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to delete review." };
  }
}
