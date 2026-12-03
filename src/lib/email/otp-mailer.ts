const DEFAULT_VERIFIED_SENDER = "verify@zainaxes.com";

const FREE_WEBMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "hotmail.com",
  "outlook.com",
  "live.com",
  "msn.com",
  "icloud.com",
  "me.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
]);

export type EmailProviderId = "brevo-api" | "mailjet-api" | "resend" | "none";

export interface TransactionalEmailParams {
  toEmail: string;
  fromName: string;
  fromEmail?: string;
  subject: string;
  htmlContent: string;
  textContent?: string;
  replyTo?: string;
}

export interface TransactionalEmailResult {
  delivered: boolean;
  provider: EmailProviderId;
  statusCode?: number;
  fallbackTriggered?: boolean;
  fallbackReason?: string;
  messageId?: string;
  error?: string;
}

export interface ResolvedSender {
  email: string;
  domain: string;
  isAuthenticatedCustomDomain: boolean;
  warning?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getEmailDomain(email: string): string {
  const atIndex = email.lastIndexOf("@");
  return atIndex > 0 ? email.slice(atIndex + 1).toLowerCase().trim() : "";
}

/**
 * Checks whether an email address belongs to an unauthenticated consumer webmail provider.
 */
export function isFreeWebmailDomain(email: string): boolean {
  const domain = getEmailDomain(email);
  return domain ? FREE_WEBMAIL_DOMAINS.has(domain) : true;
}

/**
 * Resolves a verified custom-domain sender address and guards against @gmail.com / webmail senders
 * that trigger ISP spam filters for transactional OTP mail.
 */
export function resolveAuthenticatedSender(requestedFromEmail?: string): ResolvedSender {
  const rawCandidate = (
    requestedFromEmail ||
    process.env.BREVO_SENDER_EMAIL ||
    process.env.SMTP_FROM_EMAIL ||
    DEFAULT_VERIFIED_SENDER
  )
    .trim()
    .toLowerCase();

  const domain = getEmailDomain(rawCandidate);
  if (!domain || !domain.includes(".") || isFreeWebmailDomain(rawCandidate)) {
    return {
      email: DEFAULT_VERIFIED_SENDER,
      domain: getEmailDomain(DEFAULT_VERIFIED_SENDER),
      isAuthenticatedCustomDomain: false,
      warning: `Rejected unverified or webmail sender "${rawCandidate || "empty"}"; falling back to ${DEFAULT_VERIFIED_SENDER}.`,
    };
  }

  return {
    email: rawCandidate,
    domain,
    isAuthenticatedCustomDomain: true,
  };
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 8000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function sendViaBrevoRest(
  apiKey: string,
  senderEmail: string,
  params: TransactionalEmailParams
): Promise<TransactionalEmailResult> {
  try {
    const res = await fetchWithTimeout("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: { name: params.fromName, email: senderEmail },
        to: [{ email: params.toEmail }],
        replyTo: params.replyTo ? { email: params.replyTo } : undefined,
        subject: params.subject,
        htmlContent: params.htmlContent,
        ...(params.textContent ? { textContent: params.textContent } : {}),
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      messageId?: string;
      message?: string;
    };

    if (res.ok) {
      return {
        delivered: true,
        provider: "brevo-api",
        statusCode: res.status,
        fallbackTriggered: false,
        messageId: data?.messageId,
      };
    }

    const reason =
      res.status === 429
        ? "brevo-rate-limit-429"
        : `brevo-http-${res.status}`;
    return {
      delivered: false,
      provider: "none",
      statusCode: res.status,
      fallbackReason: reason,
      error: data?.message || res.statusText || `Brevo returned HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      delivered: false,
      provider: "none",
      fallbackReason: "brevo-network-error",
      error: err instanceof Error ? err.message : "Brevo REST request failed",
    };
  }
}

async function sendViaMailjetRest(
  apiKey: string,
  secretKey: string,
  senderEmail: string,
  params: TransactionalEmailParams
): Promise<TransactionalEmailResult> {
  try {
    const credentials = btoa(`${apiKey}:${secretKey}`);
    const res = await fetchWithTimeout("https://api.mailjet.com/v3.1/send", {
      method: "POST",
      headers: {
        Authorization: `Basic ${credentials}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        Messages: [
          {
            From: { Email: senderEmail, Name: params.fromName },
            To: [{ Email: params.toEmail }],
            ...(params.replyTo ? { ReplyTo: { Email: params.replyTo } } : {}),
            Subject: params.subject,
            HTMLPart: params.htmlContent,
            ...(params.textContent ? { TextPart: params.textContent } : {}),
          },
        ],
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      Messages?: Array<{
        Status?: string;
        To?: Array<{ MessageID?: number | string }>;
        Errors?: Array<{ ErrorMessage?: string }>;
      }>;
      ErrorMessage?: string;
    };

    const firstMsg = data?.Messages?.[0];
    const mailjetRejected = firstMsg?.Status === "error";

    if (res.ok && !mailjetRejected) {
      const msgId = firstMsg?.To?.[0]?.MessageID;
      return {
        delivered: true,
        provider: "mailjet-api",
        statusCode: res.status,
        messageId: msgId !== undefined ? String(msgId) : undefined,
      };
    }

    return {
      delivered: false,
      provider: "none",
      statusCode: res.status,
      error:
        firstMsg?.Errors?.[0]?.ErrorMessage ||
        data?.ErrorMessage ||
        res.statusText ||
        `Mailjet returned HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      delivered: false,
      provider: "none",
      error: err instanceof Error ? err.message : "Mailjet REST request failed",
    };
  }
}

async function sendViaResendRest(
  apiKey: string,
  senderEmail: string,
  params: TransactionalEmailParams
): Promise<TransactionalEmailResult> {
  try {
    const res = await fetchWithTimeout("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        from: `${params.fromName} <${senderEmail}>`,
        to: [params.toEmail],
        reply_to: params.replyTo || senderEmail,
        subject: params.subject,
        html: params.htmlContent,
        ...(params.textContent ? { text: params.textContent } : {}),
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      id?: string;
      message?: string;
    };

    if (res.ok) {
      return {
        delivered: true,
        provider: "resend",
        statusCode: res.status,
        messageId: data?.id,
      };
    }

    return {
      delivered: false,
      provider: "none",
      statusCode: res.status,
      error: data?.message || res.statusText || `Resend returned HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      delivered: false,
      provider: "none",
      error: err instanceof Error ? err.message : "Resend REST request failed",
    };
  }
}

/**
 * Edge-compatible pure fetch() transactional email dispatcher.
 * Priority: Brevo REST API (300/day) -> Mailjet v3.1 on 429 rate-limit/error (200/day) -> Resend.
 */
export async function sendTransactionalEmail(
  params: TransactionalEmailParams
): Promise<TransactionalEmailResult> {
  const resolvedSender = resolveAuthenticatedSender(params.fromEmail);
  if (resolvedSender.warning) {
    console.warn(`[EMAIL] ${resolvedSender.warning}`);
  }

  const brevoSmtpOrApi = process.env.BREVO_SMTP_KEY || process.env.SMTP_PASS || "";
  const brevoApiKey =
    process.env.BREVO_API_KEY ||
    (brevoSmtpOrApi.startsWith("xkeysib-") ? brevoSmtpOrApi : "");

  const mailjetApiKey =
    process.env.MAILJET_API_KEY || process.env.MJ_APIKEY_PUBLIC || "";
  const mailjetSecretKey =
    process.env.MAILJET_SECRET_KEY || process.env.MJ_APIKEY_PRIVATE || "";
  const resendApiKey = process.env.RESEND_API_KEY || "";

  let fallbackReason: string | undefined;
  const errors: string[] = [];

  // 1. PRIMARY: Brevo REST API v3 (zero SMTP socket overhead, Edge-safe)
  if (brevoApiKey) {
    const brevoResult = await sendViaBrevoRest(brevoApiKey, resolvedSender.email, params);
    if (brevoResult.delivered) {
      return brevoResult;
    }
    fallbackReason = brevoResult.fallbackReason;
    if (brevoResult.error) errors.push(`Brevo: ${brevoResult.error}`);
    console.warn(
      `[EMAIL] Brevo delivery failed (${fallbackReason || "unknown"}): ${brevoResult.error}`
    );
  } else {
    fallbackReason = "brevo-unconfigured";
  }

  // 2. FALLBACK ON 429 / FAILURE: Mailjet REST API v3.1 (combined ~500/day free cap)
  if (mailjetApiKey && mailjetSecretKey) {
    const mailjetSender = resolveAuthenticatedSender(
      process.env.MAILJET_SENDER_EMAIL || resolvedSender.email
    ).email;
    const mailjetResult = await sendViaMailjetRest(
      mailjetApiKey,
      mailjetSecretKey,
      mailjetSender,
      params
    );
    if (mailjetResult.delivered) {
      return {
        ...mailjetResult,
        fallbackTriggered: Boolean(brevoApiKey),
        fallbackReason,
      };
    }
    if (mailjetResult.error) errors.push(`Mailjet: ${mailjetResult.error}`);
    console.warn(`[EMAIL] Mailjet fallback failed: ${mailjetResult.error}`);
  }

  // 3. TERTIARY FALLBACK: Resend REST API
  if (resendApiKey) {
    const resendSender =
      process.env.RESEND_FROM_EMAIL?.trim() || "onboarding@resend.dev";
    const resendResult = await sendViaResendRest(resendApiKey, resendSender, params);
    if (resendResult.delivered) {
      return {
        ...resendResult,
        fallbackTriggered: Boolean(brevoApiKey || (mailjetApiKey && mailjetSecretKey)),
        fallbackReason,
      };
    }
    if (resendResult.error) errors.push(`Resend: ${resendResult.error}`);
    console.warn(`[EMAIL] Resend fallback failed: ${resendResult.error}`);
  }

  return {
    delivered: false,
    provider: "none",
    fallbackTriggered: Boolean(brevoApiKey),
    fallbackReason,
    error: errors.length
      ? errors.join(" | ")
      : "No email REST provider credentials are configured.",
  };
}

export interface SendOtpEmailParams {
  toEmail: string;
  otpCode: string;
  brandName?: string;
  purposeLabel?: string;
  expiresMinutes?: number;
}

function buildOtpEmailHtml({
  brandName,
  otpCode,
  purposeLabel,
  expiresMinutes,
}: {
  brandName: string;
  otpCode: string;
  purposeLabel: string;
  expiresMinutes: number;
}): string {
  const safeBrand = escapeHtml(brandName);
  const safeCode = escapeHtml(otpCode);
  const safePurpose = escapeHtml(purposeLabel);

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f4f5; margin: 0; padding: 24px; color: #18181b; }
      .container { max-width: 500px; margin: 0 auto; background: #ffffff; border: 1px solid #e4e4e7; border-radius: 12px; padding: 36px 32px; box-shadow: 0 4px 12px rgba(0,0,0,0.03); }
      .header { text-align: center; margin-bottom: 24px; }
      .brand-badge { display: inline-block; padding: 4px 12px; background: #18181b; border-radius: 20px; font-size: 13px; font-weight: 600; color: #ffffff; margin-bottom: 12px; }
      .title { font-size: 22px; font-weight: 700; color: #09090b; margin: 0; letter-spacing: -0.02em; }
      .instruction { font-size: 14px; line-height: 1.6; color: #52525b; margin: 16px 0 24px; text-align: center; }
      .code-box { background: #fafafa; border: 1.5px dashed #d4d4d8; border-radius: 8px; padding: 20px; text-align: center; margin: 24px 0; }
      .code { font-size: 34px; font-weight: 800; letter-spacing: 8px; color: #0f172a; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; display: inline-block; }
      .security-note { font-size: 12px; color: #71717a; line-height: 1.5; text-align: center; margin: 20px 0 0; }
      .footer { font-size: 11px; color: #a1a1aa; text-align: center; margin-top: 32px; border-top: 1px solid #f4f4f5; padding-top: 18px; }
    </style>
  </head>
  <body>
    <div class="container">
      <div class="header">
        <div class="brand-badge">${safeBrand}</div>
        <h1 class="title">Verification Code</h1>
      </div>
      <p class="instruction">
        Use the 6-digit one-time verification code below to ${safePurpose} for <strong>${safeBrand}</strong>:
      </p>
      <div class="code-box">
        <span class="code">${safeCode}</span>
      </div>
      <p class="security-note">
        This verification code is single-use and valid for <strong>${expiresMinutes} minutes</strong>. Never share this code with anyone.
      </p>
      <div class="footer">
        Delivered securely by Axes Hub for ${safeBrand}
      </div>
    </div>
  </body>
</html>`;
}

/**
 * Sends a 6-digit single-use OTP email through Brevo primary -> Mailjet fallback routing.
 */
export async function sendOtpEmail({
  toEmail,
  otpCode,
  brandName = "Axes Hub",
  purposeLabel = "verify your email",
  expiresMinutes = 10,
}: SendOtpEmailParams): Promise<TransactionalEmailResult> {
  const htmlContent = buildOtpEmailHtml({
    brandName,
    otpCode,
    purposeLabel,
    expiresMinutes,
  });
  const textContent = `${otpCode} is your ${brandName} verification code. Use it within ${expiresMinutes} minutes to ${purposeLabel}. Never share this code.`;

  return sendTransactionalEmail({
    toEmail,
    fromName: brandName,
    subject: `${otpCode} is your ${brandName} verification code`,
    htmlContent,
    textContent,
  });
}

interface SendCustomerOtpEmailParams {
  toEmail: string;
  storeName: string;
  otpCode: string;
}

/**
 * Sends a storefront shopper sign-in OTP email using the unified Edge-safe REST dispatcher.
 */
export async function sendCustomerOtpEmail({
  toEmail,
  storeName,
  otpCode,
}: SendCustomerOtpEmailParams): Promise<TransactionalEmailResult> {
  return sendOtpEmail({
    toEmail,
    otpCode,
    brandName: storeName,
    purposeLabel: "complete your sign-in",
    expiresMinutes: 10,
  });
}
