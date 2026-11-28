import { NextResponse } from "next/server";
import { resolveMobileStoreContext } from "@/lib/mobile/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const daysParam = parseInt(searchParams.get("days") || "14", 10);
    const days = [7, 14, 30, 90].includes(daysParam) ? daysParam : 14;
    const cutoff = new Date(Date.now() - days * 86400000);

    const [ordersRes, itemsRes, storeRes] = await Promise.all([
      ctx.client
        .from("orders")
        .select(
          "id, total_price, subtotal, shipping_fee, discount_amount, fulfillment_status, payment_status, customer_email, created_at"
        )
        .eq("store_id", ctx.storeId)
        .gte("created_at", cutoff.toISOString())
        .order("created_at", { ascending: true }),
      ctx.client
        .from("order_items")
        .select("order_id, product_id, product_name, quantity, line_total")
        .eq("store_id", ctx.storeId),
      ctx.client.from("stores").select("currency, theme_config").eq("id", ctx.storeId).maybeSingle(),
    ]);

    const orders = ordersRes.data || [];
    const items = itemsRes.data || [];
    const tc = (storeRes.data?.theme_config as Record<string, any>) || {};
    const taxRate = Number(tc.tax_rate || tc.taxes?.defaultRate || 0);

    const validOrders = orders.filter((o) => o.fulfillment_status !== "cancelled");
    const validIds = new Set(validOrders.map((o) => o.id));
    const refundedOrders = orders.filter((o) => o.payment_status === "refunded");

    const netSales = validOrders.reduce((s, o) => s + (Number(o.total_price) || 0), 0);
    const discounts = validOrders.reduce((s, o) => s + (Number(o.discount_amount) || 0), 0);
    const shipping = validOrders.reduce((s, o) => s + (Number(o.shipping_fee) || 0), 0);
    const refunds = refundedOrders.reduce((s, o) => s + (Number(o.total_price) || 0), 0);
    const taxes = validOrders.reduce((s, o) => {
      const sub = Number(o.subtotal || o.total_price) || 0;
      return s + (taxRate > 0 ? Math.round((sub * taxRate) / 100) : 0);
    }, 0);
    const grossSales = netSales + discounts;
    const orderCount = validOrders.length;
    const aov = orderCount > 0 ? Math.round(netSales / orderCount) : 0;

    // Daily series
    const dailyMap = new Map<string, { date: string; revenue: number; orders: number }>();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      dailyMap.set(key, { date: key, revenue: 0, orders: 0 });
    }
    for (const o of validOrders) {
      const key = new Date(o.created_at).toISOString().slice(0, 10);
      const entry = dailyMap.get(key);
      if (entry) {
        entry.revenue += Number(o.total_price) || 0;
        entry.orders += 1;
      }
    }

    // Top products within period
    const prodMap = new Map<string, { name: string; quantity: number; revenue: number }>();
    for (const it of items) {
      if (!validIds.has(it.order_id)) continue;
      const key = it.product_id || it.product_name;
      const cur = prodMap.get(key) || { name: it.product_name || "Product", quantity: 0, revenue: 0 };
      cur.quantity += Number(it.quantity) || 0;
      cur.revenue += Number(it.line_total) || 0;
      prodMap.set(key, cur);
    }

    const topProducts = Array.from(prodMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    return NextResponse.json({
      days,
      currency: storeRes.data?.currency || ctx.currency,
      summary: {
        grossSales,
        netSales,
        discounts,
        shipping,
        taxes,
        refunds,
        orderCount,
        averageOrderValue: aov,
      },
      series: Array.from(dailyMap.values()),
      topProducts,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed loading analytics" }, { status: 500 });
  }
}
