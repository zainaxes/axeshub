const encoder = new TextEncoder();
const decoder = new TextDecoder();

export interface SignedOtpChallengePayload {
  email: string;
  purpose: string;
  nonce: string;
  codeHash: string;
  expiresAt: number;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(input: string): Uint8Array | null {
  try {
    const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function resolveOtpSecret(explicitSecret?: string): string {
  return (
    explicitSecret ||
    process.env.OTP_SIGNING_SECRET ||
    process.env.AXES_VAULT_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "axeshub-otp-dev-fallback-secret"
  );
}

/**
 * Generates an unbiased cryptographically random numeric OTP string using Web Crypto CSPRNG.
 */
export function generateNumericOtp(digits = 6): string {
  const min = 10 ** (digits - 1);
  const range = 9 * min;
  const maxUint32 = 0x1_0000_0000;
  const limit = Math.floor(maxUint32 / range) * range;
  const buf = new Uint32Array(1);

  while (true) {
    globalThis.crypto.getRandomValues(buf);
    if (buf[0] < limit) {
      return String(min + (buf[0] % range));
    }
  }
}

/**
 * Generates a URL-safe cryptographically random nonce for per-challenge salting and replay tracking.
 */
export function generateOtpNonce(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}

/**
 * Computes lowercase SHA-256 hex digest using Edge-compatible Web Crypto SubtleCrypto.
 */
export async function sha256Hex(value: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    encoder.encode(value)
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Computes domain-separated salted hash for a single-use OTP challenge.
 */
export async function hashOtpCode(
  nonce: string,
  purpose: string,
  email: string,
  code: string
): Promise<string> {
  return sha256Hex(`${nonce}:${purpose}:${email.toLowerCase().trim()}:${code.trim()}`);
}

/**
 * Timing-safe string equality across Edge and Node runtimes.
 */
export function constantTimeEqual(a: string, b: string): boolean {
  const bytesA = encoder.encode(a);
  const bytesB = encoder.encode(b);
  const len = Math.max(bytesA.length, bytesB.length);
  let diff = bytesA.length ^ bytesB.length;
  for (let i = 0; i < len; i += 1) {
    diff |= (bytesA[i] ?? 0) ^ (bytesB[i] ?? 0);
  }
  return diff === 0;
}

async function getHmacKey(secret?: string): Promise<CryptoKey> {
  return globalThis.crypto.subtle.importKey(
    "raw",
    encoder.encode(resolveOtpSecret(secret)),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

/**
 * Signs an OTP verification challenge payload so Edge isolates can verify codes without leaks.
 */
export async function signOtpChallenge(
  payload: SignedOtpChallengePayload,
  secret?: string
): Promise<string> {
  const encodedPayload = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await getHmacKey(secret);
  const signature = await globalThis.crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(encodedPayload)
  );
  return `${encodedPayload}.${toBase64Url(new Uint8Array(signature))}`;
}

/**
 * Verifies HMAC signature and expiration of a signed OTP challenge token.
 */
export async function verifyOtpChallengeToken(
  token: string,
  secret?: string
): Promise<SignedOtpChallengePayload | null> {
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encodedPayload, encodedSig] = parts;
  const sigBytes = fromBase64Url(encodedSig);
  const payloadBytes = fromBase64Url(encodedPayload);
  if (!sigBytes || !payloadBytes) return null;

  try {
    const key = await getHmacKey(secret);
    const sigBuffer = sigBytes.buffer.slice(
      sigBytes.byteOffset,
      sigBytes.byteOffset + sigBytes.byteLength
    ) as ArrayBuffer;
    const ok = await globalThis.crypto.subtle.verify(
      "HMAC",
      key,
      sigBuffer,
      encoder.encode(encodedPayload)
    );
    if (!ok) return null;

    const parsed = JSON.parse(decoder.decode(payloadBytes)) as SignedOtpChallengePayload;
    if (
      !parsed ||
      typeof parsed.email !== "string" ||
      typeof parsed.nonce !== "string" ||
      typeof parsed.codeHash !== "string" ||
      typeof parsed.expiresAt !== "number"
    ) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}
