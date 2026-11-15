import { redirect } from "next/navigation";
import { getCurrentStoreContext } from "@/lib/current-store";
import { AxesAgentWorkspace } from "@/components/axes-agent/AxesAgentWorkspace";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Axes Agent | Store Developer & Copilot",
  description: "Chat with your AI store developer, inspect code, run terminal actions, and automate your ecommerce store.",
};

export const dynamic = "force-dynamic";

export default async function AxesAgentPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) {
    redirect("/dashboard/admin/stores");
  }

  return (
    <div className="h-[calc(100vh-64px)] w-full overflow-hidden rounded-2xl border border-black/15 bg-[#d6d1dc] shadow-sm">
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
