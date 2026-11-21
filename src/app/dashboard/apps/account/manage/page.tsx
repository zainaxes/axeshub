import { redirect } from "next/navigation";
import { getCurrentStoreContext, getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { AccountService } from "@/lib/apps/account/service";
import { AccountView } from "../account-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Account — Customer Portal & Self-Service | Axes Hub",
  description: "Manage customer portal settings, address policies, privacy compliance, and dynamic app links.",
};

export const dynamic = "force-dynamic";

export default async function AccountManagePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const { storeId, client } = await getStoreAndClient();
  const appMarket = new AppMarketService(client);
  const isInstalled = await appMarket.isAppInstalled(storeId, "account");

  if (!isInstalled) {
    redirect("/dashboard/apps/account");
  }

  const service = new AccountService(client);
  const [settings, analytics, privacyRequests, portalNav] = await Promise.all([
    service.getSettings(storeId),
    service.getAccountAnalytics(storeId),
    service.getPrivacyRequests(storeId),
    service.getPortalNavigation(storeId, appMarket),
  ]);

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <AccountView
        storeId={storeId}
        initialSettings={settings}
        initialAnalytics={analytics}
        initialPrivacyRequests={privacyRequests}
        initialPortalNav={portalNav}
      />
    </div>
  );
}
