import { redirect } from "next/navigation";
import { getCurrentStoreContext } from "@/lib/current-store";
import { SettingsNavHeader } from "@/components/settings/settings-nav-header";
import { AgentDevicesManager } from "@/components/settings/agent-devices-manager";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Agent Devices | Developer Settings",
  description: "Connect and manage local developer computers running Axes Agent Companion.",
};

export const dynamic = "force-dynamic";

export default async function AgentDevicesPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      <SettingsNavHeader
        title="Agent Devices"
        subtitle="Manage connected developer computers running Axes Agent local execution companion."
      />
      <AgentDevicesManager />
    </div>
  );
}
