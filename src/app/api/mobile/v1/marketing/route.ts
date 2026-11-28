import { NextResponse } from "next/server";
import { resolveMobileStoreContext } from "@/lib/mobile/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const [couponsRes, discountsRes, abandonedRes] = await Promise.all([
      ctx.client
        .from("coupons")
        .select("*")
        .eq("store_id", ctx.storeId)
        .order("created_at", { ascending: false }),
      ctx.client
        .from("discounts")
        .select("*")
        .eq("store_id", ctx.storeId)
        .order("created_at", { ascending: false }),
      ctx.client
        .from("customer_profiles")
        .select("id, name, phone, email, cart_items, last_active_at")
        .eq("store_id", ctx.storeId)
        .not("cart_items", "is", null)
        .order("last_active_at", { ascending: false })
        .limit(30),
    ]);

    const abandonedCheckouts = (abandonedRes.data || []).filter(
      (c: any) => Array.isArray(c.cart_items) && c.cart_items.length > 0
    );

    return NextResponse.json({
      coupons: couponsRes.data || [],
      discounts: discountsRes.data || [],
      abandonedCheckouts,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed loading marketing" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json().catch(() => null);
    const code = String(body?.code || "").trim().toUpperCase();
    const discountType = ["percentage", "fixed", "free_shipping"].includes(body?.discountType)
      ? body.discountType
      : "percentage";
    const discountValue = Number(body?.discountValue || 0);
    const minOrderAmount = Number(body?.minOrderAmount || 0);
    const usageLimit = body?.usageLimit ? Number(body.usageLimit) : null;

    if (!code || code.length < 2) {
      return NextResponse.json({ error: "Coupon code must be at least 2 characters" }, { status: 400 });
    }
    if (discountType !== "free_shipping" && discountValue <= 0) {
      return NextResponse.json({ error: "Discount value must be greater than 0" }, { status: 400 });
    }
    if (discountType === "percentage" && discountValue > 100) {
      return NextResponse.json({ error: "Percentage discount cannot exceed 100%" }, { status: 400 });
    }

    const { data, error } = await ctx.client
      .from("coupons")
      .insert({
        store_id: ctx.storeId,
        code,
        discount_type: discountType,
        discount_value: discountType === "free_shipping" ? 0 : discountValue,
        min_order_amount: minOrderAmount,
        usage_limit: usageLimit,
        is_active: true,
        times_used: 0,
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true, coupon: data }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed creating coupon" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const body = await req.json().catch(() => null);
    if (!body?.id) return NextResponse.json({ error: "Coupon id required" }, { status: 400 });

    const { error } = await ctx.client
      .from("coupons")
      .update({ is_active: Boolean(body.isActive) })
      .eq("id", body.id)
      .eq("store_id", ctx.storeId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed toggling coupon" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Coupon id required" }, { status: 400 });

    const { error } = await ctx.client
      .from("coupons")
      .delete()
      .eq("id", id)
      .eq("store_id", ctx.storeId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed deleting coupon" }, { status: 500 });
  }
}
