import { redirect } from "next/navigation";
import { getCurrentStoreContext } from "@/lib/current-store";
import { AxesAgentWorkspace } from "@/components/axes-agent/AxesAgentWorkspace";

export const dynamic = "force-dynamic";

export default async function AxesAgentPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  if (ctx.isSuperAdmin && !ctx.isManagingStore) {
    redirect("/dashboard/admin/stores");
  }

  return (
    <div className="h-[calc(100vh-8rem)] rounded-2xl border border-[#a59cb0] overflow-hidden bg-[#d6d1dc]">
      <AxesAgentWorkspace
        storeName={ctx.storeName}
        storeSlug={ctx.storeSlug}
        userName={ctx.userEmail}
        variant="overlay"
        agentRole="dashboard"
      />
    </div>
  );
}
