import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { SettingsNavHeader } from "@/components/settings/settings-nav-header";
import { RolesListView } from "@/components/settings/roles-list-view";
import { StoreRole } from "@/lib/settings/types";
import { ensureStoreRolesSeeded } from "@/lib/settings/rbac";

export const dynamic = "force-dynamic";

export default async function RolesPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Proactively seed default system roles if needed
  await ensureStoreRolesSeeded(ctx.storeId);

  // Fetch roles
  const { data: rawRoles } = await supabase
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
    .eq("store_id", ctx.storeId)
    .order("name", { ascending: true });

  // Count staff assigned per role
  const { data: staffCounts } = await supabase
    .from("store_staff")
    .select("role_id")
    .eq("store_id", ctx.storeId);

  const countMap: Record<string, number> = {};
  (staffCounts || []).forEach((item) => {
    if (item.role_id) {
      countMap[item.role_id] = (countMap[item.role_id] || 0) + 1;
    }
  });

  const roles: StoreRole[] = (rawRoles || []).map((r) => ({
    id: r.id,
    store_id: r.store_id,
    name: r.name,
    description: r.description || "",
    scope: r.scope as any,
    grant_manager_approval: r.grant_manager_approval,
    is_system: r.is_system,
    created_at: r.created_at,
    updated_at: r.updated_at,
    staff_count: countMap[r.id] || 0,
  }));

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto">
      <SettingsNavHeader
        title="Roles & Permissions"
        subtitle="Configure permission sets for physical register staff, online merchandisers, and organization admins."
      />
      <RolesListView roles={roles} />
    </div>
  );
}
