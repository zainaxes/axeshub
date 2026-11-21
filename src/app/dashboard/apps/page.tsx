import { redirect } from "next/navigation";
import { getCurrentStoreContext } from "@/lib/current-store";
import { getAppMarketStateAction } from "./actions";
import { AppMarketView } from "./market-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "App Market | Axes Hub",
  description: "Browse, install, and manage modular commerce applications for your store.",
};

export const dynamic = "force-dynamic";

export default async function AppMarketPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const state = await getAppMarketStateAction();

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <AppMarketView apps={state.apps} installedMap={state.installedMap} />
    </div>
  );
}
