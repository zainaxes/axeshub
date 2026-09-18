import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { SettingsForm } from "@/components/settings-form";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const { data: store } = await supabase
    .from("stores")
    .select("id, name, slug, whatsapp_number, instagram_url, contact_number, theme_config")
    .eq("id", ctx.storeId)
    .single();

  if (!store) {
    return (
      <div className="rounded-lg border border-border p-6 text-center text-muted-foreground">
        Store settings could not be found.
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-6">Settings</h1>
      <SettingsForm store={store} />
    </div>
  );
}
