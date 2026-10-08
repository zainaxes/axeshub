import { getCurrentStoreContext } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { SettingsNavHeader } from "@/components/settings/settings-nav-header";
import { CheckoutSettingsForm } from "@/components/settings/checkout-settings-form";
import { getCheckoutConfiguration } from "@/app/dashboard/settings/checkout-actions";

export const dynamic = "force-dynamic";

export default async function CheckoutSettingsPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const config = await getCheckoutConfiguration(ctx.storeId);

  return (
    <div className="space-y-6">
      <SettingsNavHeader
        title="Checkout Settings"
        subtitle="Configure customer contact method, address requirements, order tracking, tipping, and checkout rules."
      />

      <CheckoutSettingsForm config={config} />
    </div>
  );
}
