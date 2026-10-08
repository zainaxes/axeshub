import { getCurrentStoreContext } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { SettingsNavHeader } from "@/components/settings/settings-nav-header";
import { PoliciesView } from "@/components/settings/policies-view";
import {
  getStorePolicies,
  getStorePolicyRules,
} from "@/app/dashboard/settings/privacy-policy-actions";

export const dynamic = "force-dynamic";

export default async function PoliciesPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const [policiesRes, rulesRes] = await Promise.all([
    getStorePolicies(),
    getStorePolicyRules(),
  ]);

  const policies = policiesRes.data || [];
  const rules = rulesRes.data || [];

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto">
      <SettingsNavHeader
        title="Policies"
        subtitle="Manage written policies, default return windows, and legal requirements for your storefront."
      />
      <PoliciesView initialPolicies={policies} initialRules={rules} />
    </div>
  );
}
