import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentStoreContext } from "@/lib/current-store";
import { AgentWorkspace } from "@/components/agent/AgentWorkspace";

export const metadata: Metadata = {
  title: "Axes Agent Workspace | Axes Hub",
  description: "Full-screen autonomous commerce engineering and operational console.",
};

export const dynamic = "force-dynamic";

export default async function AxesAgentWorkspacePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  return <AgentWorkspace />;
}
