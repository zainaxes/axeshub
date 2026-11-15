import { redirect } from "next/navigation";
import { getCurrentStoreContext } from "@/lib/current-store";
import { SettingsNavHeader } from "@/components/settings/settings-nav-header";
import { ConnectorsView } from "./connectors-view";
import { getConnectorsStateAction } from "./actions";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Connectors & Backup Storage | Settings",
  description: "Configure store-isolated cloud storage connectors for Backblaze B2 and Koofr.",
};

export const dynamic = "force-dynamic";

export default async function ConnectorsSettingsPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const initialState = await getConnectorsStateAction();

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      <SettingsNavHeader
        title="Connectors & Backups"
        subtitle="Connect your own Backblaze B2 or Koofr cloud storage for encrypted store backups."
      />
      <ConnectorsView initialState={initialState} />
    </div>
  );
}
