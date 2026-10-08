import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { notFound, redirect } from "next/navigation";
import { SettingsNavHeader } from "@/components/settings/settings-nav-header";
import { RoleEditorForm } from "@/components/settings/role-editor-form";
import { StoreRole } from "@/lib/settings/types";

export const dynamic = "force-dynamic";

interface EditRolePageProps {
  params: Promise<{ id: string }>;
}

export default async function EditRolePage(props: EditRolePageProps) {
  const { id } = await props.params;
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Fetch role
  const { data: role } = await supabase
    .from("store_roles")
    .select(`
      id,
      store_id,
      name,
      description,
      scope,
      grant_manager_approval,
      is_system,
      created_at,
      updated_at
    `)
    .eq("id", id)
    .eq("store_id", ctx.storeId)
    .single();

  if (!role) {
    notFound();
  }

  // Fetch role permissions
  const { data: perms } = await supabase
    .from("store_role_permissions")
    .select("permission_key, requires_manager_approval")
    .eq("role_id", role.id);

  const initialRole: StoreRole = {
    id: role.id,
    store_id: role.store_id,
    name: role.name,
    description: role.description || "",
    scope: role.scope as any,
    grant_manager_approval: role.grant_manager_approval,
    is_system: role.is_system,
    created_at: role.created_at,
    updated_at: role.updated_at,
    permissions: (perms || []).map((p) => ({
      permission_key: p.permission_key,
      requires_manager_approval: p.requires_manager_approval,
    })),
  };

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto">
      <SettingsNavHeader
        title={`Edit Role: ${role.name}`}
        subtitle={`Configure permission permissions and approval overrides for ${role.name}.`}
        backHref="/dashboard/settings/roles"
      />
      <RoleEditorForm initialRole={initialRole} />
    </div>
  );
}
