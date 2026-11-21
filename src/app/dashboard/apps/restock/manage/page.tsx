import { redirect } from "next/navigation";
import { getCurrentStoreContext, getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { RestockService } from "@/lib/apps/restock/service";
import { RestockView } from "../restock-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Restock — Back-in-Stock & Waitlists | Axes Hub",
  description: "Manage product back-in-stock waitlists, notification cycles, and replenishment alerts.",
};

export const dynamic = "force-dynamic";

export default async function RestockManagePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const { storeId, client } = await getStoreAndClient();
  const appMarket = new AppMarketService(client);
  const isInstalled = await appMarket.isAppInstalled(storeId, "restock");

  if (!isInstalled) {
    redirect("/dashboard/apps/restock");
  }

  const service = new RestockService(client);
  const [waitlist, analytics] = await Promise.all([
    service.getWaitlist(storeId),
    service.getRestockAnalytics(storeId),
  ]);

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <RestockView
        storeId={storeId}
        initialWaitlist={waitlist}
        initialAnalytics={analytics}
      />
    </div>
  );
}
