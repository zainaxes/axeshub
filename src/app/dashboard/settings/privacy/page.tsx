import { getCurrentStoreContext } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { SettingsNavHeader } from "@/components/settings/settings-nav-header";
import { PrivacyView } from "@/components/settings/privacy-view";
import { getStorePrivacySettings } from "@/app/dashboard/settings/privacy-policy-actions";

export const dynamic = "force-dynamic";

export default async function CustomerPrivacyPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const res = await getStorePrivacySettings();

  const initialSettings = res.data || {
    store_id: ctx.storeId,
    privacy_policy_status: "automated",
    cookie_banner_enabled: true,
    cookie_banner_status: "automated",
    cookie_banner_regions: ["EU", "EEA", "UK", "CA"],
    cookie_banner_position: "bottom",
    data_sharing_opt_out_enabled: true,
    data_sharing_opt_out_status: "automated",
    data_sharing_opt_out_regions: ["US-CA", "US-VA", "US-CO", "US-CT", "US-UT"],
    network_intelligence_enabled: true,
    marketing_email_checkout_enabled: true,
    marketing_sms_checkout_enabled: true,
    marketing_double_opt_in_enabled: false,
    marketing_consent_tracking_enabled: true,
  };

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto">
      <SettingsNavHeader
        title="Customer Privacy"
        subtitle="Manage privacy policies, regional cookie banners, and network intelligence settings."
      />
      <PrivacyView initialSettings={initialSettings} />
    </div>
  );
}
