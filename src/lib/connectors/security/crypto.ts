import crypto from "crypto";
import zlib from "zlib";

const BACKUP_CIPHER = "aes-256-gcm";
const NONCE_LENGTH = 12;

/**
 * Derives a dedicated 256-bit Key Encryption Key (KEK) from the Worker secret.
 * Kept strictly on the server/worker and isolated per store UUID.
 */
function deriveStoreKek(storeId: string): Buffer {
  const masterSecret =
    process.env.AXES_BACKUP_KEK ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    (process.env.NODE_ENV === "production" ? "" : "axes-hub-local-dev-backup-kek");
  if (!masterSecret) {
    throw new Error("Missing AXES_BACKUP_KEK environment variable in production.");
  }
  return crypto
    .createHmac("sha256", masterSecret)
    .update(`axes_backup_kek_v1::${storeId}`)
    .digest();
}

/**
 * Generates an independent cryptographically random 256-bit Data Encryption Key (DEK) for a store.
 * Returns the raw DEK (in memory only) and the KEK-wrapped DEK for database storage.
 */
export function generateStoreDek(storeId: string): { rawDek: Buffer; wrappedDek: string } {
  const rawDek = crypto.randomBytes(32);
  const kek = deriveStoreKek(storeId);
  const iv = crypto.randomBytes(NONCE_LENGTH);

  const cipher = crypto.createCipheriv(BACKUP_CIPHER, kek, iv);
  const ciphertext = Buffer.concat([cipher.update(rawDek), cipher.final()]);
  const tag = cipher.getAuthTag();

  const wrappedDek = `dek1:${iv.toString("base64")}:${tag.toString("base64")}:${ciphertext.toString("base64")}`;
  return { rawDek, wrappedDek };
}

/**
 * Unwraps a store's Data Encryption Key using the server-side KEK.
 */
export function unwrapStoreDek(storeId: string, wrappedDek: string): Buffer {
  const parts = wrappedDek.split(":");
  if (parts.length !== 4 || parts[0] !== "dek1") {
    throw new Error("Invalid wrapped DEK format.");
  }

  const iv = Buffer.from(parts[1], "base64");
  const tag = Buffer.from(parts[2], "base64");
  const ciphertext = Buffer.from(parts[3], "base64");

  const kek = deriveStoreKek(storeId);
  const decipher = crypto.createDecipheriv(BACKUP_CIPHER, kek, iv);
  decipher.setAuthTag(tag);

  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

/**
 * Compresses data with GZIP and encrypts using AES-256-GCM authenticated encryption.
 * The payload includes storeId as Associated Authenticated Data (AAD) to prevent cross-tenant substitution.
 */
export async function compressAndEncrypt(
  data: Buffer | string | object,
  key: Buffer,
  storeId: string
): Promise<{ ciphertext: Buffer; nonceBase64: string; checksumSha256: string }> {
  let inputBuffer: Buffer;
  if (Buffer.isBuffer(data)) {
    inputBuffer = data;
  } else if (typeof data === "string") {
    inputBuffer = Buffer.from(data, "utf8");
  } else {
    inputBuffer = Buffer.from(JSON.stringify(data), "utf8");
  }
  
  // 1. Calculate plain checksum
  const checksumSha256 = crypto.createHash("sha256").update(inputBuffer).digest("hex");

  // 2. Compress (deflate)
  const compressed = zlib.gzipSync(inputBuffer, { level: 9 });

  // 3. Encrypt with AES-256-GCM
  const nonce = crypto.randomBytes(NONCE_LENGTH);
  const cipher = crypto.createCipheriv(BACKUP_CIPHER, key, nonce);
  cipher.setAAD(Buffer.from(`store:${storeId}`, "utf8"));

  const encrypted = Buffer.concat([cipher.update(compressed), cipher.final()]);
  const authTag = cipher.getAuthTag();

  // Envelope: AuthTag (16 bytes) + Encrypted Payload
  const combined = Buffer.concat([authTag, encrypted]);

  return {
    ciphertext: combined,
    nonceBase64: nonce.toString("base64"),
    checksumSha256,
  };
}

/**
 * Decrypts and decompresses a backup payload, verifying AAD and AuthTag.
 */
export async function decryptAndDecompress(
  combinedCiphertext: Buffer,
  nonceBase64: string,
  key: Buffer,
  storeId: string
): Promise<{ data: Buffer; checksumSha256: string }> {
  if (combinedCiphertext.length < 16) {
    throw new Error("Invalid backup ciphertext: payload too small for GCM authentication tag.");
  }

  const authTag = combinedCiphertext.subarray(0, 16);
  const encryptedPayload = combinedCiphertext.subarray(16);
  const nonce = Buffer.from(nonceBase64, "base64");

  const decipher = crypto.createDecipheriv(BACKUP_CIPHER, key, nonce);
  decipher.setAAD(Buffer.from(`store:${storeId}`, "utf8"));
  decipher.setAuthTag(authTag);

  const compressed = Buffer.concat([decipher.update(encryptedPayload), decipher.final()]);
  const decompressed = zlib.gunzipSync(compressed);

  const checksumSha256 = crypto.createHash("sha256").update(decompressed).digest("hex");

  return {
    data: decompressed,
    checksumSha256,
  };
}
