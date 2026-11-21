import { redirect } from "next/navigation";
import { getCurrentStoreContext, getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { NudgeService } from "@/lib/apps/nudge/service";
import { NudgeView } from "../nudge-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Nudge — Storefront Conversion Widgets | Axes Hub",
  description: "Configure shipping progress bars, real stock alerts, sticky CTA, and size guides.",
};

export const dynamic = "force-dynamic";

export default async function NudgeManagePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const { storeId, client } = await getStoreAndClient();
  const appMarket = new AppMarketService(client);
  const isInstalled = await appMarket.isAppInstalled(storeId, "nudge");

  if (!isInstalled) {
    redirect("/dashboard/apps/nudge");
  }

  const service = new NudgeService(client);
  const [widgets, sizeGuides, analytics] = await Promise.all([
    service.getWidgets(storeId),
    service.getSizeGuides(storeId),
    service.getNudgeAnalytics(storeId),
  ]);

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <NudgeView
        storeId={storeId}
        initialWidgets={widgets}
        initialSizeGuides={sizeGuides}
        initialAnalytics={analytics}
      />
    </div>
  );
}
