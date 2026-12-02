import { z } from "zod";
import { defineAgentTool } from "@/lib/agent/tools/registry";
import type { AgentToolDefinition } from "@/lib/agent/types";

export function buildAnalyticsTools(): AgentToolDefinition[] {
  const storeDigest = defineAgentTool({
    name: "analytics_store_digest",
    pack: "analytics",
    description:
      "Server-side aggregated store KPIs over N days: gross revenue, valid/pending/cancelled orders, AOV, top 5 selling products, and low-stock count.",
    inputSchema: z.object({
      days: z.number().int().min(1).max(365).default(30),
    }),
    riskTier: 0,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    idempotent: true,
    uiComponentType: "data_card",
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      const since = new Date(Date.now() - args.days * 24 * 60 * 60 * 1000).toISOString();

      const [{ data: orders }, { data: products }] = await Promise.all([
        ctx.supabase
          .from("orders")
          .select("id, total_price, fulfillment_status, payment_status, created_at")
          .eq("store_id", ctx.storeId)
          .gte("created_at", since),
        ctx.supabase
          .from("products")
          .select("id, name, stock_quantity, price, status")
          .eq("store_id", ctx.storeId),
      ]);

      const orderList = orders || [];
      const validOrders = orderList.filter((o: Record<string, unknown>) => o.fulfillment_status !== "cancelled");
      const totalRevenue = validOrders.reduce((s: number, o: Record<string, unknown>) => s + Number(o.total_price || 0), 0);
      const pendingOrders = orderList.filter(
        (o: Record<string, unknown>) => o.fulfillment_status === "unfulfilled" || o.fulfillment_status === "processing"
      ).length;
      const cancelledOrders = orderList.filter((o: Record<string, unknown>) => o.fulfillment_status === "cancelled").length;
      const aov = validOrders.length > 0 ? Math.round((totalRevenue / validOrders.length) * 100) / 100 : 0;

      const lowStockAlerts = (products || [])
        .filter((p: Record<string, unknown>) => Number(p.stock_quantity ?? 0) <= 5)
        .slice(0, 10)
        .map((p: Record<string, unknown>) => ({
          id: p.id,
          name: String(p.name || ""),
          stock_quantity: Number(p.stock_quantity || 0),
        }));

      return {
        success: true,
        summary: `${args.days}d Digest: ${validOrders.length} valid orders, revenue ${totalRevenue}, AOV ${aov}, ${pendingOrders} pending, ${lowStockAlerts.length} low-stock alerts.`,
        data: {
          periodDays: args.days,
          totalRevenue,
          validOrderCount: validOrders.length,
          pendingOrders,
          cancelledOrders,
          averageOrderValue: aov,
          totalProducts: (products || []).length,
          lowStockAlerts,
        },
        uiComponentType: "data_card",
        uiPayload: {
          title: `Store Performance (${args.days}d)`,
          kpis: [
            { label: "Revenue", value: totalRevenue },
            { label: "Valid Orders", value: validOrders.length },
            { label: "AOV", value: aov },
            { label: "Pending", value: pendingOrders },
          ],
          columns: [
            { key: "name", label: "Low-Stock SKU" },
            { key: "stock_quantity", label: "Remaining" },
          ],
          rows: lowStockAlerts,
        },
      };
    },
  });

  const customerSearch = defineAgentTool({
    name: "analytics_customer_search",
    pack: "analytics",
    description: "Search customers by name, email, or phone with server-side aggregated order count and LTV.",
    inputSchema: z.object({
      query: z.string().max(120).optional(),
      limit: z.number().int().min(1).max(20).default(10),
    }),
    riskTier: 0,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    requiredPermissions: ["customers.view_details"],
    idempotent: true,
    uiComponentType: "data_card",
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      let req = ctx.supabase
        .from("customer_profiles")
        .select("id, name, email, phone, last_active_at, created_at")
        .eq("store_id", ctx.storeId)
        .order("created_at", { ascending: false })
        .limit(args.limit);

      if (args.query?.trim()) {
        const q = args.query.trim();
        req = req.or(`name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%`);
      }

      const [{ data: customers, error }, { data: orders }] = await Promise.all([
        req,
        ctx.supabase
          .from("orders")
          .select("customer_email, total_price")
          .eq("store_id", ctx.storeId)
          .neq("fulfillment_status", "cancelled"),
      ]);
      if (error) return { success: false, summary: error.message, error: error.message };

      const stats = new Map<string, { count: number; totalSpent: number }>();
      for (const o of orders || []) {
        const email = String(o.customer_email || "").trim().toLowerCase();
        if (!email) continue;
        const cur = stats.get(email) || { count: 0, totalSpent: 0 };
        cur.count += 1;
        cur.totalSpent += Number(o.total_price || 0);
        stats.set(email, cur);
      }

      const rows = (customers || []).map((c: Record<string, unknown>) => {
        const email = String(c.email || "").trim().toLowerCase();
        const st = email ? stats.get(email) : undefined;
        return {
          id: c.id,
          name: String(c.name || "Guest"),
          email: String(c.email || ""),
          phone: String(c.phone || ""),
          orders: st?.count ?? 0,
          ltv: st?.totalSpent ?? 0,
        };
      });

      return {
        success: true,
        summary: `Found ${rows.length} customer(s).`,
        data: { customers: rows },
        uiComponentType: "data_card",
        uiPayload: {
          title: "Customers",
          columns: [
            { key: "name", label: "Name" },
            { key: "email", label: "Email" },
            { key: "orders", label: "Orders" },
            { key: "ltv", label: "LTV" },
          ],
          rows,
        },
      };
    },
  });

  return [storeDigest, customerSearch];
}
