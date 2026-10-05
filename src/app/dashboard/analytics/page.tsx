import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { CURRENCY_SYMBOL } from "@/lib/constants";
import { redirect } from "next/navigation";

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
  const totalOrdersCount = nonCancelledOrders.length;
  const averageOrderValue = totalOrdersCount > 0 ? Math.round(netSales / totalOrdersCount) : 0;
  const deliverySuccessRate = orders.length > 0 ? Math.round((completedOrders.length / orders.length) * 100) : 0;

  // Calculate COGS and Gross Profit
  let totalCogs = 0;
  items.forEach((it) => {
    if (it.product_id && productCostMap.has(it.product_id)) {
      totalCogs += (productCostMap.get(it.product_id)! * (it.quantity || 1));
    }
  });
  const grossProfit = Math.max(0, netSales - totalCogs);
  const profitMargin = netSales > 0 ? Math.round((grossProfit / netSales) * 100) : 0;

  // Aggregate daily revenue for the last 7 days
  const now = new Date();
  const days: { label: string; date: string; amount: number; count: number }[] = [];

  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split("T")[0];
    const label = d.toLocaleDateString("en-US", { weekday: "short" });

    const dayOrders = nonCancelledOrders.filter((o) => o.created_at.startsWith(dateStr));
    const dayAmount = dayOrders.reduce((sum, o) => sum + Number(o.total_price), 0);

    days.push({
      label,
      date: dateStr,
      amount: dayAmount,
      count: dayOrders.length,
    });
  }

  const maxDailyAmount = Math.max(1, ...days.map((d) => d.amount));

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

  // SVG Chart Polyline Points (0 to 600 width, 0 to 180 height)
  const chartPoints = days
    .map((d, idx) => {
      const x = 40 + idx * 85;
      const y = 160 - (d.amount / maxDailyAmount) * 130;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Sales & Revenue Analytics</h1>
        <p className="text-sm text-muted-foreground">
          Real-time commerce telemetry, average order volume, and catalog velocity.
        </p>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold uppercase tracking-wider">Net Sales</span>
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="1" x2="12" y2="23" />
              <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
          </div>
          <div className="text-2xl font-bold text-foreground mt-2">
            {CURRENCY_SYMBOL} {netSales.toLocaleString()}
          </div>
          <div className="text-xs text-muted-foreground mt-0.5">Total collected & confirmed</div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold uppercase tracking-wider">Gross Profit</span>
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
          </div>
          <div className="text-2xl font-bold text-emerald-600 mt-2">
            {CURRENCY_SYMBOL} {grossProfit.toLocaleString()}
          </div>
          <div className="text-xs text-muted-foreground mt-0.5">{profitMargin}% margin after COGS</div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Orders</span>
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="9" cy="21" r="1" />
              <circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
          </div>
          <div className="text-2xl font-bold text-foreground mt-2">{totalOrdersCount}</div>
          <div className="text-xs text-muted-foreground mt-0.5">Active customer checkouts</div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold uppercase tracking-wider">Average Order Value</span>
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
          </div>
          <div className="text-2xl font-bold text-foreground mt-2">
            {CURRENCY_SYMBOL} {averageOrderValue.toLocaleString()}
          </div>
          <div className="text-xs text-muted-foreground mt-0.5">Mean checkout cart spend</div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold uppercase tracking-wider">Delivery Success</span>
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
          <div className="text-2xl font-bold text-emerald-500 mt-2">{deliverySuccessRate}%</div>
          <div className="text-xs text-muted-foreground mt-0.5">{completedOrders.length} orders completed</div>
        </div>
      </div>

      {/* 7-Day Revenue Trend Line Chart */}
      <div className="rounded-xl border border-border bg-card p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div>
            <h3 className="text-sm font-bold text-foreground">7-Day Revenue Trajectory</h3>
            <p className="text-xs text-muted-foreground">Daily gross volume across all customer checkouts</p>
          </div>
          <span className="text-xs font-mono font-bold text-primary">
            Peak: {CURRENCY_SYMBOL} {maxDailyAmount.toLocaleString()}
          </span>
        </div>

        <div className="w-full h-56 pt-2">
          <svg className="w-full h-full" viewBox="0 0 600 200" preserveAspectRatio="none">
            {/* Grid lines */}
            <line x1="20" y1="40" x2="580" y2="40" stroke="currentColor" className="text-border/40" strokeDasharray="3,3" />
            <line x1="20" y1="100" x2="580" y2="100" stroke="currentColor" className="text-border/40" strokeDasharray="3,3" />
            <line x1="20" y1="160" x2="580" y2="160" stroke="currentColor" className="text-border/80" />

            {/* Area Fill */}
            <polygon
              points={`40,160 ${chartPoints} 550,160`}
              className="fill-primary/10"
            />

            {/* Main Polyline */}
            <polyline
              fill="none"
              stroke="currentColor"
              className="text-primary"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={chartPoints}
            />

            {/* Data point circles and labels */}
            {days.map((d, idx) => {
              const x = 40 + idx * 85;
              const y = 160 - (d.amount / maxDailyAmount) * 130;
              return (
                <g key={d.date}>
                  <circle cx={x} cy={y} r="4.5" className="fill-background stroke-primary stroke-[2.5]" />
                  <text x={x} y="185" textAnchor="middle" className="text-[11px] fill-muted-foreground font-mono">
                    {d.label}
                  </text>
                  {d.amount > 0 && (
                    <text x={x} y={y - 10} textAnchor="middle" className="text-[10px] fill-foreground font-bold font-mono">
                      {Math.round(d.amount / 1000)}k
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Top Selling Products */}
      <div className="rounded-xl border border-border bg-card p-5 space-y-4">
        <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
          Top Performing Pieces
        </h3>

        {topProducts.length === 0 ? (
          <div className="text-center py-6 text-xs text-muted-foreground">
            No product sales recorded yet. Once checkouts occur, your bestseller rankings will appear here!
          </div>
        ) : (
          <div className="divide-y divide-border">
            {topProducts.map((prod, idx) => {
              const share = netSales > 0 ? Math.round((prod.revenue / netSales) * 100) : 0;
              return (
                <div key={idx} className="py-3 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <span className="w-5 text-center font-mono font-bold text-muted-foreground">#{idx + 1}</span>
                    <div>
                      <div className="font-bold text-foreground">{prod.name}</div>
                      <div className="text-muted-foreground text-[11px]">{prod.units} units sold</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-foreground font-mono">
                      {CURRENCY_SYMBOL} {prod.revenue.toLocaleString()}
                    </div>
                    <div className="text-muted-foreground text-[11px]">{share}% of sales</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
