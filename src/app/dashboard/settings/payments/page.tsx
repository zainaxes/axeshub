import { getCurrentStoreContext } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { SettingsNavHeader } from "@/components/settings/settings-nav-header";
import { PaymentSettingsView } from "@/components/settings/payment-settings-view";
import { getPaymentSettingsData } from "@/app/dashboard/settings/checkout-actions";

export const dynamic = "force-dynamic";

export default async function PaymentSettingsPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const { settings, gateways, manualMethods } = await getPaymentSettingsData(ctx.storeId);

  return (
    <div className="space-y-6">
      <SettingsNavHeader
        title="Payment Settings"
        subtitle="Configure payment gateways, manual payment methods, capture preferences, and gift card policies."
      />

      <PaymentSettingsView
        settings={settings}
        gateways={gateways}
        manualMethods={manualMethods}
      />
    </div>
  );
}
