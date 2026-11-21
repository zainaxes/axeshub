import { redirect } from "next/navigation";
import { getCurrentStoreContext, getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { PocketService } from "@/lib/apps/pocket/service";
import { PocketView } from "../pocket-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pocket — PWA Storefront Experience | Axes Hub",
  description: "Configure installable home screen experience, web app manifest, and offline caching rules.",
};

export const dynamic = "force-dynamic";

export default async function PocketManagePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const { storeId, client } = await getStoreAndClient();
  const appMarket = new AppMarketService(client);
  const isInstalled = await appMarket.isAppInstalled(storeId, "pocket");

  if (!isInstalled) {
    redirect("/dashboard/apps/pocket");
  }

  const service = new PocketService(client);
  const [config, diagnostics, analytics, manifest] = await Promise.all([
    service.getConfig(storeId),
    service.runDiagnostics(storeId),
    service.getPwaAnalytics(storeId),
    service.generateWebManifest(storeId),
  ]);

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <PocketView
        storeId={storeId}
        initialConfig={config}
        initialDiagnostics={diagnostics}
        initialAnalytics={analytics}
        initialManifest={manifest}
      />
    </div>
  );
}
