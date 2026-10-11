import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { SettingsNavHeader } from "@/components/settings/settings-nav-header";
import { PlanSelector } from "@/components/settings/plan-selector";
import { PlanTier, TrialStatus } from "@/lib/settings/types";

export const dynamic = "force-dynamic";

export default async function PlanSettingsPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const { data: store } = await supabase
    .from("stores")
    .select("id, name, theme_config")
    .eq("id", ctx.storeId)
    .single();

  const themeConfig = (store?.theme_config || {}) as Record<string, any>;
  const planTier = (themeConfig.plan_tier as PlanTier) || "basic";
  const trialStatus = (themeConfig.trial_status as TrialStatus) || "active";
  const trialEndsAt = themeConfig.trial_ends_at || new Date(Date.now() + 14 * 86400000).toISOString();

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto">
      <SettingsNavHeader
        title="Plan & Billing"
        subtitle="Manage active subscription, feature entitlements, and merchant billing."
      />
      <PlanSelector
        currentTier={planTier}
        trialStatus={trialStatus}
        trialEndsAt={trialEndsAt}
      />
    </div>
  );
}
