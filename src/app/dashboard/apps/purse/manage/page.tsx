import { redirect } from "next/navigation";
import { getCurrentStoreContext, getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { PurseService } from "@/lib/apps/purse/service";
import { PurseView } from "../purse-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Purse — Gift Cards & Store Credit | Axes Hub",
  description: "Manage store gift cards, customer store credits, liability ledgers, and redemptions.",
};

export const dynamic = "force-dynamic";

export default async function PurseManagePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const { storeId, client } = await getStoreAndClient();
  const appMarket = new AppMarketService(client);
  const isInstalled = await appMarket.isAppInstalled(storeId, "purse");

  if (!isInstalled) {
    redirect("/dashboard/apps/purse");
  }

  const service = new PurseService(client);
  const [giftCards, ledger, analytics] = await Promise.all([
    service.getGiftCards(storeId),
    service.getLedger(storeId, { limit: 50 }),
    service.getPurseAnalytics(storeId),
  ]);

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <PurseView
        storeId={storeId}
        initialGiftCards={giftCards}
        initialLedger={ledger}
        initialAnalytics={analytics}
      />
    </div>
  );
}
