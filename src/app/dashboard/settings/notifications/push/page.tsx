import { getCurrentStoreContext } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { SettingsNavHeader } from "@/components/settings/settings-nav-header";
import { PushNotificationsView } from "@/components/settings/push-notifications-view";
import { getStorePushPreferences } from "@/app/dashboard/settings/privacy-policy-actions";

export const dynamic = "force-dynamic";

export default async function PushNotificationsPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const res = await getStorePushPreferences();

  const initialPrefs = res.data || {
    store_id: ctx.storeId,
    critical_alerts_enabled: true,
    fulfillments_enabled: true,
    new_orders_enabled: true,
    setup_tips_enabled: true,
    timeline_mentions_enabled: true,
    sounds_installed: true,
    sound_package_name: "zedhub_chime",
    security_updates_enabled: true,
    mfa_notifications_enabled: true,
  };

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto">
      <SettingsNavHeader
        title="Push notifications"
        subtitle="Manage operating system push alerts, notification sounds, and multi-factor security notices."
        backHref="/dashboard/settings/notifications"
      />
      <PushNotificationsView initialPrefs={initialPrefs} />
    </div>
  );
}
