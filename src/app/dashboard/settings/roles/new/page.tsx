import { getCurrentStoreContext } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { SettingsNavHeader } from "@/components/settings/settings-nav-header";
import { RoleEditorForm } from "@/components/settings/role-editor-form";

export const dynamic = "force-dynamic";

export default async function NewRolePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto">
      <SettingsNavHeader
        title="Create Custom Role"
        subtitle="Define a custom role title, operational scope, and granular permissions."
        backHref="/dashboard/settings/roles"
      />
      <RoleEditorForm />
    </div>
  );
}
