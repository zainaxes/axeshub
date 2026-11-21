import { redirect } from "next/navigation";
import { getCurrentStoreContext, getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { KeepsService } from "@/lib/apps/keeps/service";
import { KeepsView } from "../keeps-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Keeps — Wishlists & Saved Items | Axes Hub",
  description: "Manage customer wishlists, demand tracking, and guest-to-account merge policies.",
};

export const dynamic = "force-dynamic";

export default async function KeepsManagePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const { storeId, client } = await getStoreAndClient();
  const appMarket = new AppMarketService(client);
  const isInstalled = await appMarket.isAppInstalled(storeId, "keeps");

  if (!isInstalled) {
    redirect("/dashboard/apps/keeps");
  }

  const service = new KeepsService(client);
  const initialAnalytics = await service.getWishlistAnalytics(storeId);

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <KeepsView storeId={storeId} initialAnalytics={initialAnalytics} />
    </div>
  );
}
