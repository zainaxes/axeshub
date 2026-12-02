import type { SupabaseClient } from "@supabase/supabase-js";
import type { AgentIdentity } from "@/lib/agent/types";

export interface ProactiveStarterCard {
  id: string;
  label: string;
  description: string;
  prompt: string;
  severity: "info" | "attention" | "critical";
  metricBadge?: string;
}

/**
 * Generates live-telemetry proactive starter cards strictly scoped to the verified caller identity.
 */
export async function generateProactiveStarterCards(
  supabase: SupabaseClient,
  identity: AgentIdentity
): Promise<ProactiveStarterCard[]> {
  if (identity.roleMode === "PUBLIC_SHOPPER") {
    return [
      {
        id: "shopper-popular",
        label: "Browse Best Sellers",
        description: "Find available items currently in stock",
        prompt: "Show me available best-selling products.",
        severity: "info",
      },
      {
        id: "shopper-track",
        label: "Check Order Status",
        description: "Verify fulfillment & tracking progress",
        prompt: "Check the status of my recent order.",
        severity: "info",
      },
    ];
  }

  if (identity.roleMode === "FOUNDER_OWNER") {
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const [{ count: errCount }, { count: critCount }, { count: appCount }, { count: stores24h }, { count: jobFailCount }] =
      await Promise.all([
        supabase
          .from("store_errors")
          .select("id", { count: "exact", head: true })
          .eq("is_resolved", false),
        supabase
          .from("store_errors")
          .select("id", { count: "exact", head: true })
          .eq("is_resolved", false)
          .eq("severity", "critical"),
        supabase
          .from("agent_approvals")
          .select("id", { count: "exact", head: true })
          .eq("status", "PENDING"),
        supabase
          .from("stores")
          .select("id", { count: "exact", head: true })
          .gte("created_at", since24h),
        supabase
          .from("agent_jobs")
          .select("id", { count: "exact", head: true })
          .eq("status", "FAILED"),
      ]);

    const cards: ProactiveStarterCard[] = [];

    if ((critCount || 0) > 0 || (errCount || 0) > 0) {
      cards.push({
        id: "founder-errors",
        label: "Triage Platform Errors",
        description: `${errCount || 0} open store error(s)${
          critCount ? ` (${critCount} critical)` : ""
        } detected across storefronts.`,
        prompt: "/errors",
        severity: (critCount || 0) > 0 ? "critical" : "attention",
        metricBadge: `${errCount || 0} open`,
      });
    }

    if ((appCount || 0) > 0) {
      cards.push({
        id: "founder-approvals",
        label: "Review Pending Approvals",
        description: `${appCount} governance action(s) awaiting executive sign-off.`,
        prompt: "Summarize pending HITL approvals across platform stores.",
        severity: "attention",
        metricBadge: `${appCount} pending`,
      });
    }

    cards.push({
      id: "founder-briefing",
      label: "Executive Daily Briefing",
      description: `Live GMV, ${stores24h || 0} new store(s) in 24h, and platform health.`,
      prompt: "/briefing",
      severity: "info",
      metricBadge: `${stores24h || 0} new stores`,
    });

    cards.push({
      id: "founder-cod-sweep",
      label: "Global COD Fraud Sweep",
      description:
        (jobFailCount || 0) > 0
          ? `Analyze repeat COD cancel patterns (${jobFailCount} failed job alerts).`
          : "Scan cross-store COD repeat cancel abuse over last 14 days.",
      prompt: "/cod-sweep",
      severity: "info",
    });

    return cards.slice(0, 4);
  }

  // PUBLIC_MERCHANT
  if (!identity.storeId) return [];

  const [{ count: lowStockCount }, { count: openOrdersCount }, { count: pendingAppCount }] =
    await Promise.all([
      supabase
        .from("products")
        .select("id", { count: "exact", head: true })
        .eq("store_id", identity.storeId)
        .lte("stock_quantity", 5),
      supabase
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("store_id", identity.storeId)
        .eq("fulfillment_status", "unfulfilled"),
      supabase
        .from("agent_approvals")
        .select("id", { count: "exact", head: true })
        .eq("store_id", identity.storeId)
        .eq("status", "PENDING"),
    ]);

  const cards: ProactiveStarterCard[] = [];

  if ((lowStockCount || 0) > 0) {
    cards.push({
      id: "merchant-low-stock",
      label: "Restock Alert Sweep",
      description: `${lowStockCount} SKU(s) have 5 or fewer units left in stock.`,
      prompt: "/low-stock",
      severity: "attention",
      metricBadge: `${lowStockCount} low SKUs`,
    });
  }

  if ((openOrdersCount || 0) > 0) {
    cards.push({
      id: "merchant-cod-risk",
      label: "Audit Unfulfilled COD Risk",
      description: `${openOrdersCount} unfulfilled order(s) waiting for dispatch review.`,
      prompt: "/cod-risk",
      severity: "attention",
      metricBadge: `${openOrdersCount} open`,
    });
  }

  if ((pendingAppCount || 0) > 0) {
    cards.push({
      id: "merchant-approvals",
      label: "Pending Approvals Queue",
      description: `${pendingAppCount} Tier 2 action(s) awaiting your sign-off.`,
      prompt: "List all pending approval requests for this store.",
      severity: "attention",
      metricBadge: `${pendingAppCount} pending`,
    });
  }

  cards.push({
    id: "merchant-digest",
    label: "Today Store Digest",
    description: "Zero-token snapshot of today's revenue, AOV, and order throughput.",
    prompt: "/digest",
    severity: "info",
  });

  if (cards.length < 3) {
    cards.push({
      id: "merchant-seo",
      label: "SEO & GEO Readiness Check",
      description: "Inspect store meta coverage, sitemap & AI crawler directives.",
      prompt: "/seo-audit",
      severity: "info",
    });
  }

  return cards.slice(0, 4);
}
