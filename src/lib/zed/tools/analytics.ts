import type { ZedCommand } from "../types";

export const analyticsSummaryCommand: ZedCommand = {
  id: "analytics.summary",
  name: "Sales Overview & Analytics",
  description: "View revenue, order volume, average order value, and completion metrics.",
  category: "analytics",
  aliases: [
    "show sales",
    "today revenue",
    "revenue",
    "analytics",
    "how are sales",
    "sales overview",
    "performance",
  ],
  requiredPermissions: ["analytics.view"],
  parameters: [
    {
      name: "period",
      type: "enum",
      description: "today, yesterday, this_week, this_month, all_time",
      required: false,
      enumValues: ["today", "yesterday", "this_week", "this_month", "all_time"],
      defaultValue: "today",
    },
  ],
  riskLevel: "low",
  handler: async (ctx, params) => {
    const period = params.period || "today";
    const now = new Date();
    let startDate: Date;

    if (period === "today") {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    } else if (period === "yesterday") {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    } else if (period === "this_week") {
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (period === "this_month") {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    } else {
      startDate = new Date(0);
    }

    const { data: orders, error } = await ctx.client
      .from("orders")
      .select("id, total_price, payment_status, fulfillment_status, created_at")
      .eq("store_id", ctx.storeId)
      .gte("created_at", startDate.toISOString());

    if (error) {
      return { success: false, message: "Could not fetch sales analytics.", error: error.message };
    }

    const totalOrders = orders?.length || 0;
    const paidOrders = orders?.filter((o) => o.payment_status === "paid") || [];
    const totalRevenue = paidOrders.reduce((sum, o) => sum + Number(o.total_price || 0), 0);
    const grossRevenue = (orders || []).reduce((sum, o) => sum + Number(o.total_price || 0), 0);
    const aov = totalOrders > 0 ? Math.round(grossRevenue / totalOrders) : 0;

    const periodLabel =
      period === "today"
        ? "Today"
        : period === "yesterday"
        ? "Yesterday"
        : period === "this_week"
        ? "Past 7 Days"
        : period === "this_month"
        ? "This Month"
        : "All Time";

    return {
      success: true,
      data: {
        period,
        totalOrders,
        totalRevenue,
        grossRevenue,
        aov,
      },
      message:
        `📈 **Sales Analytics (${periodLabel})**\n` +
        `• Total Orders: **${totalOrders}**\n` +
        `• Gross Sales: **Rs. ${grossRevenue.toLocaleString()}**\n` +
        `• Confirmed Revenue: **Rs. ${totalRevenue.toLocaleString()}**\n` +
        `• Average Order Value (AOV): **Rs. ${aov.toLocaleString()}**`,
    };
  },
};

export const analyticsTopProductsCommand: ZedCommand = {
  id: "analytics.top_products",
  name: "Top Performing Products",
  description: "Find your highest grossing and best-selling products by order volume.",
  category: "analytics",
  aliases: [
    "top products",
    "best selling",
    "best sellers",
    "top selling products",
    "popular products",
  ],
  requiredPermissions: ["analytics.view"],
  parameters: [
    {
      name: "limit",
      type: "number",
      description: "Number of top products to display",
      required: false,
      defaultValue: 5,
    },
  ],
  riskLevel: "low",
  handler: async (ctx, params) => {
    const limit = Math.min(params.limit || 5, 10);

    const { data: items, error } = await ctx.client
      .from("order_items")
      .select("product_id, product_name, quantity, price, line_total")
      .eq("store_id", ctx.storeId)
      .limit(200);

    if (error) {
      return { success: false, message: "Could not retrieve product sales data.", error: error.message };
    }

    if (!items || items.length === 0) {
      return {
        success: true,
        data: [],
        message: "No order items recorded yet to calculate best-sellers.",
      };
    }

    // Aggregate by product_name
    const aggregates: Record<string, { name: string; units: number; revenue: number }> = {};
    for (const it of items) {
      const key = it.product_name || "Unknown Product";
      if (!aggregates[key]) {
        aggregates[key] = { name: key, units: 0, revenue: 0 };
      }
      aggregates[key].units += Number(it.quantity || 0);
      aggregates[key].revenue += Number(it.line_total || (it.price * it.quantity) || 0);
    }

    const sorted = Object.values(aggregates)
      .sort((a, b) => b.units - a.units)
      .slice(0, limit);

    const lines = sorted.map(
      (p, i) =>
        `${i + 1}. **${p.name}** — ${p.units} units sold | Rs. ${p.revenue.toLocaleString()} revenue`
    );

    return {
      success: true,
      data: sorted,
      message: `🏆 **Top ${sorted.length} Products by Sales Volume:**\n${lines.join("\n")}`,
    };
  },
};
