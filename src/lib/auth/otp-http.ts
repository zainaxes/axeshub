import { z } from "zod";
import type { OtpPurpose } from "@/lib/auth/merchant-otp";

export const OTP_CHALLENGE_COOKIE = "ah_otp_challenge";
export const EMAIL_VERIFIED_COOKIE = "ah_email_verified";
export const OTP_COOKIE_MAX_AGE_SECONDS = 600;

export const SendOtpPayloadSchema = z.object({
  email: z.string().trim().email("A valid email address is required.").max(254),
  purpose: z
    .enum(["signup", "signin", "password_reset", "account_deletion"])
    .optional()
    .default("signup"),
  brandName: z.string().trim().min(1).max(80).optional(),
});

export const VerifyOtpPayloadSchema = z.object({
  email: z.string().trim().email("A valid email address is required.").max(254),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "A valid 6-digit verification code is required."),
  purpose: z
    .enum(["signup", "signin", "password_reset", "account_deletion"])
    .optional(),
});

export function normalizeOtpPurpose(value: unknown): OtpPurpose {
  if (
    value === "signin" ||
    value === "password_reset" ||
    value === "account_deletion"
  ) {
    return value;
  }
  return "signup";
}

export function getOtpCookieOptions(maxAgeSeconds = OTP_COOKIE_MAX_AGE_SECONDS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}
