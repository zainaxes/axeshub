import { redirect } from "next/navigation";
import { getCurrentStoreContext, getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { TraceService } from "@/lib/apps/trace/service";
import { TraceView } from "../trace-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Trace — Shipment Tracking & Timeline | Axes Hub",
  description: "Manage shipment milestones, multi-parcel tracking numbers, and delivery exceptions.",
};

export const dynamic = "force-dynamic";

export default async function TraceManagePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const { storeId, client } = await getStoreAndClient();
  const appMarket = new AppMarketService(client);
  const isInstalled = await appMarket.isAppInstalled(storeId, "trace");

  if (!isInstalled) {
    redirect("/dashboard/apps/trace");
  }

  const service = new TraceService(client);
  const [shipments, analytics] = await Promise.all([
    service.getShipments(storeId),
    service.getTraceAnalytics(storeId),
  ]);

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <TraceView
        storeId={storeId}
        initialShipments={shipments}
        initialAnalytics={analytics}
      />
    </div>
  );
}
