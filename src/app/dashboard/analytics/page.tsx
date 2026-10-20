import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { CURRENCY_SYMBOL } from "@/lib/constants";
import { redirect } from "next/navigation";
import { AnalyticsClient } from "./analytics-client";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Analytics",
  description: "Real-time store metrics, revenue tracking, and order analytics.",
};

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  if (ctx.isSuperAdmin && !ctx.isManagingStore) {
    redirect("/dashboard/admin/stores");
  }

  const storeId = ctx.storeId;
  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Fetch orders, order items, products, and store settings
  const [ordersRes, itemsRes, productsRes, storeRes] = await Promise.all([
    supabase
      .from("orders")
      .select("id, total_price, subtotal, shipping_fee, discount_amount, fulfillment_status, payment_status, customer_phone, customer_email, created_at")
      .eq("store_id", storeId)
      .order("created_at", { ascending: true }),
    supabase
      .from("order_items")
      .select("order_id, product_id, product_name, quantity, price, line_total")
      .eq("store_id", storeId),
    supabase
      .from("products")
      .select("id, price, sale_price")
      .eq("store_id", storeId),
    supabase
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single(),
  ]);

  const orders = ordersRes.data || [];
  const items = itemsRes.data || [];
  const products = productsRes.data || [];
  const tc = (storeRes.data?.theme_config as any) || {};
  const productCosts: Record<string, number> = tc.product_costs || {};

  const productCostMap = new Map<string, number>();
  products.forEach((p) => {
    if (productCosts[p.id] !== undefined) {
      productCostMap.set(p.id, Number(productCosts[p.id]));
    }
  });

  const nonCancelledOrders = orders.filter((o) => o.fulfillment_status !== "cancelled");
  const completedOrders = orders.filter((o) => o.fulfillment_status === "delivered");
  const nonCancelledOrderIds = new Set(nonCancelledOrders.map((o) => o.id));
  const validItems = items.filter((it) => nonCancelledOrderIds.has(it.order_id));

  const netSales = nonCancelledOrders.reduce((sum, o) => sum + Number(o.total_price), 0);
  const totalDiscountAmount = nonCancelledOrders.reduce((sum, o) => sum + (Number(o.discount_amount) || 0), 0);
  const shippingCharges = nonCancelledOrders.reduce((sum, o) => sum + (Number(o.shipping_fee) || 0), 0);
  const grossSales = netSales + totalDiscountAmount;
  const totalOrdersCount = nonCancelledOrders.length;
  const averageOrderValue = totalOrdersCount > 0 ? Math.round(netSales / totalOrdersCount) : 0;

  // Calculate real returning customer rate
  const customerOrderCounts: Record<string, number> = {};
  for (const o of nonCancelledOrders) {
    const key = o.customer_phone?.replace(/[^0-9]/g, "") || o.customer_email?.trim().toLowerCase();
    if (key) {
      customerOrderCounts[key] = (customerOrderCounts[key] || 0) + 1;
    }
  }
  const distinctCustomers = Object.keys(customerOrderCounts).length;
  const repeatCustomers = Object.values(customerOrderCounts).filter((cnt) => cnt > 1).length;
  const returningCustomerRate = distinctCustomers > 0 ? Math.round((repeatCustomers / distinctCustomers) * 100) : 0;

  // Calculate COGS and Gross Profit
  let totalCogs = 0;
  validItems.forEach((it) => {
    if (it.product_id && productCostMap.has(it.product_id)) {
      totalCogs += (productCostMap.get(it.product_id)! * (it.quantity || 1));
    }
  });
  const grossProfit = Math.max(0, netSales - totalCogs);
  const profitMargin = netSales > 0 ? Math.round((grossProfit / netSales) * 100) : 0;

  // Top products calculation
  const productAgg: Record<string, { units: number; revenue: number }> = {};
  validItems.forEach((it) => {
    const name = it.product_name || "Unknown Piece";
    if (!productAgg[name]) productAgg[name] = { units: 0, revenue: 0 };
    productAgg[name].units += it.quantity || 1;
    productAgg[name].revenue += Number(it.line_total || it.price * (it.quantity || 1));
  });

  const topProducts = Object.entries(productAgg)
    .map(([name, data]) => ({ name, ...data }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  return (
    <AnalyticsClient
      netSales={netSales}
      grossSales={grossSales}
      totalDiscountAmount={totalDiscountAmount}
      totalRefundsAmount={0}
      shippingCharges={shippingCharges}
      taxesAmount={0}
      totalOrdersCount={totalOrdersCount}
      completedOrdersCount={completedOrders.length}
      returningCustomerRate={returningCustomerRate}
      averageOrderValue={averageOrderValue}
      grossProfit={grossProfit}
      profitMargin={profitMargin}
      topProducts={topProducts}
      currencySymbol={CURRENCY_SYMBOL}
    />
  );
}
