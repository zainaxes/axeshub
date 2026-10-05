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

  // Fetch automation rules
  const { data: rulesData } = await supabase
    .from("automation_rules")
    .select("*")
    .eq("store_id", ctx.storeId)
    .order("created_at", { ascending: false });

  // Fetch count of pending abandoned checkouts
  const { count: abandonedCount } = await supabase
    .from("abandoned_checkouts")
    .select("id", { count: "exact", head: true })
    .eq("store_id", ctx.storeId)
    .eq("recovered", false);

  const rules: AutomationRule[] = (rulesData as any) || [];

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
