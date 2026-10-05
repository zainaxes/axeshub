"use server";

import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/types";

export async function updateReviewStatus(
  reviewId: string,
  status: "published" | "pending" | "rejected"
): Promise<ActionResult> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const { error } = await supabase
      .from("store_reviews")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", reviewId)
      .eq("store_id", ctx.storeId);

    if (error) return { success: false, error: error.message };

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

    const { error } = await supabase
      .from("store_reviews")
      .update({ is_pinned: !currentState, updated_at: new Date().toISOString() })
      .eq("id", reviewId)
      .eq("store_id", ctx.storeId);

    if (error) return { success: false, error: error.message };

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

    const { error } = await supabase
      .from("store_reviews")
      .update({
        merchant_reply: replyText.trim(),
        replied_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", reviewId)
      .eq("store_id", ctx.storeId);

    if (error) return { success: false, error: error.message };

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

    revalidatePath("/dashboard/reviews");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to delete review." };
  }
}
