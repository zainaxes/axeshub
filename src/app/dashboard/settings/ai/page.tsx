import { redirect } from "next/navigation";
import { getCurrentStoreContext } from "@/lib/current-store";
import { SettingsNavHeader } from "@/components/settings/settings-nav-header";
import { AgentByokSettingsPanel } from "@/components/agent/AgentByokSettingsPanel";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AI Vault & Models | Settings",
  description: "Configure encrypted Bring-Your-Own-Key credentials and models for Axes Agent.",
};

export const dynamic = "force-dynamic";

export default async function SidekickSettingsPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      <SettingsNavHeader
        title="AI Vault & Models"
        subtitle="Connect and manage encrypted server-side BYOK keys for Google Gemini, OpenAI, Anthropic, Groq, or custom endpoints."
      />
      <AgentByokSettingsPanel />
    </div>
  );
}
