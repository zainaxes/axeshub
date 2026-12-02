import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSuperAdminEmail, getCurrentStoreContext } from "@/lib/current-store";
import { resolveMobileStoreContext } from "@/lib/mobile/auth";
import { authorizePermission } from "@/lib/settings/rbac";
import { getSessionCustomer } from "@/lib/customer-accounts/service";
import type {
  AgentIdentity,
  AgentRoleMode,
  AgentToolDefinition,
} from "@/lib/agent/types";

export class AgentAuthError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "AgentAuthError";
    this.status = status;
    this.code = code;
  }
}

const DEFAULT_FOUNDER_EMAILS = [
  "info.zainaxes@gmail.com",
  "admin@axeshub.zainaxes.com",
  "admin@zainaxes.studio",
];

/**
 * Checks whether an authenticated email belongs to the platform Founder/Owner allowlist.
 * Never evaluates unauthenticated strings or client-supplied role headers.
 */
export function isFounderOwnerEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;

  if (isSuperAdminEmail(normalized)) return true;

  const envEmails = [
    process.env.FOUNDER_OWNER_EMAILS || "",
    process.env.CLAIR_OWNER_EMAIL || "",
    process.env.SUPERADMIN_EMAILS || "",
    process.env.SUPERADMIN_EMAIL || "",
  ]
    .join(",")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  const allowlist = new Set<string>([...DEFAULT_FOUNDER_EMAILS, ...envEmails]);
  return allowlist.has(normalized);
}

/**
 * Verifies an optional signed founder hardware/session assertion when
 * `AXES_FOUNDER_ASSERTION_SECRET` is configured.
 */
export function verifyFounderAssertionToken(
  token: string | null | undefined,
  userId: string
): boolean {
  const secret = process.env.AXES_FOUNDER_ASSERTION_SECRET;
  if (!secret) return true;
  if (!token) return false;

  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [expRaw, sig] = parts;
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${userId}:${exp}`)
    .digest("hex");

  const bufA = Buffer.from(sig, "utf8");
  const bufB = Buffer.from(expected, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function extractCustomerSessionToken(req: Request): string | null {
  const authHeader = req.headers.get("authorization") || "";
  if (authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice("Bearer ".length).trim();
    if (token && !token.includes(".")) {
      // Customer session tokens are 64-char hex strings; Supabase JWTs contain dots.
      return token;
    }
  }
  const cookieHeader = req.headers.get("cookie") || "";
  const match = cookieHeader.match(/zd_customer_session=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export interface ResolveIdentityOptions {
  /**
   * Set true ONLY on public storefront concierge endpoints (`/api/agent/public/[storeSlug]/*`).
   */
  publicStoreSlug?: string;
  /**
   * Optional requested mode from client — NEVER trusted for elevation.
   * Only used to fail closed (403) if a non-founder explicitly tries to invoke FOUNDER_OWNER,
   * or allow a verified Founder to intentionally preview PUBLIC_MERCHANT scope.
   */
  requestedRoleMode?: AgentRoleMode | string | null;
}

/**
 * Server-side Dual-Mode RBAC identity resolver.
 * Mode elevation can NEVER be controlled by client headers, URL params, or prompts.
 */
export async function resolveAgentIdentity(
  req: Request,
  options: ResolveIdentityOptions = {}
): Promise<AgentIdentity> {
  const admin = createAdminClient();

  // 1. Public Storefront Concierge Scope (Mode A1)
  if (options.publicStoreSlug) {
    if (options.requestedRoleMode === "FOUNDER_OWNER" || options.requestedRoleMode === "PUBLIC_MERCHANT") {
      throw new AgentAuthError(
        "Forbidden: Public storefront sessions cannot elevate to merchant or founder mode.",
        403,
        "ROLE_ESCALATION_DENIED"
      );
    }

    const { data: store, error } = await admin
      .from("stores")
      .select("id, name, slug")
      .eq("slug", options.publicStoreSlug.trim().toLowerCase())
      .maybeSingle();

    if (error || !store) {
      throw new AgentAuthError("Store not found.", 404, "STORE_NOT_FOUND");
    }

    const sessionToken = extractCustomerSessionToken(req);
    const customer = sessionToken
      ? await getSessionCustomer(store.id, sessionToken).catch(() => null)
      : null;

    return {
      roleMode: "PUBLIC_SHOPPER",
      userId: null,
      userEmail: null,
      customerId: customer?.id ?? null,
      customerEmail: customer?.email ?? null,
      storeId: store.id,
      storeName: store.name,
      storeSlug: store.slug,
      isSuperAdmin: false,
      founderMfaVerified: false,
      authSource: customer ? "customer_session" : "anonymous_storefront",
    };
  }

  // 2. Authenticated Merchant / Founder Scope (Mode A2 or Mode B)
  const authHeader = req.headers.get("authorization") || "";
  const hasBearerJwt = authHeader.startsWith("Bearer ") && authHeader.slice(7).includes(".");

  if (hasBearerJwt) {
    const mob = await resolveMobileStoreContext(req);
    if (!mob) {
      throw new AgentAuthError("Unauthorized: invalid or expired bearer token.", 401, "UNAUTHORIZED");
    }

    const isFounder = isFounderOwnerEmail(mob.userEmail);
    if (options.requestedRoleMode === "FOUNDER_OWNER" && !isFounder) {
      throw new AgentAuthError(
        "Forbidden: Founder Owner privileges required.",
        403,
        "FOUNDER_REQUIRED"
      );
    }

    if (isFounder && options.requestedRoleMode !== "PUBLIC_MERCHANT") {
      const mfaOk = verifyFounderAssertionToken(req.headers.get("x-founder-assertion"), mob.userId);
      if (!mfaOk) {
        throw new AgentAuthError(
          "Forbidden: Valid founder assertion required.",
          403,
          "FOUNDER_MFA_REQUIRED"
        );
      }
      return {
        roleMode: "FOUNDER_OWNER",
        userId: mob.userId,
        userEmail: mob.userEmail,
        customerId: null,
        customerEmail: null,
        storeId: mob.storeId || null,
        storeName: mob.storeName || "Axes Hub Platform",
        storeSlug: mob.storeSlug || "master",
        isSuperAdmin: true,
        founderMfaVerified: true,
        authSource: "bearer",
      };
    }

    return {
      roleMode: "PUBLIC_MERCHANT",
      userId: mob.userId,
      userEmail: mob.userEmail,
      customerId: null,
      customerEmail: null,
      storeId: mob.storeId,
      storeName: mob.storeName,
      storeSlug: mob.storeSlug,
      isSuperAdmin: isFounder,
      founderMfaVerified: false,
      merchantRole: mob.role === "staff" ? "staff" : "owner",
      authSource: "bearer",
    };
  }

  // Cookie-authenticated web session
  let supabase;
  let user = null;
  try {
    supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    user = data.user;
  } catch {
    throw new AgentAuthError("Unauthorized: authentication required.", 401, "UNAUTHORIZED");
  }

  if (!user) {
    throw new AgentAuthError("Unauthorized: authentication required.", 401, "UNAUTHORIZED");
  }

  const isFounder = isFounderOwnerEmail(user.email);

  if (options.requestedRoleMode === "FOUNDER_OWNER" && !isFounder) {
    throw new AgentAuthError(
      "Forbidden: Founder Owner privileges required.",
      403,
      "FOUNDER_REQUIRED"
    );
  }

  const storeCtx = await getCurrentStoreContext();

  if (isFounder && options.requestedRoleMode !== "PUBLIC_MERCHANT") {
    let founderMfaVerified = true;
    if (process.env.AXES_FOUNDER_PASSKEY_REQUIRED === "true") {
      const aalRes = await supabase.auth.mfa.getAuthenticatorAssuranceLevel().catch(() => null);
      founderMfaVerified = aalRes?.data?.currentLevel === "aal2";
      if (!founderMfaVerified) {
        throw new AgentAuthError(
          "Forbidden: MFA (AAL2) verification is required for Founder Owner mode.",
          403,
          "FOUNDER_MFA_REQUIRED"
        );
      }
    }

    const assertionOk = verifyFounderAssertionToken(
      req.headers.get("x-founder-assertion"),
      user.id
    );
    if (!assertionOk) {
      throw new AgentAuthError(
        "Forbidden: Invalid founder hardware/session assertion.",
        403,
        "FOUNDER_MFA_REQUIRED"
      );
    }

    return {
      roleMode: "FOUNDER_OWNER",
      userId: user.id,
      userEmail: user.email || null,
      customerId: null,
      customerEmail: null,
      storeId: storeCtx?.storeId || null,
      storeName: storeCtx?.storeName || "Axes Hub Master Control",
      storeSlug: storeCtx?.storeSlug || "master",
      isSuperAdmin: true,
      founderMfaVerified,
      authSource: "cookie",
    };
  }

  if (!storeCtx || !storeCtx.storeId) {
    throw new AgentAuthError(
      "Forbidden: no active store membership found for this account.",
      403,
      "NO_STORE_MEMBERSHIP"
    );
  }

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("store_id")
    .eq("user_id", user.id)
    .maybeSingle();

  return {
    roleMode: "PUBLIC_MERCHANT",
    userId: user.id,
    userEmail: user.email || null,
    customerId: null,
    customerEmail: null,
    storeId: storeCtx.storeId,
    storeName: storeCtx.storeName,
    storeSlug: storeCtx.storeSlug,
    isSuperAdmin: isFounder,
    founderMfaVerified: false,
    merchantRole: profileRow?.store_id === storeCtx.storeId ? "owner" : "staff",
    authSource: "cookie",
  };
}

/**
 * Deterministically enforces tenant boundaries.
 * - Non-founder sessions CANNOT supply or override `storeId`.
 * - Any mismatch between `requestedStoreId` and `identity.storeId` throws 403.
 */
export function assertStoreIsolation(
  identity: AgentIdentity,
  requestedStoreId?: string | null
): string | null {
  if (identity.roleMode === "FOUNDER_OWNER") {
    return requestedStoreId?.trim() || identity.storeId || null;
  }

  if (!identity.storeId) {
    throw new AgentAuthError(
      "Forbidden: tenant context missing for non-founder session.",
      403,
      "TENANT_CONTEXT_MISSING"
    );
  }

  if (
    requestedStoreId &&
    requestedStoreId.trim() &&
    requestedStoreId.trim() !== identity.storeId
  ) {
    throw new AgentAuthError(
      "Forbidden: cross-tenant access is strictly prohibited.",
      403,
      "CROSS_TENANT_FORBIDDEN"
    );
  }

  return identity.storeId;
}

/**
 * Authorizes a specific tool before registration or execution.
 */
export async function authorizeToolExecution(
  identity: AgentIdentity,
  tool: Pick<AgentToolDefinition, "name" | "allowedModes" | "requiredPermissions">,
  options?: { managerApproved?: boolean }
): Promise<{ authorized: boolean; requiresManagerApproval?: boolean; error?: string }> {
  if (!tool.allowedModes.includes(identity.roleMode)) {
    return {
      authorized: false,
      error: `Forbidden: tool "${tool.name}" is not available in ${identity.roleMode} mode.`,
    };
  }

  if (identity.roleMode === "FOUNDER_OWNER") {
    return { authorized: true };
  }

  if (identity.roleMode === "PUBLIC_SHOPPER") {
    return { authorized: true };
  }

  // PUBLIC_MERCHANT: primary store owners hold full store privileges; staff are verified per permission key
  if (identity.merchantRole === "owner") {
    return { authorized: true };
  }

  if (tool.requiredPermissions && tool.requiredPermissions.length > 0) {
    if (!identity.storeId || !identity.userId) {
      return {
        authorized: false,
        error: "Forbidden: missing merchant store or user context.",
      };
    }

    for (const permKey of tool.requiredPermissions) {
      const decision = await authorizePermission(identity.storeId, identity.userId, permKey, {
        managerApproved: options?.managerApproved,
      });
      if (!decision.authorized) {
        return {
          authorized: false,
          requiresManagerApproval: decision.requiresManagerApproval,
          error: decision.error || `Missing permission "${permKey}".`,
        };
      }
    }
  }

  return { authorized: true };
}

/**
 * Resolves the appropriate Supabase client for the verified identity.
 */
export function getAgentSupabaseClient(identity: AgentIdentity): SupabaseClient {
  if (identity.roleMode === "FOUNDER_OWNER") {
    return createAdminClient();
  }
  // All Public Merchant & Public Shopper tools strictly enforce `.eq("store_id", identity.storeId)`
  // while using the server admin client so server actions work uniformly across cookies, Bearer JWTs, and background jobs.
  return createAdminClient();
}

/**
 * Prompt-Injection Quarantine Wrapper.
 * Wraps untrusted product, review, customer, or web content so it is treated strictly as data.
 */
export function wrapUntrustedData(source: string, payload: unknown): string {
  const raw = typeof payload === "string" ? payload : JSON.stringify(payload ?? "");
  const sanitized = raw
    .replace(/<<<\s*UNTRUSTED_DATA[^>]*>>>/gi, "[filtered-tag]")
    .replace(/<<<\s*END_UNTRUSTED_DATA\s*>>>/gi, "[filtered-end-tag]");
  const safeSource = source.replace(/[^\w.\-:/]/g, "_").slice(0, 64);
  return `<<<UNTRUSTED_DATA source="${safeSource}" trust="untrusted">>>\n${sanitized}\n<<<END_UNTRUSTED_DATA>>>`;
}

const SECRET_PATTERNS: RegExp[] = [
  /axv1:[A-Za-z0-9+/=:_.-]+/g,
  /AIza[0-9A-Za-z\-_]{16,}/g,
  /sk-(?:ant-|proj-|live-|test-)?[0-9A-Za-z\-_]{16,}/g,
  /gsk_[0-9A-Za-z\-_]{16,}/g,
  /(Bearer\s+)[A-Za-z0-9\-._~+/]+=*/gi,
];

/**
 * Redacts API keys, encrypted vault blobs, and bearer tokens from logs and SSE events.
 */
export function redactSecrets(input: string): string {
  let out = input;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, (match, group1) => {
      if (typeof group1 === "string" && group1.toLowerCase().startsWith("bearer")) {
        return `${group1}[REDACTED]`;
      }
      return "[REDACTED_SECRET]";
    });
  }
  return out;
}
