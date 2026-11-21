import { redirect } from "next/navigation";
import { getCurrentStoreContext, getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { CaptureService } from "@/lib/apps/capture/service";
import { CaptureView } from "../capture-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Capture — Storefront Forms & Popups | Axes Hub",
  description: "Manage storefront email capture popups, slide-in forms, announcement bars, and GDPR consent records.",
};

export const dynamic = "force-dynamic";

export default async function CaptureManagePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const { storeId, client } = await getStoreAndClient();
  const appMarket = new AppMarketService(client);
  const isInstalled = await appMarket.isAppInstalled(storeId, "capture");

  if (!isInstalled) {
    redirect("/dashboard/apps/capture");
  }

  const service = new CaptureService(client);
  const [forms, analytics] = await Promise.all([
    service.getForms(storeId),
    service.getCaptureAnalytics(storeId),
  ]);

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <CaptureView
        storeId={storeId}
        initialForms={forms}
        initialAnalytics={analytics}
      />
    </div>
  );
}
