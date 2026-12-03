"use server";

import { cookies, headers } from "next/headers";
import {
  requestMerchantEmailOtp,
  verifyMerchantEmailOtp,
  type OtpPurpose,
} from "@/lib/auth/merchant-otp";
import {
  EMAIL_VERIFIED_COOKIE,
  getOtpCookieOptions,
  OTP_CHALLENGE_COOKIE,
  SendOtpPayloadSchema,
  VerifyOtpPayloadSchema,
} from "@/lib/auth/otp-http";
import { checkRateLimit } from "@/lib/rate-limit";

export interface SendOtpActionInput {
  email: string;
  purpose?: OtpPurpose;
  brandName?: string;
}

export interface SendOtpActionResult {
  success: boolean;
  message?: string;
  provider?: string;
  fallbackTriggered?: boolean;
  error?: string;
}

export interface VerifyOtpActionInput {
  email: string;
  code: string;
  purpose?: OtpPurpose;
}

export interface VerifyOtpActionResult {
  success: boolean;
  verifiedEmail?: string;
  error?: string;
}

async function resolveActionClientIp(): Promise<string> {
  const hdrs = await headers();
  return (
    hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    hdrs.get("cf-connecting-ip") ||
    hdrs.get("x-real-ip") ||
    "unknown"
  );
}

/**
 * Server Action that generates a single-use OTP and dispatches it via Brevo REST API
 * with automatic Mailjet fallback on 429 rate-limits. Never exposes secrets or OTPs to client.
 */
export async function sendOtpAction(
  input: SendOtpActionInput | FormData
): Promise<SendOtpActionResult> {
  const raw =
    input instanceof FormData
      ? {
          email: String(input.get("email") || ""),
          purpose: input.get("purpose")
            ? String(input.get("purpose"))
            : undefined,
          brandName: input.get("brandName")
            ? String(input.get("brandName"))
            : undefined,
        }
      : input;

  const parsed = SendOtpPayloadSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid email payload.",
    };
  }

  const email = parsed.data.email.toLowerCase();
  const ip = await resolveActionClientIp();
  const rate = checkRateLimit(`send-otp:${ip}:${email}`, 5, 10 * 60 * 1000);
  if (!rate.allowed) {
    return {
      success: false,
      error: "Too many verification requests. Please wait before retrying.",
    };
  }

  const result = await requestMerchantEmailOtp(
    email,
    parsed.data.purpose,
    ip,
    { brandName: parsed.data.brandName }
  );

  if (!result.success) {
    return {
      success: false,
      provider: result.provider,
      fallbackTriggered: result.fallbackTriggered,
      error: result.error || result.message,
    };
  }

  if (result.challengeToken) {
    const cookieStore = await cookies();
    cookieStore.set(
      OTP_CHALLENGE_COOKIE,
      result.challengeToken,
      getOtpCookieOptions()
    );
  }

  return {
    success: true,
    message: result.message,
    provider: result.provider,
    fallbackTriggered: result.fallbackTriggered,
  };
}

/**
 * Server Action verifying a 6-digit OTP against server persistence / signed challenge cookie.
 */
export async function verifyOtpAction(
  input: VerifyOtpActionInput | FormData
): Promise<VerifyOtpActionResult> {
  const raw =
    input instanceof FormData
      ? {
          email: String(input.get("email") || ""),
          code: String(input.get("code") || ""),
          purpose: input.get("purpose")
            ? String(input.get("purpose"))
            : undefined,
        }
      : input;

  const parsed = VerifyOtpPayloadSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid verification input.",
    };
  }

  const email = parsed.data.email.toLowerCase();
  const cookieStore = await cookies();
  const challengeToken = cookieStore.get(OTP_CHALLENGE_COOKIE)?.value;

  const result = await verifyMerchantEmailOtp(email, parsed.data.code, {
    challengeToken,
    purpose: parsed.data.purpose,
  });

  if (result.consumedChallenge || result.success) {
    cookieStore.delete(OTP_CHALLENGE_COOKIE);
  }

  if (!result.success) {
    return {
      success: false,
      error: result.error || "Verification failed.",
    };
  }

  cookieStore.set(
    EMAIL_VERIFIED_COOKIE,
    `${email}:${Date.now()}`,
    getOtpCookieOptions(3600)
  );

  return {
    success: true,
    verifiedEmail: email,
  };
}
