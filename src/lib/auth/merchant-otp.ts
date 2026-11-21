import crypto from "crypto";
import { sendTransactionalEmail } from "@/lib/email/otp-mailer";

interface StoredMerchantOtp {
  codeHash: string;
  expiresAt: number;
  attempts: number;
  maxAttempts: number;
}

const merchantOtpStore = new Map<string, StoredMerchantOtp>();
const merchantRateLimitStore = new Map<string, { count: number; resetAt: number }>();

function hashCode(code: string): string {
  return crypto.createHash("sha256").update(code.trim()).digest("hex");
}

export async function requestMerchantEmailOtp(
  email: string,
  purpose: "signup" | "signin" = "signup",
  ip: string = "127.0.0.1"
): Promise<{ success: boolean; message: string }> {
  const cleanEmail = email.toLowerCase().trim();
  const rateKey = `${ip}:${cleanEmail}`;
  const now = Date.now();

  const rateLimit = merchantRateLimitStore.get(rateKey);
  if (rateLimit && rateLimit.resetAt > now) {
    if (rateLimit.count >= 5) {
      return {
        success: false,
        message: "Too many verification requests. Please wait 10 minutes before trying again.",
      };
    }
    rateLimit.count += 1;
  } else {
    merchantRateLimitStore.set(rateKey, { count: 1, resetAt: now + 10 * 60 * 1000 });
  }

  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const codeHash = hashCode(code);

  merchantOtpStore.set(cleanEmail, {
    codeHash,
    expiresAt: now + 10 * 60 * 1000,
    attempts: 0,
    maxAttempts: 5,
  });

  const subject = `${code} is your Axes Hub verification code`;
  const htmlContent = `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f4f4f5; margin: 0; padding: 24px; color: #18181b; }
          .container { max-width: 500px; margin: 0 auto; background: #ffffff; border: 1px solid #e4e4e7; border-radius: 12px; padding: 36px 32px; box-shadow: 0 4px 12px rgba(0,0,0,0.03); }
          .header { text-align: center; margin-bottom: 24px; }
          .brand-badge { display: inline-block; padding: 4px 14px; background: #1e3f20; border-radius: 20px; font-size: 13px; font-weight: 600; color: #ffffff; margin-bottom: 12px; }
          .title { font-size: 22px; font-weight: 700; color: #09090b; margin: 0; letter-spacing: -0.02em; }
          .instruction { font-size: 14px; line-height: 1.6; color: #52525b; margin: 16px 0 24px; text-align: center; }
          .code-box { background: #fafafa; border: 1.5px dashed #d4d4d8; border-radius: 8px; padding: 20px; text-align: center; margin: 24px 0; }
          .code { font-size: 34px; font-weight: 800; letter-spacing: 8px; color: #1e3f20; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; display: inline-block; }
          .security-note { font-size: 12px; color: #71717a; line-height: 1.5; text-align: center; margin: 20px 0 0; }
          .footer { font-size: 11px; color: #a1a1aa; text-align: center; margin-top: 32px; border-top: 1px solid #f4f4f5; padding-top: 18px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div class="brand-badge">Axes Hub</div>
            <h1 class="title">Email Verification</h1>
          </div>
          <p class="instruction">
            Use the 6-digit verification code below to confirm your email and continue with your <strong>Axes Hub</strong> store setup:
          </p>
          <div class="code-box">
            <span class="code">${code}</span>
          </div>
          <p class="security-note">
            This verification code is single-use and will expire in <strong>10 minutes</strong>. Do not disclose this code to anyone.
          </p>
          <div class="footer">
            Delivered securely via Brevo for Axes Hub Platform
          </div>
        </div>
      </body>
    </html>
  `;

  await sendTransactionalEmail({
    toEmail: cleanEmail,
    fromName: "Axes Hub Security",
    subject,
    htmlContent,
  });

  return {
    success: true,
    message: "A 6-digit verification code has been dispatched to your email.",
  };
}

export async function verifyMerchantEmailOtp(
  email: string,
  code: string
): Promise<{ success: boolean; error?: string }> {
  const cleanEmail = email.toLowerCase().trim();
  const record = merchantOtpStore.get(cleanEmail);
  const now = Date.now();

  if (!record || record.expiresAt < now) {
    return {
      success: false,
      error: "Verification code has expired or is invalid. Please request a new code.",
    };
  }

  if (record.attempts >= record.maxAttempts) {
    merchantOtpStore.delete(cleanEmail);
    return {
      success: false,
      error: "Too many failed attempts. Please request a new verification code.",
    };
  }

  record.attempts += 1;
  const providedHash = hashCode(code);

  if (record.codeHash !== providedHash) {
    return {
      success: false,
      error: "Incorrect verification code. Please check your email and try again.",
    };
  }

  // Atomically consume code
  merchantOtpStore.delete(cleanEmail);
  return { success: true };
}
