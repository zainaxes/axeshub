import { getCurrentStoreContext } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { SettingsNavHeader } from "@/components/settings/settings-nav-header";
import { CustomerAccountsView } from "@/components/settings/customer-accounts-view";
import { getCustomerAccountSettingsData } from "@/app/dashboard/settings/checkout-actions";

export const dynamic = "force-dynamic";

export default async function CustomerAccountsSettingsPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const settings = await getCustomerAccountSettingsData(ctx.storeId);

  return (
    <div className="space-y-6">
      <SettingsNavHeader
        title="Customer Accounts"
        subtitle="Manage customer account sign-in methods, login experience, self-service return rules, and account portal URLs."
      />

      <CustomerAccountsView
        initialSettings={settings}
        storeSlug={ctx.storeSlug}
      />
    </div>
  );
}
