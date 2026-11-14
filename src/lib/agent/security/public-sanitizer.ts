/**
 * Strict sanitizer for `stores.theme_config` before ANY public storefront exposure
 * (e.g. GET /api/public/[store]).
 * Ensures BYOK provider keys, agent fallback stores, MCP auth headers, and
 * sensitive tokens NEVER leak to unauthenticated storefront visitors.
 */

const BLOCKED_ROOT_KEYS = new Set([
  "axes_agent_config",
  "axes_agent_vault",
  "axes_agent_conversations_fallback",
  "axes_agent_customizations_fallback",
  "axes_agent_automations_fallback",
  "axes_agent_notifications_fallback",
  "zed_config",
  "zed_conversations",
  "agent_credentials",
  "private_config",
  "webhooks",
  "api_keys",
]);

const SENSITIVE_KEY_PATTERN =
  /(apikey|api_key|providerkeys|secret|password|authheader|bearer|privatekey|service_role|encrypted_)/i;

const TOKEN_VALUE_PATTERN =
  /^(axv1:|AIza[0-9A-Za-z\-_]{16,}|sk-(?:ant-|proj-|live-|test-)?[0-9A-Za-z\-_]{16,})/;

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 8 || value === null || value === undefined) return value;

  if (typeof value === "string") {
    if (TOKEN_VALUE_PATTERN.test(value.trim())) {
      return undefined;
    }
    return value;
  }

  if (Array.isArray(value)) {
    return value
      .map((item) => sanitizeValue(item, depth + 1))
      .filter((item) => item !== undefined);
  }

  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (BLOCKED_ROOT_KEYS.has(k) || SENSITIVE_KEY_PATTERN.test(k)) {
        continue;
      }
      const cleaned = sanitizeValue(v, depth + 1);
      if (cleaned !== undefined) {
        out[k] = cleaned;
      }
    }
    return out;
  }

  return value;
}

export function sanitizePublicThemeConfig(
  rawThemeConfig: Record<string, unknown> | null | undefined
): Record<string, unknown> | null {
  if (!rawThemeConfig || typeof rawThemeConfig !== "object" || Array.isArray(rawThemeConfig)) {
    return null;
  }

  const sanitized = sanitizeValue(rawThemeConfig, 0);
  if (!sanitized || typeof sanitized !== "object" || Array.isArray(sanitized)) {
    return null;
  }
  return sanitized as Record<string, unknown>;
}
