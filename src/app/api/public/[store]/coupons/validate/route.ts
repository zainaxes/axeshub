import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}

export async function POST(
  req: Request,
  props: { params: Promise<{ store: string }> }
) {
  const { store: storeSlug } = await props.params;

  const rateCheck = checkRateLimit(getClientIp(req), 60);
  if (!rateCheck.allowed) return rateCheck.response;

  const supabase = createAdminClient();

  const { data: store, error: storeErr } = await supabase
    .from("stores")
    .select("id")
    .eq("slug", storeSlug)
    .single();

  if (storeErr || !store) {
    return NextResponse.json(
      { valid: false, error: "Store not found" },
      { status: 404, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { valid: false, error: "Invalid JSON body" },
      { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  const { code, subtotal = 0 } = body;

  if (!code || typeof code !== "string" || !code.trim()) {
    return NextResponse.json(
      { valid: false, error: "Please enter a valid coupon code" },
      { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  const cleanCode = code.trim().toUpperCase();

  const { data: coupon, error: coupErr } = await supabase
    .from("coupons")
    .select("*")
    .eq("store_id", store.id)
    .ilike("code", cleanCode)
    .eq("is_active", true)
    .maybeSingle();

  if (coupErr || !coupon) {
    return NextResponse.json(
      { valid: false, error: "Invalid or expired coupon code" },
      { status: 404, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  // Expiry check
  if (coupon.expires_at && new Date(coupon.expires_at).getTime() < Date.now()) {
    return NextResponse.json(
      { valid: false, error: "This promo code has expired" },
      { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  // Usage limit check
  if (coupon.usage_limit !== null && coupon.times_used >= coupon.usage_limit) {
    return NextResponse.json(
      { valid: false, error: "This promo code has reached its maximum redemptions" },
      { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  // Minimum order spend check
  const orderSubtotal = Number(subtotal) || 0;
  if (orderSubtotal < Number(coupon.min_order_amount)) {
    return NextResponse.json(
      {
        valid: false,
        error: `Minimum cart amount of Rs. ${Number(coupon.min_order_amount).toLocaleString()} required to use this code`,
      },
      { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  // Calculate discount amount
  let discountAmount = 0;
  if (coupon.discount_type === "percentage") {
    discountAmount = Math.round((orderSubtotal * Number(coupon.discount_value)) / 100);
  } else if (coupon.discount_type === "fixed") {
    discountAmount = Math.min(orderSubtotal, Number(coupon.discount_value));
  } else if (coupon.discount_type === "free_shipping") {
    discountAmount = 0; // Handled in shipping fee
  }

  return NextResponse.json(
    {
      valid: true,
      code: coupon.code,
      discountType: coupon.discount_type,
      discountValue: Number(coupon.discount_value),
      discountAmount,
      message: `Code ${coupon.code} applied successfully!`,
    },
    {
      status: 200,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store",
      },
    }
  );
}
