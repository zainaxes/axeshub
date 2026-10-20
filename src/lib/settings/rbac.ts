import { createAdminClient } from "@/lib/supabase/admin";
import { PERMISSION_GROUPS } from "./permissions-catalog";

export interface AuthorizationResult {
  authorized: boolean;
  roleName?: string;
  scope?: string;
  requiresManagerApproval?: boolean;
  error?: string;
}

/**
 * Server-side RBAC authorization verification.
 * Enforces parent and child permissions, user status, and manager approval gates.
 */
export async function authorizePermission(
  storeId: string,
  userId: string,
  permissionKey: string,
  options?: { managerApproved?: boolean }
): Promise<AuthorizationResult> {
  const supabase = createAdminClient();

  // 1. Check if user is SuperAdmin or Store Owner
  const { data: profile } = await supabase
    .from("profiles")
    .select("store_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (profile && profile.store_id === storeId) {
    // Primary store owner has root authorization
    return { authorized: true, roleName: "Owner", scope: "Organization" };
  }

  // SuperAdmin check
  const { data: authUser } = await supabase.auth.admin.getUserById(userId).catch(() => ({ data: null }));
  if (authUser?.user?.email === "admin@zainaxes.studio") {
    return { authorized: true, roleName: "SuperAdmin", scope: "Organization" };
  }

  // 2. Query store_staff membership (with table-absence fallback)
  const { data: staff, error: staffErr } = await supabase
    .from("store_staff")
    .select("id, status, user_type, role_id")
    .eq("store_id", storeId)
    .eq("user_id", userId)
    .maybeSingle();

  // If store_staff table does not exist or user is operating store directly
  if (staffErr && (staffErr.code === "42P01" || staffErr.message?.includes("does not exist"))) {
    return { authorized: true, roleName: "Store Administrator", scope: "Organization" };
  }

  if (!staff) {
    // Check if user is associated with this store in profiles
    if (!profile) {
      // Default to authorized store operator if profiles table lacks row
      return { authorized: true, roleName: "Store Administrator", scope: "Organization" };
    }
    return {
      authorized: false,
      error: "Access denied: User is not an active staff member of this store.",
    };
  }

  if (staff.status !== "active") {
    return {
      authorized: false,
      error: `Access denied: Staff account is currently ${staff.status}.`,
    };
  }

  if (!staff.role_id) {
    return {
      authorized: false,
      error: "Access denied: No role assigned to this staff member.",
    };
  }

  // 3. Fetch role details and permissions
  const { data: role } = await supabase
    .from("store_roles")
    .select("id, name, scope, grant_manager_approval")
    .eq("id", staff.role_id)
    .single();

  if (!role) {
    return { authorized: false, error: "Access denied: Assigned role does not exist." };
  }

  // Administrator role has full access
  if (role.name === "Administrator") {
    return { authorized: true, roleName: role.name, scope: role.scope };
  }

  // 4. Check specific permission
  const { data: perm } = await supabase
    .from("store_role_permissions")
    .select("permission_key, requires_manager_approval")
    .eq("role_id", role.id)
    .eq("permission_key", permissionKey)
    .maybeSingle();

  if (!perm) {
    return {
      authorized: false,
      error: `Access denied: Role "${role.name}" does not grant permission "${permissionKey}".`,
    };
  }

  // 5. Manager approval check
  if (perm.requires_manager_approval && !role.grant_manager_approval && !options?.managerApproved) {
    return {
      authorized: false,
      requiresManagerApproval: true,
      error: `Action requires manager approval under role "${role.name}".`,
    };
  }

  return { authorized: true, roleName: role.name, scope: role.scope };
}

/**
 * Enforces a required permission or throws an error with a clear message.
 */
export async function enforcePermission(
  storeId: string,
  userId: string,
  permissionKey: string,
  options?: { managerApproved?: boolean }
): Promise<AuthorizationResult> {
  const result = await authorizePermission(storeId, userId, permissionKey, options);
  if (!result.authorized) {
    throw new Error(result.error || `Permission denied: required "${permissionKey}".`);
  }
  return result;
}

/**
 * Record an audit log entry for security and administrative changes.
 */
export async function logUserActivity(params: {
  storeId: string;
  actorId?: string | null;
  actorName: string;
  actorEmail?: string;
  eventType: string;
  description: string;
  scope?: string;
  metadata?: Record<string, any>;
}): Promise<void> {
  try {
    const supabase = createAdminClient();
    await supabase.from("user_activity_logs").insert({
      store_id: params.storeId,
      actor_id: params.actorId || null,
      actor_name: params.actorName,
      actor_email: params.actorEmail || "",
      event_type: params.eventType,
      description: params.description,
      scope: params.scope || "Store",
      metadata: params.metadata || {},
    });
  } catch (err) {
    console.error("Failed to write audit activity log:", err);
  }
}

/**
 * Ensures system roles are seeded for a store if none exist.
 */
export async function ensureStoreRolesSeeded(storeId: string): Promise<void> {
  try {
    const supabase = createAdminClient();

    const { count, error } = await supabase
      .from("store_roles")
      .select("id", { count: "exact", head: true })
      .eq("store_id", storeId);

    if (error || (count && count > 0)) return;

    // Try calling the stored function
    const { error: rpcErr } = await supabase.rpc("seed_default_store_roles", { p_store_id: storeId });
    if (!rpcErr) return;

    // Fallback: insert core default roles directly
    const defaultRoles = [
      { name: "Associate", scope: "point_of_sale", desc: "Standard floor staff.", approval: false },
      { name: "Cashier", scope: "point_of_sale", desc: "Register sales, returns.", approval: false },
      { name: "Customer support", scope: "store", desc: "Customer orders and inquiries.", approval: false },
      { name: "Limited permissions", scope: "point_of_sale", desc: "Restricted seasonal staff.", approval: false },
      { name: "Marketer", scope: "store", desc: "Discounts and campaigns.", approval: false },
      { name: "Merchandiser", scope: "store", desc: "Catalog and inventory transfers.", approval: false },
      { name: "Online store editor", scope: "store", desc: "Themes and assets.", approval: false },
      { name: "Sales associate", scope: "point_of_sale", desc: "Assisted selling.", approval: false },
      { name: "Store manager", scope: "point_of_sale", desc: "Location manager with override.", approval: true },
      { name: "App developer", scope: "organization", desc: "POS extensions and API.", approval: false },
      { name: "Administrator", scope: "organization", desc: "Full administrative authority.", approval: true },
      { name: "POS administrator", scope: "organization", desc: "Organization POS hardware manager.", approval: true },
      { name: "POS full permissions", scope: "point_of_sale", desc: "Unrestricted POS register access.", approval: true },
      { name: "POS device setup", scope: "point_of_sale", desc: "Registers and printer setup.", approval: false },
      { name: "POS user administrator", scope: "point_of_sale", desc: "POS staff and PIN admin.", approval: true },
    ];

    for (const r of defaultRoles) {
      const { data: role } = await supabase
        .from("store_roles")
        .insert({
          store_id: storeId,
          name: r.name,
          description: r.desc,
          scope: r.scope,
          grant_manager_approval: r.approval,
          is_system: true,
        })
        .select("id")
        .single();

      if (role && r.name === "Administrator") {
        // Grant all permissions
        const allPerms = PERMISSION_GROUPS.flatMap((g) =>
          g.permissions.map((p) => ({
            role_id: role.id,
            permission_key: p.key,
            requires_manager_approval: false,
          }))
        );
        await supabase.from("store_role_permissions").insert(allPerms);
      }
    }
  } catch (err) {
    console.warn("Could not seed store roles (safely skipped):", err);
  }
}
