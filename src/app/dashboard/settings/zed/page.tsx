import { getCurrentStoreContext } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { SettingsNavHeader } from "@/components/settings/settings-nav-header";
import { ZedSettingsForm } from "@/components/settings/zed-settings-form";
import { getZedStoreConfig } from "./actions";

export const dynamic = "force-dynamic";

export default async function ZedSettingsPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const config = await getZedStoreConfig();

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      <SettingsNavHeader
        title="Zed Agent & AI"
        subtitle="Manage operating modes (Mode A Local vs Mode B BYOK), external provider keys, and safety confirmation gates."
        backHref="/dashboard/settings"
      />

      <ZedSettingsForm initialConfig={config} />
    </div>
  );
}
