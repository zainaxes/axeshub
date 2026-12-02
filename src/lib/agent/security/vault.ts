import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AgentIdentity, ProviderId } from "@/lib/agent/types";

const ENCRYPTED_PREFIX = "axv1:";

function resolveVaultKey(): Buffer {
  const rawSecret =
    process.env.AXES_VAULT_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXTAUTH_SECRET ||
    (process.env.NODE_ENV === "production"
      ? ""
      : "axes-agent-local-dev-vault-key-change-in-production");

  if (!rawSecret) {
    throw new Error("Missing AXES_VAULT_SECRET environment variable in production.");
  }

  return crypto.createHash("sha256").update(`axes_vault_v1::${rawSecret}`).digest();
}

export function maskSecretHint(key?: string | null): string {
  if (!key) return "••••••••";
  const trimmed = key.trim();
  if (trimmed.length < 8) return "••••••••";
  return `${trimmed.slice(0, 4)}••••••••${trimmed.slice(-4)}`;
}

export function encryptVaultSecret(plaintext: string): string {
  const trimmed = plaintext.trim();
  if (!trimmed) {
    throw new Error("Cannot encrypt an empty API key.");
  }
  const key = resolveVaultKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(trimmed, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${ENCRYPTED_PREFIX}${iv.toString("base64")}:${authTag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptVaultSecret(stored: string): string {
  if (!stored) return "";
  if (!stored.startsWith(ENCRYPTED_PREFIX)) {
    throw new Error("Refusing to decrypt unencrypted or legacy secret blob.");
  }
  const parts = stored.slice(ENCRYPTED_PREFIX.length).split(":");
  if (parts.length !== 3) {
    throw new Error("Malformed encrypted credential payload.");
  }
  const [ivB64, tagB64, dataB64] = parts;
  const key = resolveVaultKey();
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivB64, "base64")
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

function decryptLegacyColumns(
  encryptedKey?: string | null,
  iv?: string | null,
  authTag?: string | null
): string | null {
  if (!encryptedKey || !iv || !authTag) return null;
  const key = resolveVaultKey();
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(authTag, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedKey, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export interface VaultCredentialSummary {
  providerId: ProviderId;
  hasKeyConfigured: boolean;
  keyHint: string;
  customBaseUrl?: string;
  updatedAt: string;
}

export interface ResolvedProviderCredential {
  providerId: ProviderId;
  apiKey: string;
  customBaseUrl?: string;
  source: "vault" | "platform_env";
}

function isSchemaDriftError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const msg = (err.message || "").toLowerCase();
  return (
    err.code === "42P01" ||
    err.code === "42703" ||
    msg.includes("does not exist") ||
    msg.includes("schema cache")
  );
}

/**
 * Normalizes provider aliases (`gemini` <-> `google`).
 */
export function normalizeProviderId(raw: string): ProviderId {
  const val = raw.trim().toLowerCase();
  if (val === "gemini") return "google";
  if (
    val === "google" ||
    val === "openai" ||
    val === "anthropic" ||
    val === "groq" ||
    val === "openrouter" ||
    val === "custom"
  ) {
    return val;
  }
  return "google";
}

function getPlatformFallbackKey(providerId: ProviderId): string {
  switch (normalizeProviderId(providerId)) {
    case "google":
      return (
        process.env.GEMINI_API_KEY ||
        process.env.AXES_PLATFORM_GEMINI_API_KEY ||
        ""
      ).trim();
    case "openai":
      return (process.env.OPENAI_API_KEY || "").trim();
    case "anthropic":
      return (process.env.ANTHROPIC_API_KEY || "").trim();
    case "groq":
      return (process.env.GROQ_API_KEY || "").trim();
    case "openrouter":
      return (process.env.OPENROUTER_API_KEY || "").trim();
    default:
      return "";
  }
}

/**
 * Server-only AES-256-GCM BYOK Credential Vault.
 * Plaintext keys are NEVER returned in API responses to browsers or clients.
 */
export class AgentCredentialVault {
  constructor(private client: SupabaseClient) {}

  async saveCredential(params: {
    storeId: string | null;
    userId: string;
    providerId: ProviderId;
    apiKey: string;
    customBaseUrl?: string;
    ownerScope?: "store" | "founder";
  }): Promise<VaultCredentialSummary> {
    const provider = normalizeProviderId(params.providerId);
    const encrypted = encryptVaultSecret(params.apiKey);
    const keyHint = maskSecretHint(params.apiKey);
    const now = new Date().toISOString();
    const scope = params.ownerScope || (params.storeId ? "store" : "founder");

    // Extract raw iv/tag/ciphertext for dual-column compatibility with migration 033
    const [, ivB64, tagB64, cipherB64] = encrypted.split(":");

    const payload = {
      store_id: params.storeId,
      user_id: params.userId,
      owner_scope: scope,
      provider_id: provider,
      encrypted_api_key: encrypted,
      encrypted_key: cipherB64,
      iv: ivB64,
      auth_tag: tagB64,
      key_hint: keyHint,
      custom_base_url: params.customBaseUrl?.trim() || "",
      is_revoked: false,
      revoked_at: null,
      last_verified_at: now,
      updated_at: now,
    };

    if (params.storeId) {
      const { error } = await this.client
        .from("agent_provider_credentials")
        .upsert(payload, { onConflict: "store_id,provider_id" });
      if (error && !isSchemaDriftError(error)) {
        throw new Error(`Vault write failed: ${error.message}`);
      }
    } else {
      const { data: existing } = await this.client
        .from("agent_provider_credentials")
        .select("id")
        .is("store_id", null)
        .eq("user_id", params.userId)
        .eq("provider_id", provider)
        .maybeSingle();

      if (existing?.id) {
        const { error } = await this.client
          .from("agent_provider_credentials")
          .update(payload)
          .eq("id", existing.id);
        if (error && !isSchemaDriftError(error)) {
          throw new Error(`Vault update failed: ${error.message}`);
        }
      } else {
        const { error } = await this.client.from("agent_provider_credentials").insert(payload);
        if (error && !isSchemaDriftError(error)) {
          throw new Error(`Vault insert failed: ${error.message}`);
        }
      }
    }

    return {
      providerId: provider,
      hasKeyConfigured: true,
      keyHint,
      customBaseUrl: params.customBaseUrl?.trim() || undefined,
      updatedAt: now,
    };
  }

  async revokeCredential(params: {
    storeId: string | null;
    userId: string;
    providerId: ProviderId;
  }): Promise<void> {
    const provider = normalizeProviderId(params.providerId);
    const now = new Date().toISOString();
    let query = this.client
      .from("agent_provider_credentials")
      .update({
        encrypted_api_key: "",
        encrypted_key: "",
        is_revoked: true,
        revoked_at: now,
        updated_at: now,
      })
      .eq("provider_id", provider);

    query = params.storeId
      ? query.eq("store_id", params.storeId)
      : query.is("store_id", null).eq("user_id", params.userId);

    const { error } = await query;
    if (error && !isSchemaDriftError(error)) {
      throw new Error(`Vault revoke failed: ${error.message}`);
    }
  }

  async listSummaries(params: {
    storeId: string | null;
    userId: string | null;
  }): Promise<VaultCredentialSummary[]> {
    let query = this.client
      .from("agent_provider_credentials")
      .select(
        "provider_id, key_hint, custom_base_url, is_revoked, revoked_at, encrypted_api_key, encrypted_key, updated_at"
      );

    if (params.storeId) {
      query = query.eq("store_id", params.storeId);
    } else if (params.userId) {
      query = query.is("store_id", null).eq("user_id", params.userId);
    } else {
      return [];
    }

    const { data, error } = await query;
    if (error) {
      if (isSchemaDriftError(error)) return [];
      throw new Error(`Vault read failed: ${error.message}`);
    }

    return (data || [])
      .filter(
        (row: Record<string, unknown>) =>
          !row.is_revoked &&
          !row.revoked_at &&
          Boolean(row.encrypted_api_key || row.encrypted_key)
      )
      .map((row: Record<string, unknown>) => ({
        providerId: normalizeProviderId(String(row.provider_id || "google")),
        hasKeyConfigured: true,
        keyHint: String(row.key_hint || "••••••••"),
        customBaseUrl: row.custom_base_url ? String(row.custom_base_url) : undefined,
        updatedAt: String(row.updated_at || new Date().toISOString()),
      }));
  }

  async resolveSecretForWorker(params: {
    identity: AgentIdentity;
    providerId: ProviderId;
  }): Promise<ResolvedProviderCredential | null> {
    const provider = normalizeProviderId(params.providerId);
    const candidates: Array<{ storeId: string | null; userId: string | null }> = [];

    if (params.identity.storeId) {
      candidates.push({ storeId: params.identity.storeId, userId: params.identity.userId });
    }
    if (params.identity.roleMode === "FOUNDER_OWNER" && params.identity.userId) {
      candidates.push({ storeId: null, userId: params.identity.userId });
    }

    for (const candidate of candidates) {
      let query = this.client
        .from("agent_provider_credentials")
        .select(
          "encrypted_api_key, encrypted_key, iv, auth_tag, custom_base_url, is_revoked, revoked_at"
        )
        .in("provider_id", provider === "google" ? ["google", "gemini"] : [provider]);

      query = candidate.storeId
        ? query.eq("store_id", candidate.storeId)
        : query.is("store_id", null).eq("user_id", candidate.userId!);

      const { data, error } = await query.maybeSingle();
      if (error && !isSchemaDriftError(error)) {
        throw new Error(`Vault resolve failed: ${error.message}`);
      }

      if (data && !data.is_revoked && !data.revoked_at) {
        if (typeof data.encrypted_api_key === "string" && data.encrypted_api_key.startsWith(ENCRYPTED_PREFIX)) {
          return {
            providerId: provider,
            apiKey: decryptVaultSecret(data.encrypted_api_key),
            customBaseUrl: data.custom_base_url || undefined,
            source: "vault",
          };
        }
        const legacy = decryptLegacyColumns(data.encrypted_key, data.iv, data.auth_tag);
        if (legacy) {
          return {
            providerId: provider,
            apiKey: legacy,
            customBaseUrl: data.custom_base_url || undefined,
            source: "vault",
          };
        }
      }
    }

    // Platform fallback strictly for Founder Owner OR when platform key sharing is explicitly enabled
    const platformAllowed =
      params.identity.roleMode === "FOUNDER_OWNER" ||
      process.env.AXES_AGENT_ENABLE_PLATFORM_KEY === "true";

    if (platformAllowed) {
      const fallback = getPlatformFallbackKey(provider);
      if (fallback) {
        return {
          providerId: provider,
          apiKey: fallback,
          source: "platform_env",
        };
      }
    }

    return null;
  }
}
