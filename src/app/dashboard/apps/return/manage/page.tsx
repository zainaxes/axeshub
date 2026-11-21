import { redirect } from "next/navigation";
import { getCurrentStoreContext, getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { ReturnService } from "@/lib/apps/return/service";
import { ReturnView } from "../return-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Return — Returns & RMA Portal | Axes Hub",
  description: "Manage customer return cases, RMA numbers, resolution workflows, and restock dispositions.",
};

export const dynamic = "force-dynamic";

export default async function ReturnManagePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const { storeId, client } = await getStoreAndClient();
  const appMarket = new AppMarketService(client);
  const isInstalled = await appMarket.isAppInstalled(storeId, "return");

  if (!isInstalled) {
    redirect("/dashboard/apps/return");
  }

  const service = new ReturnService(client);
  const [cases, policy, analytics] = await Promise.all([
    service.getReturnCases(storeId),
    service.getOrCreatePolicy(storeId),
    service.getReturnAnalytics(storeId),
  ]);

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <ReturnView
        storeId={storeId}
        initialCases={cases}
        initialPolicy={policy}
        initialAnalytics={analytics}
      />
    </div>
  );
}
