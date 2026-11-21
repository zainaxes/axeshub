import { redirect } from "next/navigation";
import { getCurrentStoreContext, getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { FlowService } from "@/lib/apps/flow/service";
import { FlowView } from "../flow-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Flow — Workflow Automation Engine | Axes Hub",
  description: "Manage event-driven customer workflows, branch conditions, tags, and automated actions.",
};

export const dynamic = "force-dynamic";

export default async function FlowManagePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const { storeId, client } = await getStoreAndClient();
  const appMarket = new AppMarketService(client);
  const isInstalled = await appMarket.isAppInstalled(storeId, "flow");

  if (!isInstalled) {
    redirect("/dashboard/apps/flow");
  }

  const service = new FlowService(client);
  const [workflows, analytics] = await Promise.all([
    service.getWorkflows(storeId),
    service.getFlowAnalytics(storeId),
  ]);
  const templates = FlowService.getTemplates();

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <FlowView
        storeId={storeId}
        initialWorkflows={workflows}
        initialAnalytics={analytics}
        templates={templates}
      />
    </div>
  );
}
