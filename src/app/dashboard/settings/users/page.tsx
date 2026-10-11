import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { SettingsNavHeader } from "@/components/settings/settings-nav-header";
import { UsersManager } from "@/components/settings/users-manager";
import { PlanTier, StoreRole, StoreStaffMember } from "@/lib/settings/types";
import { ensureStoreRolesSeeded } from "@/lib/settings/rbac";

export const dynamic = "force-dynamic";

export default async function UsersSettingsPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Proactively seed default system roles
  await ensureStoreRolesSeeded(ctx.storeId);

  // Fetch Store Plan & Collaborator Code from theme_config
  const { data: store } = await supabase
    .from("stores")
    .select("id, name, theme_config")
    .eq("id", ctx.storeId)
    .single();

  const themeConfig = (store?.theme_config || {}) as Record<string, any>;
  const planTier = (themeConfig.plan_tier as PlanTier) || "basic";
  const collaboratorCode = themeConfig.collaborator_code || "5004";
  const collaboratorAccessEnabled = themeConfig.collaborator_access_enabled ?? true;

  // Fetch Roles (safely)
  const { data: rawRoles } = await supabase
    .from("store_roles")
    .select("id, store_id, name, description, scope, grant_manager_approval, is_system, created_at, updated_at")
    .eq("store_id", ctx.storeId)
    .order("name", { ascending: true });

  const rolesList: StoreRole[] = (rawRoles || []).map((r) => ({
    id: r.id,
    store_id: r.store_id,
    name: r.name,
    description: r.description || "",
    scope: r.scope as any,
    grant_manager_approval: r.grant_manager_approval,
    is_system: r.is_system,
    created_at: r.created_at,
    updated_at: r.updated_at,
  }));

  // Fetch Staff Users with joined role (safely)
  const { data: rawStaff } = await supabase
    .from("store_staff")
    .select(`
      id,
      store_id,
      user_id,
      email,
      user_type,
      role_id,
      secure_signin_required,
      status,
      created_at,
      updated_at,
      store_roles (
        name,
        scope
      )
    `)
    .eq("store_id", ctx.storeId)
    .order("created_at", { ascending: false });

  const staffList: StoreStaffMember[] = (rawStaff || []).map((s: any) => ({
    id: s.id,
    store_id: s.store_id,
    user_id: s.user_id,
    email: s.email,
    user_type: s.user_type,
    role_id: s.role_id,
    role_name: s.store_roles?.name || "Unassigned",
    role_scope: s.store_roles?.scope || "point_of_sale",
    secure_signin_required: s.secure_signin_required ?? false,
    status: s.status || "active",
    created_at: s.created_at,
    updated_at: s.updated_at,
  }));

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto">
      <SettingsNavHeader
        title="Users & Permissions"
        subtitle="Manage staff accounts, assign granular roles, and configure partner collaborator access."
      />
      <UsersManager
        staffList={staffList}
        rolesList={rolesList}
        planTier={planTier}
        collaboratorCode={collaboratorCode}
        collaboratorAccessEnabled={collaboratorAccessEnabled}
      />
    </div>
  );
}
