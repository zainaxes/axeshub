import { authorizePermission } from "@/lib/settings/rbac";
import type { ZedCommand, ZedExecutionContext } from "./types";

export interface PermissionCheckResult {
  authorized: boolean;
  deniedPermission?: string;
  error?: string;
}

/**
 * Validates that the active user possesses all required permissions for the given Zed command.
 */
export async function checkCommandPermissions(
  command: ZedCommand,
  ctx: ZedExecutionContext
): Promise<PermissionCheckResult> {
  // If no permissions required, automatically authorized
  if (!command.requiredPermissions || command.requiredPermissions.length === 0) {
    return { authorized: true };
  }

  // SuperAdmin and Store Owner have root authorization
  if (ctx.isSuperAdmin) {
    return { authorized: true };
  }

  for (const permKey of command.requiredPermissions) {
    const authResult = await authorizePermission(ctx.storeId, ctx.userId, permKey);
    if (!authResult.authorized) {
      return {
        authorized: false,
        deniedPermission: permKey,
        error:
          authResult.error ||
          `Permission denied: Your account lacks the required "${permKey}" permission for ${command.name}.`,
      };
    }
  }

  return { authorized: true };
}
