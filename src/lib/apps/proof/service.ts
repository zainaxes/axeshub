import { SupabaseClient } from "@supabase/supabase-js";

export type ReviewStatus = "pending" | "approved" | "rejected" | "spam" | "hidden";

export interface StoreReview {
  id: string;
  store_id: string;
  customer_id?: string | null;
  customer_name: string;
  customer_city?: string | null;
  product_id: string;
  subject?: string | null;
  comment: string;
  rating: number; // 1 to 5
  status: ReviewStatus;
  is_verified_purchase: boolean;
  order_id?: string | null;
  merchant_reply?: string | null;
  merchant_replied_at?: string | null;
  is_featured: boolean;
  photos: string[];
  agree_count?: number;
  disagree_count?: number;
  created_at: string;
  updated_at: string;
  product?: {
    id: string;
    title: string;
    thumbnail?: string;
  };
}

export interface ReviewRatingSummary {
  averageRating: number;
  totalReviews: number;
  verifiedCount: number;
  ratingDistribution: {
    5: number;
    4: number;
    3: number;
    2: number;
    1: number;
  };
}

export interface ProofAnalytics {
  totalReviews: number;
  pendingModeration: number;
  approvedReviews: number;
  averageStoreRating: number;
  verifiedPurchaseRatio: number;
}

export class ProofService {
  constructor(private supabase: SupabaseClient) {}

  /**
   * List reviews with optional status/product filtering
   */
  async getReviews(
    storeId: string,
    options?: {
      status?: ReviewStatus;
      productId?: string;
      limit?: number;
      offset?: number;
    }
  ): Promise<StoreReview[]> {
    let query = this.supabase
      .from("store_reviews")
      .select(`
        *,
        product:products (
          id,
          title,
          thumbnail
        )
      `)
      .eq("store_id", storeId);

    if (options?.status) {
      query = query.eq("status", options.status);
    }
    if (options?.productId) {
      query = query.eq("product_id", options.productId);
    }

    query = query
      .order("created_at", { ascending: false })
      .range(options?.offset || 0, (options?.offset || 0) + (options?.limit || 50) - 1);

    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as StoreReview[];
  }

  /**
   * Storefront public reviews — ONLY returns approved reviews
   */
  async getPublicProductReviews(
    storeId: string,
    productId: string
  ): Promise<{ reviews: StoreReview[]; summary: ReviewRatingSummary }> {
    const { data, error } = await this.supabase
      .from("store_reviews")
      .select("*")
      .eq("store_id", storeId)
      .eq("product_id", productId)
      .eq("status", "approved")
      .order("is_featured", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) throw error;
    const reviews = (data || []) as StoreReview[];

    const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let ratingSum = 0;
    let verifiedCount = 0;

    for (const r of reviews) {
      const star = Math.max(1, Math.min(5, r.rating)) as 1 | 2 | 3 | 4 | 5;
      distribution[star] = (distribution[star] || 0) + 1;
      ratingSum += r.rating;
      if (r.is_verified_purchase) {
        verifiedCount++;
      }
    }

    const totalReviews = reviews.length;
    const averageRating = totalReviews > 0 ? parseFloat((ratingSum / totalReviews).toFixed(1)) : 0;

    return {
      reviews,
      summary: {
        averageRating,
        totalReviews,
        verifiedCount,
        ratingDistribution: distribution,
      },
    };
  }

  /**
   * Submit review with server-authoritative Verified Purchase verification
   */
  async submitReview(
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
  ): Promise<StoreReview> {
    const ratingClamped = Math.max(1, Math.min(5, Math.round(params.rating)));

    // Server verifies if this customer actually purchased this product in a completed/paid order
    let isVerifiedPurchase = false;
    let verifiedOrderId = params.orderId || null;

    if (params.customerId || params.orderId) {
      let query = this.supabase
        .from("orders")
        .select(`
          id,
          status,
          payment_status,
          order_items!inner(product_id)
        `)
        .eq("store_id", storeId)
        .eq("order_items.product_id", params.productId);

      if (params.orderId) {
        query = query.eq("id", params.orderId);
      }
      if (params.customerId) {
        query = query.eq("customer_id", params.customerId);
      }

      const { data: matchedOrders } = await query;
      if (matchedOrders && matchedOrders.length > 0) {
        const eligible = matchedOrders.find(
          (o) => o.status === "completed" || o.payment_status === "paid"
        );
        if (eligible) {
          isVerifiedPurchase = true;
          verifiedOrderId = eligible.id;
        }
      }
    }

    const { data: created, error } = await this.supabase
      .from("store_reviews")
      .insert({
        store_id: storeId,
        product_id: params.productId,
        customer_id: params.customerId || null,
        customer_name: params.customerName.trim(),
        customer_city: params.customerCity?.trim() || null,
        rating: ratingClamped,
        subject: params.subject?.trim() || null,
        comment: params.comment.trim(),
        status: "pending", // Default to moderation queue
        is_verified_purchase: isVerifiedPurchase,
        order_id: verifiedOrderId,
        photos: params.photos || [],
      })
      .select()
      .single();

    if (error) throw error;
    return created as StoreReview;
  }

  /**
   * Moderate review (Approve, Reject, Hide, Mark Spam, Feature)
   */
  async moderateReview(
    storeId: string,
    reviewId: string,
    action: "approved" | "rejected" | "hidden" | "marked_spam" | "featured",
    actorId?: string,
    internalNote?: string
  ): Promise<StoreReview> {
    const updates: Partial<StoreReview> = {};
    if (action === "approved") updates.status = "approved";
    if (action === "rejected") updates.status = "rejected";
    if (action === "hidden") updates.status = "hidden";
    if (action === "marked_spam") updates.status = "spam";
    if (action === "featured") updates.is_featured = true;

    const { data: updated, error } = await this.supabase
      .from("store_reviews")
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq("store_id", storeId)
      .eq("id", reviewId)
      .select()
      .single();

    if (error) throw error;

    // Log moderation audit event
    await this.supabase.from("review_moderation_events").insert({
      store_id: storeId,
      review_id: reviewId,
      actor_id: actorId || null,
      action,
      internal_note: internalNote || null,
    });

    return updated as StoreReview;
  }

  /**
   * Add official merchant response to review
   */
  async replyToReview(
    storeId: string,
    reviewId: string,
    replyText: string,
    actorId?: string
  ): Promise<StoreReview> {
    const { data: updated, error } = await this.supabase
      .from("store_reviews")
      .update({
        merchant_reply: replyText.trim(),
        merchant_replied_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("store_id", storeId)
      .eq("id", reviewId)
      .select()
      .single();

    if (error) throw error;

    await this.supabase.from("review_moderation_events").insert({
      store_id: storeId,
      review_id: reviewId,
      actor_id: actorId || null,
      action: "replied",
      internal_note: "Merchant reply posted",
    });

    return updated as StoreReview;
  }

  /**
   * Overview analytics
   */
  async getProofAnalytics(storeId: string): Promise<ProofAnalytics> {
    const { data: allReviews } = await this.supabase
      .from("store_reviews")
      .select("rating, status, is_verified_purchase")
      .eq("store_id", storeId);

    const reviews = allReviews || [];
    const totalReviews = reviews.length;
    const pendingModeration = reviews.filter((r) => r.status === "pending").length;
    const approvedReviews = reviews.filter((r) => r.status === "approved").length;
    const verifiedCount = reviews.filter((r) => r.is_verified_purchase).length;

    const approvedList = reviews.filter((r) => r.status === "approved");
    const avgRating =
      approvedList.length > 0
        ? parseFloat(
            (
              approvedList.reduce((sum, r) => sum + r.rating, 0) /
              approvedList.length
            ).toFixed(1)
          )
        : 5.0;

    const verifiedRatio =
      totalReviews > 0 ? parseFloat(((verifiedCount / totalReviews) * 100).toFixed(1)) : 0;

    return {
      totalReviews,
      pendingModeration,
      approvedReviews,
      averageStoreRating: avgRating,
      verifiedPurchaseRatio: verifiedRatio,
    };
  }
}
