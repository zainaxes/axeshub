import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { ZedStudioClient } from "./zed-studio-client";

export const dynamic = "force-dynamic";

export default async function ZedStudioPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  if (ctx.isSuperAdmin && !ctx.isManagingStore) {
    redirect("/dashboard/admin/stores");
  }

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Fetch current store theme_config for zed_config
  const { data: store } = await supabase
    .from("stores")
    .select("name, slug, theme_config")
    .eq("id", ctx.storeId)
    .maybeSingle();

  const rawConfig = store?.theme_config;
  const zedConfig = (typeof rawConfig === "object" && rawConfig !== null && !Array.isArray(rawConfig))
    ? (rawConfig.zed_config || (rawConfig as any).metafields_config?.zed_config)
    : null;

  const mode = zedConfig?.mode || "mode_a_local";
  const providerId = zedConfig?.providerId || "local";
  const voiceEnabled = zedConfig?.voiceEnabled ?? true;

  return (
    <div className="p-4 sm:p-6">
      <ZedStudioClient
        storeName={store?.name || ctx.storeName || "My Store"}
        storeSlug={store?.slug || ctx.storeSlug || ""}
        mode={mode}
        providerId={providerId}
        voiceEnabled={voiceEnabled}
      />
    </div>
  );
}
