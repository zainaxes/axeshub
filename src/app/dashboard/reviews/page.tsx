import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { ReviewManager } from "./review-manager";
import type { StoreReview } from "@/lib/types";

export const dynamic = "force-dynamic";

interface SearchParams {
  status?: string;
  rating?: string;
}

export default async function ReviewsDashboardPage(props: {
  searchParams: Promise<SearchParams>;
}) {
  const searchParams = await props.searchParams;
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  if (ctx.isSuperAdmin && !ctx.isManagingStore) {
    redirect("/dashboard/admin/stores");
  }

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // 1. Fetch moderation metadata from store theme_config
  const { data: storeRow } = await supabase
    .from("stores")
    .select("theme_config")
    .eq("id", ctx.storeId)
    .single();

  const tc = (storeRow?.theme_config as any) || {};
  const moderationMap: Record<string, any> = tc.review_moderation || {};

  // 2. Fetch reviews with verified schema columns only
  let query = supabase
    .from("store_reviews")
    .select(`
      id,
      store_id,
      customer_id,
      customer_name,
      customer_city,
      product_id,
      subject,
      comment,
      rating,
      agree_count,
      disagree_count,
      created_at,
      updated_at,
      product:product_id ( id, name )
    `)
    .eq("store_id", ctx.storeId)
    .order("created_at", { ascending: false });

  if (searchParams.rating && searchParams.rating !== "all") {
    query = query.eq("rating", parseInt(searchParams.rating, 10));
  }

  const { data: reviewsData } = await query;
  const rawReviews: any[] = reviewsData || [];

  // 3. Merge each review with its moderation state
  let reviews: StoreReview[] = rawReviews.map((r) => {
    const mod = moderationMap[r.id] || {};
    return {
      ...r,
      status: mod.status || "published",
      is_verified_buyer: mod.is_verified_buyer ?? true,
      is_pinned: !!mod.is_pinned,
      merchant_reply: mod.merchant_reply || null,
      replied_at: mod.replied_at || null,
    };
  });

  // 4. Apply status filter in memory
  if (searchParams.status && searchParams.status !== "all") {
    reviews = reviews.filter((r) => r.status === searchParams.status);
  }

  // Sort pinned reviews first
  reviews.sort((a, b) => (b.is_pinned ? 1 : 0) - (a.is_pinned ? 1 : 0));

  return (
    <div className="space-y-6">
      <ReviewManager
        reviews={reviews}
        currentStatus={searchParams.status || "all"}
        currentRating={searchParams.rating || "all"}
      />
    </div>
  );
}
