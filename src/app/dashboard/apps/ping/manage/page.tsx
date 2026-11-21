import { redirect } from "next/navigation";
import { getCurrentStoreContext, getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { PingService } from "@/lib/apps/ping/service";
import { PingView } from "../ping-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Ping — Storefront Live Chat | Axes Hub",
  description: "Manage live visitor chat sessions, support inbox, canned responses, and widget availability.",
};

export const dynamic = "force-dynamic";

export default async function PingManagePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const { storeId, client } = await getStoreAndClient();
  const appMarket = new AppMarketService(client);
  const isInstalled = await appMarket.isAppInstalled(storeId, "ping");

  if (!isInstalled) {
    redirect("/dashboard/apps/ping");
  }

  const service = new PingService(client);
  const [config, analytics, canned] = await Promise.all([
    service.getOrCreateChatConfig(storeId),
    service.getPingAnalytics(storeId),
    service.getCannedResponses(storeId),
  ]);

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <PingView
        storeId={storeId}
        initialConfig={config}
        initialAnalytics={analytics}
        initialCanned={canned}
      />
    </div>
  );
}
