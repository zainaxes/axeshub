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
      status,
      is_verified_buyer,
      is_pinned,
      merchant_reply,
      replied_at,
      created_at,
      updated_at,
      product:product_id ( id, name )
    `)
    .eq("store_id", ctx.storeId)
    .order("created_at", { ascending: false });

  if (searchParams.status && searchParams.status !== "all") {
    query = query.eq("status", searchParams.status);
  }

  if (searchParams.rating && searchParams.rating !== "all") {
    query = query.eq("rating", parseInt(searchParams.rating, 10));
  }

  const { data: reviewsData } = await query;
  const reviews: StoreReview[] = (reviewsData as any) || [];

  return (
    <div className="space-y-6">
      <ReviewManager reviews={reviews} currentStatus={searchParams.status || "all"} currentRating={searchParams.rating || "all"} />
    </div>
  );
}
