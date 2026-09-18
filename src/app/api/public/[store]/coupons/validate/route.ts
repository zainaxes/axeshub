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
    .select("id, name, slug, theme_config")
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

  // 1. Check database coupons table
  let activeCoupon: {
    id: string;
    code: string;
    discount_type: string;
    discount_value: number;
    min_order_amount: number;
    usage_limit: number | null;
    times_used: number;
    expires_at: string | null;
  } | null = null;

  const { data: dbCoupon } = await supabase
    .from("coupons")
    .select("*")
    .eq("store_id", store.id)
    .ilike("code", cleanCode)
    .eq("is_active", true)
    .maybeSingle();

  if (dbCoupon) {
    activeCoupon = {
      id: dbCoupon.id,
      code: dbCoupon.code,
      discount_type: dbCoupon.discount_type,
      discount_value: Number(dbCoupon.discount_value),
      min_order_amount: Number(dbCoupon.min_order_amount || 0),
      usage_limit: dbCoupon.usage_limit,
      times_used: dbCoupon.times_used || 0,
      expires_at: dbCoupon.expires_at,
    };
  } else {
    // 2. Fallback: Check store theme_config.coupons (created by Android app)
    const tc = (store.theme_config as any) || {};
    const couponsList: any[] = Array.isArray(tc.coupons) ? tc.coupons : [];
    const tcCoupon = couponsList.find(
      (c) => (c.code || "").trim().toUpperCase() === cleanCode && c.isActive !== false
    );

    if (tcCoupon) {
      activeCoupon = {
        id: tcCoupon.id || `tc_${cleanCode}`,
        code: (tcCoupon.code || cleanCode).toUpperCase(),
        discount_type: tcCoupon.discountType || "percentage",
        discount_value: Number(tcCoupon.discountValue || 0),
        min_order_amount: Number(tcCoupon.minOrderAmount || 0),
        usage_limit: tcCoupon.usageLimit ?? null,
        times_used: Number(tcCoupon.timesUsed || 0),
        expires_at: tcCoupon.expiresAt || null,
      };
    } else {
      // 3. Fallback: Check countdown timer promo code
      const timer = tc.countdownTimer;
      const timerCode = (timer?.discountCode || "").trim().toUpperCase();
      if (timer?.enabled && timerCode && timerCode === cleanCode) {
        activeCoupon = {
          id: `promo_${cleanCode}`,
          code: cleanCode,
          discount_type: "percentage",
          discount_value: 15,
          min_order_amount: 0,
          usage_limit: null,
          times_used: 0,
          expires_at: null,
        };
      }
    }
  }

  if (!activeCoupon) {
    return NextResponse.json(
      { valid: false, error: "Invalid or expired coupon code" },
      { status: 404, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  // Expiry check
  if (activeCoupon.expires_at && new Date(activeCoupon.expires_at).getTime() < Date.now()) {
    return NextResponse.json(
      { valid: false, error: "This promo code has expired" },
      { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  // Usage limit check
  if (activeCoupon.usage_limit !== null && activeCoupon.times_used >= activeCoupon.usage_limit) {
    return NextResponse.json(
      { valid: false, error: "This promo code has reached its maximum redemptions" },
      { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  // Minimum order spend check
  const orderSubtotal = Number(subtotal) || 0;
  if (orderSubtotal < Number(activeCoupon.min_order_amount)) {
    return NextResponse.json(
      {
        valid: false,
        error: `Minimum cart amount of Rs. ${Number(activeCoupon.min_order_amount).toLocaleString()} required to use this code`,
      },
      { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  // Calculate discount amount
  let discountAmount = 0;
  if (activeCoupon.discount_type === "percentage") {
    discountAmount = Math.round((orderSubtotal * Number(activeCoupon.discount_value)) / 100);
  } else if (activeCoupon.discount_type === "fixed") {
    discountAmount = Math.min(orderSubtotal, Number(activeCoupon.discount_value));
  } else if (activeCoupon.discount_type === "free_shipping") {
    discountAmount = 0; // Handled in shipping fee
  }

  const finalTotal = Math.max(0, orderSubtotal - discountAmount);

  return NextResponse.json(
    {
      valid: true,
      // Flat properties for web engine and mobile clients
      code: activeCoupon.code,
      discountType: activeCoupon.discount_type,
      discountValue: Number(activeCoupon.discount_value),
      discountAmount,
      discount: discountAmount,
      finalTotal,
      message: `Code ${activeCoupon.code} applied successfully!`,
      // Nested coupon object for storefront app.js compatibility
      coupon: {
        id: activeCoupon.id,
        code: activeCoupon.code,
        discountType: activeCoupon.discount_type,
        discountValue: Number(activeCoupon.discount_value),
        minOrderAmount: activeCoupon.min_order_amount,
        usageLimit: activeCoupon.usage_limit,
      },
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
