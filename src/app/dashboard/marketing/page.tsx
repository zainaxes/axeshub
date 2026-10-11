import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { MarketingManager } from "./marketing-manager";
import type { AutomationRule } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function MarketingDashboardPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  if (ctx.isSuperAdmin && !ctx.isManagingStore) {
    redirect("/dashboard/admin/stores");
  }

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Fetch automation rules and store theme config
  const [rulesRes, abandonedRes, storeRes] = await Promise.all([
    supabase
      .from("automation_rules")
      .select("*")
      .eq("store_id", ctx.storeId)
      .order("created_at", { ascending: false }),
    supabase
      .from("abandoned_checkouts")
      .select("id", { count: "exact", head: true })
      .eq("store_id", ctx.storeId)
      .eq("recovered", false),
    supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single(),
  ]);

  let rules: AutomationRule[] = [];
  if (!rulesRes.error && rulesRes.data) {
    rules = rulesRes.data as any;
  } else {
    const tc = (storeRes.data?.theme_config as any) || {};
    rules = Array.isArray(tc.automation_rules) ? tc.automation_rules : [];
  }

  const abandonedCount = abandonedRes.count || 0;

  return (
    <div className="space-y-6">
      <MarketingManager
        rules={rules}
        abandonedCount={abandonedCount || 0}
        storeName={ctx.storeName}
        storeSlug={ctx.storeSlug}
      />
    </div>
  );
}
