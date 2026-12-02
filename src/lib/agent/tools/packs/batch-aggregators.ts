import { z } from "zod";
import { defineAgentTool } from "@/lib/agent/tools/registry";
import type { AgentToolDefinition } from "@/lib/agent/types";

export function buildBatchAggregatorTools(): AgentToolDefinition[] {
  const analyzeOrdersBatch = defineAgentTool({
    name: "batch_analyze_orders",
    pack: "analytics",
    description:
      "Server-side batch order filter & aggregator. Groups orders by fulfillment_status, payment_status, payment_method, or city and returns compact aggregates plus top <= 20 records.",
    inputSchema: z.object({
      days: z.number().int().min(1).max(365).default(30),
      groupBy: z
        .enum(["fulfillment_status", "payment_status", "payment_method", "city"])
        .default("fulfillment_status"),
      paymentMethodFilter: z.string().max(40).optional(),
      fulfillmentFilter: z
        .enum(["unfulfilled", "shipped", "delivered", "fulfilled", "cancelled"])
        .optional(),
      limit: z.number().int().min(1).max(20).default(10),
    }),
    riskTier: 0,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    requiredPermissions: ["orders.manage_all_locations"],
    idempotent: true,
    uiComponentType: "data_card",
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      const since = new Date(Date.now() - args.days * 24 * 60 * 60 * 1000).toISOString();

      let req = ctx.supabase
        .from("orders")
        .select("id, order_code, total_price, fulfillment_status, payment_status, payment_method, city, created_at")
        .eq("store_id", ctx.storeId)
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(500);

      if (args.fulfillmentFilter) req = req.eq("fulfillment_status", args.fulfillmentFilter);
      if (args.paymentMethodFilter) req = req.ilike("payment_method", `%${args.paymentMethodFilter.trim()}%`);

      const { data, error } = await req;
      if (error) return { success: false, summary: error.message, error: error.message };

      const groups = new Map<string, { bucket: string; count: number; totalAmount: number }>();
      let grandTotal = 0;

      for (const row of data || []) {
        const keyVal = String((row as Record<string, unknown>)[args.groupBy] || "unknown");
        const entry = groups.get(keyVal) || { bucket: keyVal, count: 0, totalAmount: 0 };
        entry.count += 1;
        const price = Number(row.total_price || 0);
        entry.totalAmount += price;
        grandTotal += price;
        groups.set(keyVal, entry);
      }

      const breakdown = Array.from(groups.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, args.limit);

      return {
        success: true,
        summary: `Aggregated ${(data || []).length} orders over ${args.days}d by ${args.groupBy} (total ${grandTotal}).`,
        data: {
          totalScanned: (data || []).length,
          grandTotal,
          groupBy: args.groupBy,
          breakdown,
          topOrders: (data || []).slice(0, Math.min(args.limit, 10)),
        },
        uiComponentType: "data_card",
        uiPayload: {
          title: `Orders Grouped by ${args.groupBy}`,
          kpis: [
            { label: "Orders Scanned", value: (data || []).length },
            { label: "Total Value", value: grandTotal },
          ],
          columns: [
            { key: "bucket", label: args.groupBy },
            { key: "count", label: "Count" },
            { key: "totalAmount", label: "Amount" },
          ],
          rows: breakdown,
        },
      };
    },
  });

  const validateProductsBatch = defineAgentTool({
    name: "batch_validate_products",
    pack: "catalog",
    description:
      "Server-side catalog health validator. Flags published SKUs with zero stock, inverted sale prices (sale_price >= price), or missing SEO metadata, returning compact issues (limit <= 20).",
    inputSchema: z.object({
      limit: z.number().int().min(1).max(20).default(15),
    }),
    riskTier: 0,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    idempotent: true,
    uiComponentType: "data_card",
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      const { data, error } = await ctx.supabase
        .from("products")
        .select("id, name, price, sale_price, stock_quantity, stock_tracking_enabled, status, seo_title, seo_description")
        .eq("store_id", ctx.storeId)
        .limit(300);

      if (error) return { success: false, summary: error.message, error: error.message };

      const issues: Array<{
        productId: string;
        name: string;
        issueType: string;
        detail: string;
      }> = [];

      for (const p of data || []) {
        const price = Number(p.price || 0);
        const salePrice = p.sale_price !== null && p.sale_price !== undefined ? Number(p.sale_price) : null;
        if (salePrice !== null && salePrice >= price) {
          issues.push({
            productId: String(p.id),
            name: String(p.name || ""),
            issueType: "invalid_sale_price",
            detail: `Sale price (${salePrice}) >= regular price (${price})`,
          });
        }
        if (p.status === "published" && p.stock_tracking_enabled && Number(p.stock_quantity || 0) <= 0) {
          issues.push({
            productId: String(p.id),
            name: String(p.name || ""),
            issueType: "published_out_of_stock",
            detail: "Published item has 0 stock",
          });
        }
        if (p.status === "published" && (!p.seo_title || !p.seo_description)) {
          issues.push({
            productId: String(p.id),
            name: String(p.name || ""),
            issueType: "missing_seo",
            detail: "Missing SEO title or description",
          });
        }
      }

      const compact = issues.slice(0, args.limit);
      return {
        success: true,
        summary: `Validated ${(data || []).length} products: found ${issues.length} issue(s) (showing top ${compact.length}).`,
        data: { totalProducts: (data || []).length, totalIssues: issues.length, issues: compact },
        uiComponentType: "data_card",
        uiPayload: {
          title: `Catalog Validation (${issues.length} issues)`,
          columns: [
            { key: "name", label: "Product" },
            { key: "issueType", label: "Issue" },
            { key: "detail", label: "Detail" },
          ],
          rows: compact,
        },
      };
    },
  });

  return [analyzeOrdersBatch, validateProductsBatch];
}
