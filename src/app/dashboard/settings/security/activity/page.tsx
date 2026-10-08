import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { SettingsNavHeader } from "@/components/settings/settings-nav-header";
import { ActivityLogsView } from "@/components/settings/activity-logs-view";
import { UserActivityLogItem } from "@/lib/settings/types";

export const dynamic = "force-dynamic";

export default async function ActivityLogsPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Fetch Store Timezone
  const { data: store } = await supabase
    .from("stores")
    .select("store_timezone")
    .eq("id", ctx.storeId)
    .single();

  const timeZone = store?.store_timezone || "Asia/Karachi";

  // Fetch Activity Logs
  const { data: rawLogs } = await supabase
    .from("user_activity_logs")
    .select("id, store_id, actor_name, actor_email, event_type, description, scope, metadata, created_at")
    .eq("store_id", ctx.storeId)
    .order("created_at", { ascending: false })
    .limit(100);

  const logs: UserActivityLogItem[] = (rawLogs || []).map((l) => ({
    id: l.id,
    store_id: l.store_id,
    actor_name: l.actor_name,
    actor_email: l.actor_email,
    event_type: l.event_type,
    description: l.description,
    scope: l.scope || "Store",
    metadata: l.metadata,
    created_at: l.created_at,
  }));

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto">
      <SettingsNavHeader
        title="Activity Log"
        subtitle="Auditable record of administrative and security events performed across your store."
      />
      <ActivityLogsView logs={logs} timeZone={timeZone} />
    </div>
  );
}
