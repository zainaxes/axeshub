import type { ZedCommand } from "../types";

export const staffListCommand: ZedCommand = {
  id: "staff.list",
  name: "List Store Staff",
  description: "View all staff members, accounts, and assigned roles for this store.",
  category: "settings",
  aliases: ["show staff", "list staff", "team members", "store users", "who is on staff", "list team"],
  requiredPermissions: [],
  parameters: [],
  riskLevel: "low",
  handler: async (ctx) => {
    const { data: staff, error } = await ctx.client
      .from("store_staff")
      .select(`
        id,
        user_id,
        email,
        user_type,
        role_id,
        secure_signin_required,
        status,
        created_at,
        store_roles (
          name,
          scope
        )
      `)
      .eq("store_id", ctx.storeId)
      .order("created_at", { ascending: false });

    if (error) {
      return { success: false, message: `Failed to query staff list: ${error.message}`, error: error.message };
    }

    if (!staff || staff.length === 0) {
      return {
        success: true,
        data: [],
        message: "No additional staff members registered. Only the store owner account is active.",
      };
    }

    const lines = staff.map((s: any) => {
      const roleName = s.store_roles?.name || "Unassigned";
      const statusBadge = s.status === "active" ? "🟢 Active" : "⚪ " + s.status;
      return `• **${s.email}** — Role: **${roleName}** (${s.user_type}) | ${statusBadge}`;
    });

    return {
      success: true,
      data: staff,
      message: `👥 **Store Staff (${staff.length}):**\n${lines.join("\n")}`,
    };
  },
};

export const rolesListCommand: ZedCommand = {
  id: "roles.list",
  name: "List Store Roles",
  description: "View custom and system roles configured for staff permissions in this store.",
  category: "settings",
  aliases: ["show roles", "list roles", "store roles", "permissions roles", "user roles"],
  requiredPermissions: [],
  parameters: [],
  riskLevel: "low",
  handler: async (ctx) => {
    const { data: roles, error } = await ctx.client
      .from("store_roles")
      .select("id, name, description, scope, grant_manager_approval, is_system")
      .eq("store_id", ctx.storeId)
      .order("created_at", { ascending: true });

    if (error) {
      return { success: false, message: `Failed to query roles: ${error.message}`, error: error.message };
    }

    if (!roles || roles.length === 0) {
      return {
        success: true,
        data: [],
        message: "No custom roles created. Default system owner permissions apply.",
      };
    }

    const lines = roles.map((r: any) => {
      const tag = r.is_system ? "[System]" : "[Custom]";
      const approval = r.grant_manager_approval ? " | 🛡️ Manager PIN Required" : "";
      return `• **${r.name}** ${tag} — Scope: \`${r.scope}\`${approval}${r.description ? `\n  _${r.description}_` : ""}`;
    });

    return {
      success: true,
      data: roles,
      message: `🛡️ **Configured Roles (${roles.length}):**\n${lines.join("\n")}`,
    };
  },
};
