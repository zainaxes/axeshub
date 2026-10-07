import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { CURRENCY_SYMBOL } from "@/lib/constants";
import { redirect } from "next/navigation";
import { AnalyticsClient } from "./analytics-client";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  if (ctx.isSuperAdmin && !ctx.isManagingStore) {
    redirect("/dashboard/admin/stores");
  }

  const storeId = ctx.storeId;
  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Fetch orders, order items with product cost, and products
  const [ordersRes, itemsRes, productsRes] = await Promise.all([
    supabase
      .from("orders")
      .select("id, total_price, subtotal, discount_amount, fulfillment_status, payment_status, created_at")
      .eq("store_id", storeId)
      .order("created_at", { ascending: true }),
    supabase
      .from("order_items")
      .select("product_id, product_name, quantity, price, line_total")
      .eq("store_id", storeId),
    supabase
      .from("products")
      .select("id, cost_per_item")
      .eq("store_id", storeId),
  ]);

  const orders = ordersRes.data || [];
  const items = itemsRes.data || [];
  const products = productsRes.data || [];

  const productCostMap = new Map<string, number>();
  products.forEach((p) => {
    if (p.cost_per_item !== null && p.cost_per_item !== undefined) {
      productCostMap.set(p.id, Number(p.cost_per_item));
    }
  });

  const nonCancelledOrders = orders.filter((o) => o.fulfillment_status !== "cancelled");
  const completedOrders = orders.filter((o) => o.fulfillment_status === "delivered");
  const netSales = nonCancelledOrders.reduce((sum, o) => sum + Number(o.total_price), 0);
  const totalDiscountAmount = nonCancelledOrders.reduce((sum, o) => sum + (Number(o.discount_amount) || 0), 0);
  const grossSales = netSales + totalDiscountAmount;
  const totalOrdersCount = nonCancelledOrders.length;
  const averageOrderValue = totalOrdersCount > 0 ? Math.round(netSales / totalOrdersCount) : 0;
  const returningCustomerRate = 0; // Deterministic initial baseline

  // Calculate COGS and Gross Profit
  let totalCogs = 0;
  items.forEach((it) => {
    if (it.product_id && productCostMap.has(it.product_id)) {
      totalCogs += (productCostMap.get(it.product_id)! * (it.quantity || 1));
    }
  });
  const grossProfit = Math.max(0, netSales - totalCogs);
  const profitMargin = netSales > 0 ? Math.round((grossProfit / netSales) * 100) : 0;

  // Top products calculation
  const productAgg: Record<string, { units: number; revenue: number }> = {};
  items.forEach((it) => {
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
      shippingCharges={0}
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
