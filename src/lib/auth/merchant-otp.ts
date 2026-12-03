import {
  sendOtpEmail,
  type EmailProviderId,
} from "@/lib/email/otp-mailer";
import {
  constantTimeEqual,
  generateNumericOtp,
  generateOtpNonce,
  hashOtpCode,
  signOtpChallenge,
  verifyOtpChallengeToken,
} from "@/lib/auth/otp-crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export type OtpPurpose =
  | "signup"
  | "signin"
  | "password_reset"
  | "account_deletion";

interface StoredMerchantOtp {
  purpose: OtpPurpose;
  nonce: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
  maxAttempts: number;
}

export interface RequestOtpOptions {
  brandName?: string;
}

export interface RequestOtpResult {
  success: boolean;
  message: string;
  provider?: EmailProviderId;
  fallbackTriggered?: boolean;
  challengeToken?: string;
  error?: string;
}

export interface VerifyOtpOptions {
  challengeToken?: string | null;
  purpose?: OtpPurpose;
}

export interface VerifyOtpResult {
  success: boolean;
  error?: string;
  consumedChallenge?: boolean;
}

const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_VERIFY_ATTEMPTS = 5;

const merchantOtpStore = new Map<string, StoredMerchantOtp>();
const merchantRateLimitStore = new Map<
  string,
  { count: number; resetAt: number }
>();
const nonceAttemptsStore = new Map<string, number>();
const consumedNonces = new Set<string>();

function getPurposeLabel(purpose: OtpPurpose): string {
  switch (purpose) {
    case "signin":
      return "sign in to your merchant dashboard";
    case "password_reset":
      return "reset your account password";
    case "account_deletion":
      return "confirm account deletion";
    case "signup":
    default:
      return "verify your email and continue your store setup";
  }
}

function hasEmailProviderConfigured(): boolean {
  const smtpOrApi = process.env.BREVO_SMTP_KEY || process.env.SMTP_PASS || "";
  return Boolean(
    process.env.BREVO_API_KEY ||
      smtpOrApi.startsWith("xkeysib-") ||
      (process.env.MAILJET_API_KEY && process.env.MAILJET_SECRET_KEY) ||
      (process.env.MJ_APIKEY_PUBLIC && process.env.MJ_APIKEY_PRIVATE) ||
      process.env.RESEND_API_KEY
  );
}

function canUseSupabasePersistence(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY &&
      process.env.NODE_ENV !== "test"
  );
}

async function persistChallengeToSupabase(params: {
  email: string;
  purpose: OtpPurpose;
  nonce: string;
  codeHash: string;
  expiresAt: number;
  provider?: string;
}): Promise<void> {
  if (!canUseSupabasePersistence()) return;
  try {
    const supabase = createAdminClient();
    await supabase.from("auth_otp_challenges").insert({
      email: params.email,
      purpose: params.purpose,
      nonce: params.nonce,
      code_hash: params.codeHash,
      attempts: 0,
      max_attempts: MAX_VERIFY_ATTEMPTS,
      provider: params.provider || "brevo-api",
      expires_at: new Date(params.expiresAt).toISOString(),
    });
  } catch {
    // Graceful fallback when DB migration has not been applied yet
  }
}

async function verifyAgainstSupabase(
  cleanEmail: string,
  code: string
): Promise<{ handled: boolean; result?: VerifyOtpResult }> {
  if (!canUseSupabasePersistence()) {
    return { handled: false };
  }

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("auth_otp_challenges")
      .select("id, purpose, nonce, code_hash, attempts, max_attempts, expires_at, consumed_at")
      .eq("email", cleanEmail)
      .is("consumed_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !data) {
      return { handled: false };
    }

    if (data.attempts >= data.max_attempts) {
      await supabase
        .from("auth_otp_challenges")
        .update({ consumed_at: new Date().toISOString() })
        .eq("id", data.id);
      return {
        handled: true,
        result: {
          success: false,
          consumedChallenge: true,
          error: "Too many failed attempts. Please request a new verification code.",
        },
      };
    }

    const providedHash = await hashOtpCode(
      data.nonce,
      data.purpose,
      cleanEmail,
      code
    );

    if (!constantTimeEqual(data.code_hash, providedHash)) {
      const nextAttempts = data.attempts + 1;
      await supabase
        .from("auth_otp_challenges")
        .update({
          attempts: nextAttempts,
          ...(nextAttempts >= data.max_attempts
            ? { consumed_at: new Date().toISOString() }
            : {}),
        })
        .eq("id", data.id);

      return {
        handled: true,
        result: {
          success: false,
          consumedChallenge: nextAttempts >= data.max_attempts,
          error:
            "Incorrect verification code. Please check your email and try again.",
        },
      };
    }

    await supabase
      .from("auth_otp_challenges")
      .update({ consumed_at: new Date().toISOString() })
      .eq("id", data.id);

    consumedNonces.add(data.nonce);
    return {
      handled: true,
      result: { success: true, consumedChallenge: true },
    };
  } catch {
    return { handled: false };
  }
}

/**
 * Generates and dispatches a single-use 6-digit email OTP via Brevo REST primary
 * with automatic Mailjet/Resend fallback and stateless HMAC challenge signing.
 */
export async function requestMerchantEmailOtp(
  email: string,
  purpose: OtpPurpose = "signup",
  ip = "127.0.0.1",
  options: RequestOtpOptions = {}
): Promise<RequestOtpResult> {
  const cleanEmail = email.toLowerCase().trim();
  const rateKey = `${ip}:${cleanEmail}`;
  const now = Date.now();

  const rateLimit = merchantRateLimitStore.get(rateKey);
  if (rateLimit && rateLimit.resetAt > now) {
    if (rateLimit.count >= 5) {
      return {
        success: false,
        message:
          "Too many verification requests. Please wait 10 minutes before trying again.",
        error: "rate_limited",
      };
    }
    rateLimit.count += 1;
  } else {
    merchantRateLimitStore.set(rateKey, {
      count: 1,
      resetAt: now + OTP_TTL_MS,
    });
  }

  const code = generateNumericOtp(6);
  const nonce = generateOtpNonce();
  const expiresAt = now + OTP_TTL_MS;
  const codeHash = await hashOtpCode(nonce, purpose, cleanEmail, code);

  merchantOtpStore.set(cleanEmail, {
    purpose,
    nonce,
    codeHash,
    expiresAt,
    attempts: 0,
    maxAttempts: MAX_VERIFY_ATTEMPTS,
  });

  const mailResult = await sendOtpEmail({
    toEmail: cleanEmail,
    otpCode: code,
    brandName: options.brandName || "Axes Hub",
    purposeLabel: getPurposeLabel(purpose),
    expiresMinutes: 10,
  });

  if (
    !mailResult.delivered &&
    (hasEmailProviderConfigured() || process.env.NODE_ENV !== "test")
  ) {
    merchantOtpStore.delete(cleanEmail);
    return {
      success: false,
      provider: mailResult.provider,
      fallbackTriggered: mailResult.fallbackTriggered,
      message: "Unable to dispatch verification code right now. Please try again shortly.",
      error: mailResult.error || "email_delivery_failed",
    };
  }

  await persistChallengeToSupabase({
    email: cleanEmail,
    purpose,
    nonce,
    codeHash,
    expiresAt,
    provider: mailResult.provider,
  });

  const challengeToken = await signOtpChallenge({
    email: cleanEmail,
    purpose,
    nonce,
    codeHash,
    expiresAt,
  });

  return {
    success: true,
    provider: mailResult.provider,
    fallbackTriggered: Boolean(mailResult.fallbackTriggered),
    challengeToken,
    message: "A 6-digit verification code has been dispatched to your email.",
  };
}

/**
 * Verifies a 6-digit email OTP against Supabase persistence, isolate memory store,
 * or an HMAC-signed HttpOnly challenge token across Edge isolates.
 */
export async function verifyMerchantEmailOtp(
  email: string,
  code: string,
  options: VerifyOtpOptions = {}
): Promise<VerifyOtpResult> {
  const cleanEmail = email.toLowerCase().trim();
  const cleanCode = code.trim();
  const now = Date.now();

  if (!cleanEmail || !/^\d{6}$/.test(cleanCode)) {
    return {
      success: false,
      error: "A valid email and 6-digit verification code are required.",
    };
  }

  // 1. Durable cross-isolate Supabase check (if table exists and row present)
  const dbCheck = await verifyAgainstSupabase(cleanEmail, cleanCode);
  if (dbCheck.handled && dbCheck.result) {
    if (dbCheck.result.success) {
      merchantOtpStore.delete(cleanEmail);
    }
    return dbCheck.result;
  }

  // 2. Isolate-local memory store
  const record = merchantOtpStore.get(cleanEmail);
  if (record) {
    if (record.expiresAt < now) {
      merchantOtpStore.delete(cleanEmail);
      return {
        success: false,
        consumedChallenge: true,
        error:
          "Verification code has expired or is invalid. Please request a new code.",
      };
    }

    if (record.attempts >= record.maxAttempts) {
      merchantOtpStore.delete(cleanEmail);
      return {
        success: false,
        consumedChallenge: true,
        error:
          "Too many failed attempts. Please request a new verification code.",
      };
    }

    record.attempts += 1;
    const providedHash = await hashOtpCode(
      record.nonce,
      record.purpose,
      cleanEmail,
      cleanCode
    );

    if (!constantTimeEqual(record.codeHash, providedHash)) {
      const locked = record.attempts >= record.maxAttempts;
      if (locked) merchantOtpStore.delete(cleanEmail);
      return {
        success: false,
        consumedChallenge: locked,
        error:
          "Incorrect verification code. Please check your email and try again.",
      };
    }

    merchantOtpStore.delete(cleanEmail);
    consumedNonces.add(record.nonce);
    return { success: true, consumedChallenge: true };
  }

  // 3. Stateless HMAC-signed challenge token fallback (cross-isolate Edge Workers)
  if (options.challengeToken) {
    const payload = await verifyOtpChallengeToken(options.challengeToken);
    if (
      payload &&
      payload.email === cleanEmail &&
      payload.expiresAt >= now &&
      !consumedNonces.has(payload.nonce)
    ) {
      if (options.purpose && payload.purpose !== options.purpose) {
        return {
          success: false,
          error: "Verification code purpose mismatch.",
        };
      }

      const attempts = (nonceAttemptsStore.get(payload.nonce) || 0) + 1;
      if (attempts > MAX_VERIFY_ATTEMPTS) {
        consumedNonces.add(payload.nonce);
        return {
          success: false,
          consumedChallenge: true,
          error:
            "Too many failed attempts. Please request a new verification code.",
        };
      }
      nonceAttemptsStore.set(payload.nonce, attempts);

      const providedHash = await hashOtpCode(
        payload.nonce,
        payload.purpose,
        cleanEmail,
        cleanCode
      );

      if (!constantTimeEqual(payload.codeHash, providedHash)) {
        const locked = attempts >= MAX_VERIFY_ATTEMPTS;
        if (locked) consumedNonces.add(payload.nonce);
        return {
          success: false,
          consumedChallenge: locked,
          error:
            "Incorrect verification code. Please check your email and try again.",
        };
      }

      consumedNonces.add(payload.nonce);
      nonceAttemptsStore.delete(payload.nonce);
      return { success: true, consumedChallenge: true };
    }
  }

  return {
    success: false,
    error:
      "Verification code has expired or is invalid. Please request a new code.",
  };
}
