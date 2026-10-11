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
    .select("id, theme_config")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (!store) {
    return NextResponse.json({ error: "Store not found" }, { status: 404 });
  }

  let finalOffers: any[] = [];

  // 1. Try relational upsell_offers table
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
    query = query.or(`trigger_product_id.eq.${productId},trigger_product_id.is.null`);
  }

  const { data: offers, error } = await query.order("created_at", { ascending: false });

  if (!error && offers) {
    finalOffers = offers;
  } else {
    // 2. Resilient fallback: read from store theme_config.upsell_offers
    const tc = (store.theme_config as any) || {};
    const rawOffers: any[] = Array.isArray(tc.upsell_offers) ? tc.upsell_offers : [];

    const activeFiltered = rawOffers.filter((o) => {
      if (o.is_active === false) return false;
      if (offerType && o.offer_type !== offerType) return false;
      if (productId && o.trigger_product_id && o.trigger_product_id !== productId) return false;
      return true;
    });

    if (activeFiltered.length > 0) {
      const offerProductIds = activeFiltered.map((o) => o.offer_product_id).filter(Boolean);
      const { data: prods } = await supabase
        .from("products")
        .select(`
          id,
          name,
          slug,
          price,
          sale_price,
          stock_quantity,
          product_images ( id, storage_path, sort_order )
        `)
        .in("id", offerProductIds);

      const prodMap = new Map((prods || []).map((p) => [p.id, p]));

      finalOffers = activeFiltered.map((o) => ({
        id: o.id,
        title: o.title,
        description: o.description,
        offer_type: o.offer_type,
        discount_type: o.discount_type,
        discount_value: o.discount_value,
        trigger_product_id: o.trigger_product_id,
        offer_product: prodMap.get(o.offer_product_id) || null,
      }));
    }
  }

  // Increment impressions async for analytics tracking if supported
  if (finalOffers.length > 0) {
    const offerIds = finalOffers.map((o) => o.id);
    Promise.resolve(supabase.rpc("increment_upsell_impressions", { offer_ids: offerIds })).catch(() => {});
  }

  return NextResponse.json(
    { offers: finalOffers },
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
      },
    }
  );
}
