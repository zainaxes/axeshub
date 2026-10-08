import { getCurrentStoreContext } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { SettingsNavHeader } from "@/components/settings/settings-nav-header";
import { NotificationsView } from "@/components/settings/notifications-view";
import { getNotificationsData } from "@/app/dashboard/settings/notification-actions";

export const dynamic = "force-dynamic";

export default async function NotificationsSettingsPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const {
    settings,
    templates,
    staffRecipients,
    webhooks,
    recentDeliveries,
  } = await getNotificationsData(ctx.storeId);

  return (
    <div className="space-y-6">
      <SettingsNavHeader
        title="Notifications & Webhooks"
        subtitle="Manage transactional emails, customer event triggers, staff summaries, fulfillment templates, and webhook streams."
      />

      <NotificationsView
        initialSettings={settings}
        initialTemplates={templates}
        initialStaffRecipients={staffRecipients}
        initialWebhooks={webhooks}
        initialDeliveries={recentDeliveries}
      />
    </div>
  );
}
