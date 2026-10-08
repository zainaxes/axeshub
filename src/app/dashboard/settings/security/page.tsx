import { getCurrentStoreContext } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { SettingsNavHeader } from "@/components/settings/settings-nav-header";
import { SecurityOverviewView } from "@/components/settings/security-overview-view";
import {
  getCollaboratorSettings,
  getCollaboratorRequests,
} from "@/app/dashboard/settings/privacy-policy-actions";

export const dynamic = "force-dynamic";

export default async function SecurityOverviewPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const [collabRes, reqsRes] = await Promise.all([
    getCollaboratorSettings(),
    getCollaboratorRequests(),
  ]);

  const initialSettings = collabRes.data || {
    store_name: "My Store",
    collaborator_request_code: "5004",
    collaborator_code_required: true,
    collaborator_requests_enabled: true,
  };

  const initialRequests = reqsRes.data || [];

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto">
      <SettingsNavHeader
        title="Security & Collaborators"
        subtitle="Manage collaborator access codes, partner request approvals, and view user audit logs."
      />
      <SecurityOverviewView
        initialSettings={initialSettings}
        initialRequests={initialRequests}
      />
    </div>
  );
}
