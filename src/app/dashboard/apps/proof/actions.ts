"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { ProofService, ReviewStatus } from "@/lib/apps/proof/service";

async function verifyInstallation(storeId?: string) {
  const { storeId: ctxStoreId, client, ctx } = await getStoreAndClient();
  const targetStoreId = storeId || ctxStoreId;
  const appService = new AppMarketService(client);
  const installed = await appService.isAppInstalled(targetStoreId, "proof");
  if (!installed) {
    throw new Error("Proof application is not installed on this store");
  }
  return { supabase: client, appService, storeId: targetStoreId, userId: ctx.userId };
}

export async function getProofOverviewAction(
  storeId?: string,
  statusFilter?: ReviewStatus
) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new ProofService(supabase);
    const [reviews, analytics] = await Promise.all([
      service.getReviews(targetStoreId, { status: statusFilter }),
      service.getProofAnalytics(targetStoreId),
    ]);

    return {
      success: true,
      reviews,
      analytics,
    };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function moderateReviewAction(
  storeId: string,
  reviewId: string,
  action: "approved" | "rejected" | "hidden" | "marked_spam" | "featured",
  internalNote?: string
) {
  try {
    const { supabase, storeId: targetStoreId, userId } = await verifyInstallation(storeId);
    const service = new ProofService(supabase);
    const updated = await service.moderateReview(
      targetStoreId,
      reviewId,
      action,
      userId,
      internalNote
    );
    return { success: true, review: updated };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function replyToReviewAction(
  storeId: string,
  reviewId: string,
  replyText: string
) {
  try {
    const { supabase, storeId: targetStoreId, userId } = await verifyInstallation(storeId);
    const service = new ProofService(supabase);
    const updated = await service.replyToReview(
      targetStoreId,
      reviewId,
      replyText,
      userId
    );
    return { success: true, review: updated };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function submitProductReviewAction(
  storeId: string,
  params: {
    productId: string;
    customerId?: string | null;
    customerName: string;
    customerCity?: string | null;
    rating: number;
    subject?: string | null;
    comment: string;
    photos?: string[];
    orderId?: string | null;
  }
) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new ProofService(supabase);
    const review = await service.submitReview(targetStoreId, params);
    return { success: true, review };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function getPublicProductReviewsAction(
  storeId: string,
  productId: string
) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new ProofService(supabase);
    const data = await service.getPublicProductReviews(targetStoreId, productId);
    return { success: true, ...data };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
