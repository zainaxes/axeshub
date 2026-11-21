import { redirect } from "next/navigation";
import { getCurrentStoreContext, getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { SignalService } from "@/lib/apps/signal/service";
import { SignalView } from "../signal-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Signal — Browser Web Push Notifications | Axes Hub",
  description: "Manage opt-in browser push notifications, VAPID credentials, and campaign delivery.",
};

export const dynamic = "force-dynamic";

export default async function SignalManagePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const { storeId, client } = await getStoreAndClient();
  const appMarket = new AppMarketService(client);
  const isInstalled = await appMarket.isAppInstalled(storeId, "signal");

  if (!isInstalled) {
    redirect("/dashboard/apps/signal");
  }

  const service = new SignalService(client);
  const [config, analytics, campaigns] = await Promise.all([
    service.getOrCreatePushConfig(storeId),
    service.getSignalAnalytics(storeId),
    service.getCampaigns(storeId),
  ]);

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <SignalView
        storeId={storeId}
        initialConfig={config}
        initialAnalytics={analytics}
        initialCampaigns={campaigns}
      />
    </div>
  );
}
