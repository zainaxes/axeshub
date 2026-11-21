import { redirect } from "next/navigation";
import { getCurrentStoreContext, getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { StackService } from "@/lib/apps/stack/service";
import { StackView } from "../stack-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Stack — Bundles & Volume Offers | Axes Hub",
  description: "Configure server-authoritative quantity discounts, bundle incentives, and promotional pricing.",
};

export const dynamic = "force-dynamic";

export default async function StackManagePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const { storeId, client } = await getStoreAndClient();
  const appMarket = new AppMarketService(client);
  const isInstalled = await appMarket.isAppInstalled(storeId, "stack");

  if (!isInstalled) {
    redirect("/dashboard/apps/stack");
  }

  const service = new StackService(client);
  const [offers, analytics] = await Promise.all([
    service.getOffers(storeId),
    service.getStackAnalytics(storeId),
  ]);

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <StackView
        storeId={storeId}
        initialOffers={offers}
        initialAnalytics={analytics}
      />
    </div>
  );
}
