import { redirect } from "next/navigation";
import { getCurrentStoreContext, getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { getFindDashboardDataAction } from "../actions";
import { FindView } from "../find-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Find — Search & Merchandising | Axes Hub",
  description: "Configure search synonyms, merchandising pin rules, and zero-result search analytics.",
};

export const dynamic = "force-dynamic";

export default async function FindManagePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const { storeId, client } = await getStoreAndClient();
  const appMarket = new AppMarketService(client);
  const isInstalled = await appMarket.isAppInstalled(storeId, "find");

  if (!isInstalled) {
    redirect("/dashboard/apps/find");
  }

  const initialState = await getFindDashboardDataAction();

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <FindView initialState={initialState} />
    </div>
  );
}
