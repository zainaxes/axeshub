import { redirect } from "next/navigation";
import { getCurrentStoreContext, getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { MatchService } from "@/lib/apps/match/service";
import { MatchView } from "../match-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Match — Product Recommendations | Axes Hub",
  description: "Configure frequently-bought-together cross-sells, category matching, and recommendation widgets.",
};

export const dynamic = "force-dynamic";

export default async function MatchManagePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const { storeId, client } = await getStoreAndClient();
  const appMarket = new AppMarketService(client);
  const isInstalled = await appMarket.isAppInstalled(storeId, "match");

  if (!isInstalled) {
    redirect("/dashboard/apps/match");
  }

  const service = new MatchService(client);
  const [rules, analytics] = await Promise.all([
    service.getRules(storeId),
    service.getMatchAnalytics(storeId),
  ]);

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <MatchView
        storeId={storeId}
        initialRules={rules}
        initialAnalytics={analytics}
      />
    </div>
  );
}
