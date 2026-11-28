import { NextResponse } from "next/server";
import { resolveMobileStoreContext } from "@/lib/mobile/auth";
import { enforcePermission } from "@/lib/settings/rbac";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    await enforcePermission(ctx.storeId, ctx.userId, "customers.view");

    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim() || "";
    const customerId = searchParams.get("id")?.trim() || "";

    if (customerId) {
      const { data: customer, error } = await ctx.client
        .from("customer_profiles")
        .select("*")
        .eq("id", customerId)
        .eq("store_id", ctx.storeId)
        .maybeSingle();

      if (error || !customer) {
        return NextResponse.json({ error: "Customer not found" }, { status: 404 });
      }

      const { data: orders } = await ctx.client
        .from("orders")
        .select("id, order_code, order_number, total_price, fulfillment_status, payment_status, created_at")
        .eq("store_id", ctx.storeId)
        .ilike("customer_email", customer.email || "")
        .order("created_at", { ascending: false })
        .limit(50);

      return NextResponse.json({ customer, orders: orders || [] });
    }

    let query = ctx.client
      .from("customer_profiles")
      .select("id, name, email, phone, shipping_address, cart_items, last_active_at, created_at")
      .eq("store_id", ctx.storeId)
      .order("created_at", { ascending: false })
      .limit(100);

    if (q) {
      const safeQ = q.slice(0, 100).replace(/[%_]/g, "");
      query = query.or(`name.ilike.%${safeQ}%,email.ilike.%${safeQ}%,phone.ilike.%${safeQ}%`);
    }

    const [custRes, ordersRes] = await Promise.all([
      query,
      ctx.client
        .from("orders")
        .select("customer_email, total_price")
        .eq("store_id", ctx.storeId),
    ]);

    if (custRes.error) {
      return NextResponse.json({ error: custRes.error.message }, { status: 500 });
    }

    const statsMap: Record<string, { count: number; totalSpent: number }> = {};
    for (const o of ordersRes.data || []) {
      if (o.customer_email) {
        const key = o.customer_email.toLowerCase().trim();
        if (!statsMap[key]) statsMap[key] = { count: 0, totalSpent: 0 };
        statsMap[key].count += 1;
        statsMap[key].totalSpent += Number(o.total_price) || 0;
      }
    }

    const customers = (custRes.data || []).map((c: any) => {
      const stats = c.email ? statsMap[c.email.toLowerCase().trim()] : undefined;
      return {
        ...c,
        ordersCount: stats?.count || 0,
        totalSpent: stats?.totalSpent || 0,
        abandonedCartCount: Array.isArray(c.cart_items) ? c.cart_items.length : 0,
      };
    });

    return NextResponse.json({ customers });
  } catch (err: any) {
    const status = String(err?.message || "").toLowerCase().includes("access denied") ? 403 : 500;
    return NextResponse.json({ error: err?.message || "Failed loading customers" }, { status });
  }
}
