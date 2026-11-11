import { redirect } from "next/navigation";
import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { getAxesAgentSettings } from "@/lib/axes-agent/store-sync";
import { AxesAgentSettingsPanel } from "@/components/axes-agent/AxesAgentSettingsPanel";

export const dynamic = "force-dynamic";

export default async function AxesAgentSettingsPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) {
    redirect("/dashboard/admin/stores");
  }

  const client = await getScopedClient(ctx.isSuperAdmin);
  const initialSettings = await getAxesAgentSettings(client, ctx.storeId);

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="border-b border-black/10 pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-[#000000]">
          Axes Agent Settings
        </h1>
      </div>

      <AxesAgentSettingsPanel initialSettings={initialSettings} />
    </div>
  );
}
