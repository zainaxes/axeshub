import { redirect } from "next/navigation";
import { getCurrentStoreContext, getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { getBlocksDataAction } from "../actions";
import { BlocksView } from "../blocks-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Blocks — Section Library & Templates | Axes Hub",
  description: "Manage conversion sections and reusable page templates for AxesBuilder.",
};

export const dynamic = "force-dynamic";

export default async function BlocksManagePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const { storeId, client } = await getStoreAndClient();
  const appMarket = new AppMarketService(client);
  const isInstalled = await appMarket.isAppInstalled(storeId, "blocks");

  if (!isInstalled) {
    redirect("/dashboard/apps/blocks");
  }

  const initialState = await getBlocksDataAction();

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <BlocksView initialState={initialState} />
    </div>
  );
}
