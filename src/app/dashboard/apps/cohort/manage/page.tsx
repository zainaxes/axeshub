import { redirect } from "next/navigation";
import { getCurrentStoreContext, getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { CohortService } from "@/lib/apps/cohort/service";
import { CohortView } from "../cohort-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Cohort — Customer Segments & RFM | Axes Hub",
  description: "Manage dynamic customer audiences, behavioral RFM segments, and targeting query rules.",
};

export const dynamic = "force-dynamic";

export default async function CohortManagePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const { storeId, client } = await getStoreAndClient();
  const appMarket = new AppMarketService(client);
  const isInstalled = await appMarket.isAppInstalled(storeId, "cohort");

  if (!isInstalled) {
    redirect("/dashboard/apps/cohort");
  }

  const service = new CohortService(client);
  const analytics = await service.getCohortAnalytics(storeId);
  const templates = CohortService.getRFMTemplates();

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <CohortView
        storeId={storeId}
        initialAnalytics={analytics}
        templates={templates}
      />
    </div>
  );
}
