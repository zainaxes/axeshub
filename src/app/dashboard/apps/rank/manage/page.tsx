import { redirect } from "next/navigation";
import { getCurrentStoreContext, getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { getRankDataAction } from "../actions";
import { RankView } from "../rank-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Rank — Technical SEO & Metadata | Axes Hub",
  description: "Technical SEO audits, sitemap generation, 301 redirects, and structured data.",
};

export const dynamic = "force-dynamic";

export default async function RankManagePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const { storeId, client } = await getStoreAndClient();
  const appMarket = new AppMarketService(client);
  const isInstalled = await appMarket.isAppInstalled(storeId, "rank");

  if (!isInstalled) {
    redirect("/dashboard/apps/rank");
  }

  const initialState = await getRankDataAction();

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <RankView initialState={initialState} />
    </div>
  );
}
