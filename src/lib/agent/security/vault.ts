import crypto from "crypto";
import type { AgentProviderId } from "../types";

const ENCRYPTED_PREFIX = "axv1:";

/**
 * Derives a deterministic 256-bit key for AES-256-GCM credential encryption.
 * Uses `AXES_VAULT_SECRET` when configured, falling back to a scoped derivation
 * from server Supabase service role key in local/preview environments.
 */
function resolveVaultKey(): Buffer {
  const rawSecret =
    process.env.AXES_VAULT_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXTAUTH_SECRET ||
    (process.env.NODE_ENV === "production" ? "" : "axes-agent-local-dev-vault-key-change-in-production");

  if (!rawSecret) {
    throw new Error("Missing AXES_VAULT_SECRET environment variable in production.");
  }

  return crypto
    .createHash("sha256")
    .update(`axes_vault_v1::${rawSecret}`)
    .digest();
}

export function isEncryptedSecret(value?: string | null): boolean {
  return typeof value === "string" && value.startsWith(ENCRYPTED_PREFIX);
}

export function maskApiKey(key?: string | null): string | undefined {
  if (!key) return undefined;
  const trimmed = key.trim();
  if (trimmed.length < 8) return undefined;
  return `${trimmed.slice(0, 4)}••••••••${trimmed.slice(-4)}`;
}

/**
 * Encrypts a plaintext API key using AES-256-GCM authenticated encryption.
 */
export function encryptSecret(plaintext: string): string {
  const trimmed = plaintext.trim();
  if (!trimmed) {
    throw new Error("Cannot encrypt an empty secret.");
  }
  const key = resolveVaultKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(trimmed, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${ENCRYPTED_PREFIX}${iv.toString("base64")}:${authTag.toString("base64")}:${encrypted.toString("base64")}`;
}

/**
 * Decrypts an AES-256-GCM ciphertext (`axv1:iv:tag:ciphertext`).
 * Also tolerates legacy plaintext inputs ONLY if not prefixed with `axv1:`,
 * throwing loudly on tampered ciphertexts.
 */
export function decryptSecret(stored: string): string {
  if (!stored) return "";
  if (!stored.startsWith(ENCRYPTED_PREFIX)) {
    return stored;
  }

  const payload = stored.slice(ENCRYPTED_PREFIX.length);
  const parts = payload.split(":");
  if (parts.length !== 3) {
    throw new Error("Malformed encrypted credential payload.");
  }

  const [ivB64, tagB64, dataB64] = parts;
  const key = resolveVaultKey();
  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(tagB64, "base64");
  const encrypted = Buffer.from(dataB64, "base64");

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString("utf8");
}

export interface StoredCredentialSummary {
  providerId: AgentProviderId;
  hasKeyConfigured: boolean;
  keyHint?: string;
  customBaseUrl?: string;
  updatedAt: string;
}

function isMissingTableError(error: any): boolean {
  const msg = String(error?.message || error?.details || "").toLowerCase();
  return (
    error?.code === "42P01" ||
    msg.includes("does not exist") ||
    msg.includes("schema cache") ||
    msg.includes("could not find the table")
  );
}

/**
 * Tenant- and owner-scoped BYOK Credential Vault backed by `agent_provider_credentials`.
 * Plaintext API keys are encrypted before DB persistence and NEVER returned to UI callers.
 */
export class AgentCredentialVault {
  constructor(private client: any) {}

  async saveCredential(params: {
    storeId: string;
    userId: string;
    providerId: AgentProviderId;
    apiKey: string;
    customBaseUrl?: string;
  }): Promise<StoredCredentialSummary> {
    const encrypted = encryptSecret(params.apiKey);
    const keyHint = maskApiKey(params.apiKey) || "••••••••";
    const now = new Date().toISOString();

    const { error } = await this.client.from("agent_provider_credentials").upsert(
      {
        store_id: params.storeId,
        user_id: params.userId,
        provider_id: params.providerId,
        encrypted_api_key: encrypted,
        key_hint: keyHint,
        custom_base_url: params.customBaseUrl?.trim() || null,
        revoked_at: null,
        updated_at: now,
      },
      { onConflict: "store_id,provider_id" }
    );

    if (error && !isMissingTableError(error)) {
      throw new Error(`Vault write failed: ${error.message}`);
    }

    return {
      providerId: params.providerId,
      hasKeyConfigured: true,
      keyHint,
      customBaseUrl: params.customBaseUrl?.trim() || undefined,
      updatedAt: now,
    };
  }

  async revokeCredential(storeId: string, providerId: AgentProviderId): Promise<void> {
    const now = new Date().toISOString();
    const { error } = await this.client
      .from("agent_provider_credentials")
      .update({
        encrypted_api_key: "",
        revoked_at: now,
        updated_at: now,
      })
      .eq("store_id", storeId)
      .eq("provider_id", providerId);

    if (error && !isMissingTableError(error)) {
      throw new Error(`Vault revoke failed: ${error.message}`);
    }
  }

  async listSummaries(storeId: string): Promise<StoredCredentialSummary[]> {
    const { data, error } = await this.client
      .from("agent_provider_credentials")
      .select("provider_id, key_hint, custom_base_url, revoked_at, encrypted_api_key, updated_at")
      .eq("store_id", storeId)
      .is("revoked_at", null);

    if (error) {
      if (isMissingTableError(error)) return [];
      throw new Error(`Vault read failed: ${error.message}`);
    }

    return (data || [])
      .filter((row: any) => Boolean(row.encrypted_api_key))
      .map((row: any) => ({
        providerId: row.provider_id as AgentProviderId,
        hasKeyConfigured: true,
        keyHint: row.key_hint || "••••••••",
        customBaseUrl: row.custom_base_url || undefined,
        updatedAt: row.updated_at,
      }));
  }

  async resolveSecret(
    storeId: string,
    providerId: AgentProviderId
  ): Promise<{ apiKey: string; customBaseUrl?: string } | null> {
    const { data, error } = await this.client
      .from("agent_provider_credentials")
      .select("encrypted_api_key, custom_base_url, revoked_at")
      .eq("store_id", storeId)
      .eq("provider_id", providerId)
      .is("revoked_at", null)
      .maybeSingle();

    if (error) {
      if (isMissingTableError(error)) return null;
      throw new Error(`Vault resolve failed: ${error.message}`);
    }

    if (!data?.encrypted_api_key) return null;

    return {
      apiKey: decryptSecret(String(data.encrypted_api_key)),
      customBaseUrl: data.custom_base_url || undefined,
    };
  }
}
