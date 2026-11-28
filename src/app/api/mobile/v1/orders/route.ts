import { NextResponse } from "next/server";
import { resolveMobileStoreContext } from "@/lib/mobile/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status")?.trim() || "";
    const payment = searchParams.get("payment")?.trim() || "";
    const q = searchParams.get("q")?.trim() || "";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const pageSize = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") || "25", 10) || 25));
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    let query = ctx.client
      .from("orders")
      .select(
        "id, order_number, order_code, customer_name, customer_phone, customer_email, city, total_price, subtotal, discount_amount, shipping_fee, payment_method, payment_status, fulfillment_status, courier_name, tracking_number, created_at",
        { count: "exact" }
      )
      .eq("store_id", ctx.storeId)
      .order("created_at", { ascending: false });

    if (status && status !== "all") {
      query = query.eq("fulfillment_status", status);
    }
    if (payment && payment !== "all") {
      query = query.eq("payment_status", payment);
    }
    if (q) {
      const safeQ = q.slice(0, 100).replace(/[%_]/g, "");
      query = query.or(
        `order_code.ilike.%${safeQ}%,customer_name.ilike.%${safeQ}%,customer_phone.ilike.%${safeQ}%`
      );
    }

    const { data, count, error } = await query.range(from, to);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      orders: data || [],
      total: count || 0,
      page,
      pageSize,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed loading orders" }, { status: 500 });
  }
}
