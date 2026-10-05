import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}

/**
 * GET /api/public/[store]/upsells?productId=xyz&type=product_addon|checkout_bump
 * Public API for storefront to fetch active upsell & cross-sell offers.
 */
export async function GET(
  req: Request,
  props: { params: Promise<{ store: string }> }
) {
  const { store: storeSlug } = await props.params;
  const url = new URL(req.url);
  const productId = url.searchParams.get("productId");
  const offerType = url.searchParams.get("type"); // product_addon | checkout_bump | frequently_bought_together

  const supabase = createAdminClient();

  const { data: store } = await supabase
    .from("stores")
    .select("id")
    .eq("slug", storeSlug)
    .single();

  if (!store) {
    return NextResponse.json({ error: "Store not found" }, { status: 404 });
  }

  let query = supabase
    .from("upsell_offers")
    .select(`
      id,
      title,
      description,
      offer_type,
      discount_type,
      discount_value,
      trigger_product_id,
      offer_product:offer_product_id (
        id,
        name,
        slug,
        price,
        sale_price,
        stock_quantity,
        product_images ( id, storage_path, sort_order )
      )
    `)
    .eq("store_id", store.id)
    .eq("is_active", true);

  if (offerType) {
    query = query.eq("offer_type", offerType);
  }

  if (productId) {
    // Return offers matching this product OR global offers (trigger_product_id is null)
    query = query.or(`trigger_product_id.eq.${productId},trigger_product_id.is.null`);
  }

  const { data: offers, error } = await query.order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Increment impressions async for analytics tracking
  if (offers && offers.length > 0) {
    const offerIds = offers.map((o) => o.id);
    // Fire and forget impression update
    Promise.resolve(supabase.rpc("increment_upsell_impressions", { offer_ids: offerIds })).catch(() => {});
  }

  return NextResponse.json(
    { offers: offers || [] },
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
      },
    }
  );
}
