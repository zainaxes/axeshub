import { redirect } from "next/navigation";
import { getCurrentStoreContext } from "@/lib/current-store";
import { SettingsNavHeader } from "@/components/settings/settings-nav-header";
import { ByokSettingsPanel } from "@/components/sidekick/ByokSettingsPanel";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AI Sidekick (BYOK) | Settings",
  description: "Configure your Bring-Your-Own-Key AI provider and model for Axes Sidekick.",
};

export const dynamic = "force-dynamic";

export default async function SidekickSettingsPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      <SettingsNavHeader
        title="AI Sidekick (BYOK)"
        subtitle="Connect your own Google Gemini, OpenAI, Anthropic, Groq, or custom OpenAI-compatible model."
      />
      <ByokSettingsPanel />
    </div>
  );
}
