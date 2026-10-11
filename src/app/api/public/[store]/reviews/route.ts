import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  });
}

/**
 * GET: Fetch verified customer reviews with agree/disagree counts
 * POST: Submit new review or vote (agree/disagree) — Requires customer profile
 */
export async function GET(
  req: Request,
  props: { params: Promise<{ store: string }> }
) {
  const { store: storeSlug } = await props.params;

  const url = new URL(req.url);
  const token = url.searchParams.get("token") || req.headers.get("authorization")?.replace("Bearer ", "");

  const supabase = createAdminClient();

  const { data: store } = await supabase
    .from("stores")
    .select("id, theme_config")
    .eq("slug", storeSlug)
    .single();

  if (!store) {
    return NextResponse.json({ error: "Store not found" }, { status: 404 });
  }

  // Find customer if token provided
  let currentCustomerId: string | null = null;
  if (token) {
    const { data: customer } = await supabase
      .from("customer_profiles")
      .select("id")
      .eq("store_id", store.id)
      .eq("session_token", token)
      .maybeSingle();
    if (customer) currentCustomerId = customer.id;
  }

  const tc = (store.theme_config as any) || {};
  const moderationMap: Record<string, any> = tc.review_moderation || {};

  // Fetch reviews with verified schema columns only
  const { data: rawReviews, error } = await supabase
    .from("store_reviews")
    .select("id, customer_name, customer_city, subject, comment, rating, agree_count, disagree_count, created_at, product_id")
    .eq("store_id", store.id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: "Failed to fetch reviews" }, { status: 500 });
  }

  // Filter out rejected reviews and sort pinned first
  const reviews = (rawReviews || [])
    .filter((r) => {
      const mod = moderationMap[r.id];
      return mod ? mod.status !== "rejected" : true;
    })
    .sort((a, b) => {
      const pinA = moderationMap[a.id]?.is_pinned ? 1 : 0;
      const pinB = moderationMap[b.id]?.is_pinned ? 1 : 0;
      return pinB - pinA;
    });

  // If user is authenticated, look up their votes
  let userVotesMap: Record<string, string> = {};
  if (currentCustomerId && reviews && reviews.length > 0) {
    const reviewIds = reviews.map((r) => r.id);
    const { data: votes } = await supabase
      .from("review_votes")
      .select("review_id, vote_type")
      .eq("customer_id", currentCustomerId)
      .in("review_id", reviewIds);

    if (votes) {
      votes.forEach((v) => {
        userVotesMap[v.review_id] = v.vote_type;
      });
    }
  }

  const payload = (reviews ?? []).map((r) => ({
    id: r.id,
    name: r.customer_name,
    address: r.customer_city || "Verified Client",
    subject: r.subject,
    comment: r.comment,
    rating: r.rating,
    agreeCount: r.agree_count || 0,
    disagreeCount: r.disagree_count || 0,
    userVote: userVotesMap[r.id] || null,
    createdAt: r.created_at,
  }));

  return NextResponse.json(
    { data: payload },
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    }
  );
}

export async function POST(
  req: Request,
  props: { params: Promise<{ store: string }> }
) {
  const { store: storeSlug } = await props.params;

  const rateCheck = checkRateLimit(getClientIp(req), 80);
  if (!rateCheck.allowed) return rateCheck.response;

  const supabase = createAdminClient();

  const { data: store } = await supabase
    .from("stores")
    .select("id, name")
    .eq("slug", storeSlug)
    .single();

  if (!store) {
    return NextResponse.json({ error: "Store not found" }, { status: 404 });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const token = body.sessionToken || req.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) {
    return NextResponse.json(
      { error: "You must create or sign in to your profile on this store to review or vote." },
      { status: 401, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  const { data: customer } = await supabase
    .from("customer_profiles")
    .select("id, name, shipping_address")
    .eq("store_id", store.id)
    .eq("session_token", token)
    .maybeSingle();

  if (!customer) {
    return NextResponse.json(
      { error: "Invalid profile session. Please log in again." },
      { status: 401, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  const { action } = body;

  // 1. SUBMIT REVIEW
  if (action === "submit_review") {
    const { subject, comment, rating, city } = body;

    if (!subject || !comment) {
      return NextResponse.json(
        { error: "Subject and comment are required." },
        { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const cleanRating = Math.max(1, Math.min(5, parseInt(rating, 10) || 5));

    const { data: newReview, error: insertError } = await supabase
      .from("store_reviews")
      .insert({
        store_id: store.id,
        customer_id: customer.id,
        customer_name: customer.name,
        customer_city: city ? city.trim() : (customer.shipping_address || "Verified Customer"),
        subject: subject.trim(),
        comment: comment.trim(),
        rating: cleanRating,
        agree_count: 0,
        disagree_count: 0,
      })
      .select("*")
      .single();

    if (insertError || !newReview) {
      console.error("Review insert error:", insertError);
      return NextResponse.json(
        { error: "Failed to post review." },
        { status: 500, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    // Trigger instant alert for store owner
    await supabase.from("store_notifications").insert({
      store_id: store.id,
      title: `New Review by ${customer.name}`,
      message: `"${newReview.subject}" — ★★★★★ (${cleanRating}/5 stars)`,
      type: "info",
      link: newReview.id,
      is_read: false,
    });

    return NextResponse.json(
      { success: true, review: newReview },
      { headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  // 2. VOTE AGREE / DISAGREE
  if (action === "vote") {
    const { reviewId, voteType } = body; // 'agree' | 'disagree'

    if (!reviewId || (voteType !== "agree" && voteType !== "disagree")) {
      return NextResponse.json(
        { error: "Invalid vote parameters." },
        { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const { data: review } = await supabase
      .from("store_reviews")
      .select("id, agree_count, disagree_count, subject")
      .eq("id", reviewId)
      .eq("store_id", store.id)
      .maybeSingle();

    if (!review) {
      return NextResponse.json(
        { error: "Review not found." },
        { status: 404, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    // Check existing vote
    const { data: existingVote } = await supabase
      .from("review_votes")
      .select("id, vote_type")
      .eq("review_id", review.id)
      .eq("customer_id", customer.id)
      .maybeSingle();

    let newAgree = review.agree_count || 0;
    let newDisagree = review.disagree_count || 0;

    if (existingVote) {
      if (existingVote.vote_type === voteType) {
        // Unvote (toggle off)
        await supabase.from("review_votes").delete().eq("id", existingVote.id);
        if (voteType === "agree") newAgree = Math.max(0, newAgree - 1);
        if (voteType === "disagree") newDisagree = Math.max(0, newDisagree - 1);
      } else {
        // Switch vote
        await supabase
          .from("review_votes")
          .update({ vote_type: voteType })
          .eq("id", existingVote.id);
        if (voteType === "agree") {
          newAgree++;
          newDisagree = Math.max(0, newDisagree - 1);
        } else {
          newDisagree++;
          newAgree = Math.max(0, newAgree - 1);
        }
      }
    } else {
      // New vote
      await supabase.from("review_votes").insert({
        review_id: review.id,
        customer_id: customer.id,
        vote_type: voteType,
      });
      if (voteType === "agree") newAgree++;
      if (voteType === "disagree") newDisagree++;
    }

    // Update review counts
    await supabase
      .from("store_reviews")
      .update({ agree_count: newAgree, disagree_count: newDisagree })
      .eq("id", review.id);

    // Notify store owner
    await supabase.from("store_notifications").insert({
      store_id: store.id,
      title: `Review Reaction by ${customer.name}`,
      message: `${customer.name} marked "${review.subject}" as ${voteType.toUpperCase()} (Agreed: ${newAgree}, Disagreed: ${newDisagree}).`,
      type: "info",
      link: review.id,
      is_read: false,
    });

    return NextResponse.json(
      {
        success: true,
        agreeCount: newAgree,
        disagreeCount: newDisagree,
        userVote: existingVote && existingVote.vote_type === voteType ? null : voteType,
      },
      { headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  return NextResponse.json(
    { error: "Unsupported action." },
    { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
  );
}
