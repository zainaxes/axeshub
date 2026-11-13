import { authorizePermission, type AuthorizationResult } from "@/lib/settings/rbac";
import type { AgentRuntimeActor, AgentToolDefinition } from "../types";

export interface PermissionDecision {
  authorized: boolean;
  deniedPermission?: string;
  requiresManagerApproval: boolean;
  reason?: string;
}

export type PermissionAuthorizer = (
  storeId: string,
  userId: string,
  permissionKey: string
) => Promise<AuthorizationResult>;

/**
 * Legacy-to-Canonical RBAC Permission Key Normalization Map.
 * Resolves historical mismatched keys against real `src/lib/settings/permissions-catalog.ts` keys
 * until all commerce tools migrate cleanly in Phase 4.
 */
const PERMISSION_ALIASES: Record<string, string> = {
  "analytics.view": "analytics.view_device_location",
  "orders.view_all_locations": "orders.manage_all_locations",
  "orders.edit": "orders.manage_all_locations",
  "customers.view": "customers.view_details",
  "customers.edit": "customers.edit_details",
  "inventory.view": "inventory.manage_transfers",
  "inventory.manage": "inventory.manage_transfers",
  "discounts.view": "discounts.codes",
  "discounts.edit": "discounts.custom",
  "settings.view": "settings.manage_receipt_settings",
  "settings.edit": "settings.manage_other_payments",
  "products.view": "orders.manage_all_locations",
  "products.edit": "inventory.manage_transfers",
  "products.manage": "inventory.manage_transfers",
  "products.delete": "orders.cancel",
};

export function normalizePermissionKey(key: string): string {
  return PERMISSION_ALIASES[key] || key;
}

/**
 * Centralized Permission Engine verifying:
 * - Tenant ownership / SuperAdmin context
 * - Store role permissions (with catalog key normalization)
 * - Manager override requirements
 */
export class AgentPermissionEngine {
  constructor(private authorizer: PermissionAuthorizer = authorizePermission) {}

  async checkToolPermission(
    tool: Pick<AgentToolDefinition, "name" | "requiredPermissions">,
    actor: AgentRuntimeActor
  ): Promise<PermissionDecision> {
    if (!tool.requiredPermissions || tool.requiredPermissions.length === 0) {
      return { authorized: true, requiresManagerApproval: false };
    }

    if (actor.isSuperAdmin || actor.isOwner) {
      return { authorized: true, requiresManagerApproval: false };
    }

    let requiresManagerApproval = false;

    for (const rawKey of tool.requiredPermissions) {
      const normalized = normalizePermissionKey(rawKey);
      const res = await this.authorizer(actor.storeId, actor.userId, normalized);
      if (!res.authorized) {
        if (res.requiresManagerApproval) {
          requiresManagerApproval = true;
          continue;
        }
        return {
          authorized: false,
          deniedPermission: normalized,
          requiresManagerApproval: false,
          reason:
            res.error ||
            `Permission denied: "${normalized}" is required to execute ${tool.name}.`,
        };
      }
    }

    return {
      authorized: true,
      requiresManagerApproval,
    };
  }
}

const PRIVATE_IPV4_RANGES = [
  /^127\./,
  /^10\./,
  /^0\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,
];

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "metadata.google.internal",
  "metadata",
  "0.0.0.0",
  "::1",
  "[::1]",
]);

/**
 * Deterministic SSRF guard for MCP connectors and Web Research fetches.
 * Blocks loopback, metadata endpoints (169.254.169.254), RFC1918 private networks,
 * non-HTTP(S) schemes, and embedded URL credentials.
 */
export function validateExternalUrl(rawUrl: string, allowHttp = false): { valid: true; url: URL } | { valid: false; reason: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, reason: "Invalid URL format." };
  }

  if (parsed.protocol !== "https:" && !(allowHttp && parsed.protocol === "http:")) {
    return { valid: false, reason: `Blocked protocol "${parsed.protocol}". Only HTTPS is allowed.` };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, reason: "URLs containing embedded credentials are blocked." };
  }

  const host = parsed.hostname.toLowerCase();
  if (!host || BLOCKED_HOSTNAMES.has(host) || host.endsWith(".local") || host.endsWith(".internal")) {
    return { valid: false, reason: `Blocked internal/restricted hostname "${host}".` };
  }

  if (PRIVATE_IPV4_RANGES.some((re) => re.test(host))) {
    return { valid: false, reason: `Blocked private or metadata IP address "${host}".` };
  }

  if (host.startsWith("[") && (host.includes("::1") || host.includes("fe80:") || host.includes("fc") || host.includes("fd"))) {
    return { valid: false, reason: `Blocked internal IPv6 address "${host}".` };
  }

  return { valid: true, url: parsed };
}

export function assertSafeExternalUrl(rawUrl: string, allowHttp = false): URL {
  const res = validateExternalUrl(rawUrl, allowHttp);
  if (!res.valid) {
    throw new Error(res.reason);
  }
  return res.url;
}
