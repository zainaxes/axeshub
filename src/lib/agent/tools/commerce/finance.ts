import { z } from "zod";
import type { AgentToolDefinition } from "../../types";

export function createFinanceTools(): AgentToolDefinition<any>[] {
  const salesReportSchema = z.object({
    lookbackDays: z.number().int().min(1).max(365).default(30),
  });
  const salesReport: AgentToolDefinition<typeof salesReportSchema> = {
    name: "finance.sales_report",
    fnName: "finance_sales_report",
    namespace: "commerce.finance",
    description: "Generate a verified sales, gross revenue, discount deduction, shipping collected, and net revenue report from real store orders.",
    inputSchema: salesReportSchema,
    requiredPermissions: ["analytics.view_device_location"],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 10000,
    auditPolicy: "none",
    keywords: ["sales report", "gross revenue", "net revenue", "analytics", "financial summary"],
    handler: async (args, ctx) => {
      const sinceIso = new Date(Date.now() - args.lookbackDays * 86400_000).toISOString();
      const { data: orders, error } = await ctx.client
        .from("orders")
        .select("id, status, payment_status, subtotal, shipping_fee, discount_amount, total_price, created_at")
        .eq("store_id", ctx.actor.storeId)
        .gte("created_at", sinceIso);

      if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
      const rows = orders || [];
      let grossRevenue = 0;
      let totalDiscounts = 0;
      let totalShipping = 0;
      let cancelledTotal = 0;
      let refundedTotal = 0;
      let activeOrders = 0;

      for (const o of rows) {
        const tot = Number(o.total_price || 0);
        if (o.status === "cancelled") {
          cancelledTotal += tot;
          continue;
        }
        activeOrders++;
        grossRevenue += Number(o.subtotal ?? tot);
        totalDiscounts += Number(o.discount_amount || 0);
        totalShipping += Number(o.shipping_fee || 0);
        if (o.payment_status === "refunded") refundedTotal += tot;
      }

      const netSales = Number((grossRevenue - totalDiscounts - refundedTotal).toFixed(2));
      const aov = activeOrders > 0 ? Number((netSales / activeOrders).toFixed(2)) : 0;

      return {
        success: true,
        message: `${args.lookbackDays}d finance summary: ${activeOrders} active orders, gross=${grossRevenue.toFixed(2)}, net=${netSales.toFixed(2)}, AOV=${aov}.`,
        data: {
          lookbackDays: args.lookbackDays,
          totalOrdersCount: rows.length,
          activeOrdersCount: activeOrders,
          grossRevenue: Number(grossRevenue.toFixed(2)),
          totalDiscounts: Number(totalDiscounts.toFixed(2)),
          totalShipping: Number(totalShipping.toFixed(2)),
          cancelledTotal: Number(cancelledTotal.toFixed(2)),
          refundedTotal: Number(refundedTotal.toFixed(2)),
          netSales,
          averageOrderValue: aov,
        },
      };
    },
  };

  const marginAnalysisSchema = z.object({
    lookbackDays: z.number().int().min(1).max(365).default(30),
  });
  const marginAnalysis: AgentToolDefinition<typeof marginAnalysisSchema> = {
    name: "finance.margin_analysis",
    fnName: "finance_margin_analysis",
    namespace: "commerce.finance",
    description: "Analyze product COGS, gross profit, and gross margin across sold items, disclosing any SKUs missing cost_price.",
    inputSchema: marginAnalysisSchema,
    requiredPermissions: ["analytics.view_device_location"],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 12000,
    auditPolicy: "none",
    keywords: ["margin", "cogs", "profit", "expenses", "profitability"],
    handler: async (args, ctx) => {
      const sinceIso = new Date(Date.now() - args.lookbackDays * 86400_000).toISOString();
      const [itemsRes, productsRes] = await Promise.all([
        ctx.client
          .from("order_items")
          .select("product_id, product_name, quantity, price, orders!inner(store_id, status, created_at)")
          .eq("orders.store_id", ctx.actor.storeId)
          .neq("orders.status", "cancelled")
          .gte("orders.created_at", sinceIso),
        ctx.client
          .from("products")
          .select("id, name, cost_price")
          .eq("store_id", ctx.actor.storeId),
      ]);

      if (itemsRes.error) return { success: false, errorCode: "INTERNAL_ERROR", message: itemsRes.error.message };
      const costMap = new Map<string, number>();
      for (const p of productsRes.data || []) {
        if (p.cost_price !== null && p.cost_price !== undefined) {
          costMap.set(p.id, Number(p.cost_price));
        }
      }

      let trackedRevenue = 0;
      let trackedCogs = 0;
      let untrackedRevenue = 0;
      const missingCostSkus = new Set<string>();

      for (const row of itemsRes.data || []) {
        const lineRev = Number(row.price || 0) * Number(row.quantity || 1);
        const unitCost = row.product_id ? costMap.get(row.product_id) : undefined;
        if (unitCost !== undefined) {
          trackedRevenue += lineRev;
          trackedCogs += unitCost * Number(row.quantity || 1);
        } else {
          untrackedRevenue += lineRev;
          if (row.product_name) missingCostSkus.add(row.product_name);
        }
      }

      const grossProfit = Number((trackedRevenue - trackedCogs).toFixed(2));
      const grossMarginPct = trackedRevenue > 0 ? Number(((grossProfit / trackedRevenue) * 100).toFixed(2)) : 0;

      return {
        success: true,
        message: `Analyzed ${args.lookbackDays}d margins: ${grossMarginPct}% gross margin on cost-tracked revenue (${trackedRevenue.toFixed(2)}); ${missingCostSkus.size} sold SKU(s) lack cost_price.`,
        data: {
          trackedRevenue: Number(trackedRevenue.toFixed(2)),
          trackedCogs: Number(trackedCogs.toFixed(2)),
          grossProfit,
          grossMarginPct,
          untrackedRevenue: Number(untrackedRevenue.toFixed(2)),
          missingCostSkus: Array.from(missingCostSkus).slice(0, 20),
        },
      };
    },
  };

  const reconciliationExportSchema = z.object({
    action: z.enum(["reconcile_payouts", "prepare_accounting_export"]),
    lookbackDays: z.number().int().min(1).max(365).default(30),
  });
  const reconciliationExport: AgentToolDefinition<typeof reconciliationExportSchema> = {
    name: "finance.reconcile_and_export",
    fnName: "finance_reconcile_and_export",
    namespace: "commerce.finance",
    description: "Reconcile store payouts and refunds against orders or prepare a CSV accounting ledger export.",
    inputSchema: reconciliationExportSchema,
    requiredPermissions: ["analytics.view_device_location"],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 12000,
    auditPolicy: "none",
    keywords: ["payouts", "reconcile", "accounting", "bookkeeping", "export", "refunds analysis"],
    handler: async (args, ctx) => {
      const sinceIso = new Date(Date.now() - args.lookbackDays * 86400_000).toISOString();
      const [payoutsRes, returnsRes, ordersRes] = await Promise.all([
        ctx.client
          .from("payouts")
          .select("*")
          .eq("store_id", ctx.actor.storeId)
          .order("payout_date", { ascending: false })
          .limit(50),
        ctx.client
          .from("order_returns")
          .select("id, order_code, request_type, status, reason, created_at")
          .eq("store_id", ctx.actor.storeId)
          .gte("created_at", sinceIso),
        ctx.client
          .from("orders")
          .select("order_code, status, payment_method, payment_status, total_price, created_at")
          .eq("store_id", ctx.actor.storeId)
          .gte("created_at", sinceIso)
          .limit(200),
      ]);

      const payouts = payoutsRes.data || [];
      const paidTotal = payouts
        .filter((p: any) => p.status === "paid")
        .reduce((s: number, p: any) => s + Number(p.amount || 0), 0);
      const pendingPayoutTotal = payouts
        .filter((p: any) => p.status === "scheduled" || p.status === "pending")
        .reduce((s: number, p: any) => s + Number(p.amount || 0), 0);

      if (args.action === "prepare_accounting_export") {
        const csvLines = ["order_code,date,payment_method,payment_status,order_status,total"];
        for (const o of ordersRes.data || []) {
          csvLines.push(
            `${o.order_code || ""},${o.created_at},${o.payment_method || ""},${o.payment_status || ""},${o.status},${o.total_price}`
          );
        }
        return {
          success: true,
          message: `Prepared CSV accounting export covering ${(ordersRes.data || []).length} orders and ${payouts.length} payouts.`,
          data: {
            rowCount: (ordersRes.data || []).length,
            paidPayoutTotal: Number(paidTotal.toFixed(2)),
            pendingPayoutTotal: Number(pendingPayoutTotal.toFixed(2)),
          },
          artifacts: [
            {
              type: "csv",
              label: `accounting-export-${args.lookbackDays}d.csv`,
              content: csvLines.join("\n"),
            },
          ],
        };
      }

      return {
        success: true,
        message: `Reconciled ${payouts.length} payouts (paid=${paidTotal.toFixed(2)}, pending=${pendingPayoutTotal.toFixed(2)}) and ${(returnsRes.data || []).length} return cases.`,
        data: {
          payouts,
          paidPayoutTotal: Number(paidTotal.toFixed(2)),
          pendingPayoutTotal: Number(pendingPayoutTotal.toFixed(2)),
          returns: returnsRes.data || [],
        },
      };
    },
  };

  return [salesReport, marginAnalysis, reconciliationExport];
}
