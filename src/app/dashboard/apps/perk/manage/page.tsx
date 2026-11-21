import { redirect } from "next/navigation";
import { getCurrentStoreContext, getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { PerkService } from "@/lib/apps/perk/service";
import { PerkView } from "../perk-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Perk — Loyalty, Points & VIP Tiers | Axes Hub",
  description: "Manage loyalty rewards, VIP tier qualification, points earning rules, and customer referrals.",
};

export const dynamic = "force-dynamic";

export default async function PerkManagePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const { storeId, client } = await getStoreAndClient();
  const appMarket = new AppMarketService(client);
  const isInstalled = await appMarket.isAppInstalled(storeId, "perk");

  if (!isInstalled) {
    redirect("/dashboard/apps/perk");
  }

  const service = new PerkService(client);
  const [tiers, rules, rewards, ledger, analytics] = await Promise.all([
    service.getVIPTiers(storeId),
    service.getEarningRules(storeId),
    service.getRewardDefinitions(storeId),
    service.getPointsLedger(storeId, { limit: 50 }),
    service.getPerkAnalytics(storeId),
  ]);

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <PerkView
        storeId={storeId}
        initialTiers={tiers}
        initialRules={rules}
        initialRewards={rewards}
        initialLedger={ledger}
        initialAnalytics={analytics}
      />
    </div>
  );
}
