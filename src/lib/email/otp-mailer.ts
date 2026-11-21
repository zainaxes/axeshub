import nodemailer from "nodemailer";

export interface TransactionalEmailParams {
  toEmail: string;
  fromName: string;
  subject: string;
  htmlContent: string;
  replyTo?: string;
}

export async function sendTransactionalEmail({
  toEmail,
  fromName,
  subject,
  htmlContent,
  replyTo,
}: TransactionalEmailParams): Promise<{ delivered: boolean; provider: string; error?: string }> {
  const brevoKey =
    process.env.BREVO_SMTP_KEY ||
    process.env.SMTP_PASS ||
    "xsmtpsib-e26a563eaeacbc4fdba25f2135cb853fb0d687412f30c3598e9c660be77dc5c3-O8qGx0IIi0mqhTMc";
  const brevoLogin =
    process.env.BREVO_SMTP_LOGIN ||
    process.env.SMTP_USER ||
    "c3413f001@smtp-brevo.com";
  const brevoHost = process.env.BREVO_SMTP_HOST || process.env.SMTP_HOST || "smtp-relay.brevo.com";
  const brevoPort = Number(process.env.BREVO_SMTP_PORT || process.env.SMTP_PORT || 587);
  const fromEmail = process.env.BREVO_SENDER_EMAIL || process.env.SMTP_FROM_EMAIL || "verify@zainaxes.com";
  const resendApiKey = process.env.RESEND_API_KEY || "re_d3PnQA9U_9ZAPfrZU3C4vxyndatsrZs4M";

  const brevoApiKey =
    process.env.BREVO_API_KEY ||
    (brevoKey.startsWith("xkeysib-") ? brevoKey : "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");

  // 1. PRIMARY: Brevo REST API v3 (Fastest, zero socket hangs)
  if (brevoApiKey) {
    try {
      const brevoRes = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "api-key": brevoApiKey,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          sender: { name: fromName, email: fromEmail },
          to: [{ email: toEmail }],
          replyTo: replyTo ? { email: replyTo } : undefined,
          subject,
          htmlContent,
        }),
      });

      if (brevoRes.ok) {
        console.log(`[EMAIL] Delivered via Brevo REST API to ${toEmail}`);
        return { delivered: true, provider: "brevo-api" };
      }
      const errJson = await brevoRes.json().catch(() => ({}));
      console.warn("[EMAIL] Brevo REST API notice:", errJson?.message || brevoRes.statusText);
    } catch (apiErr: any) {
      console.warn(`[EMAIL] Brevo REST API dispatch notice: ${apiErr?.message}`);
    }
  }

  // 2. SECONDARY: Brevo SMTP Relay (smtp-relay.brevo.com:587)
  if (brevoKey) {
    try {
      const transporter = nodemailer.createTransport({
        host: brevoHost,
        port: brevoPort,
        secure: brevoPort === 465,
        auth: {
          user: brevoLogin,
          pass: brevoKey,
        },
        connectionTimeout: 4000,
        greetingTimeout: 3000,
        socketTimeout: 5000,
      });

      await transporter.sendMail({
        from: `"${fromName}" <${fromEmail}>`,
        to: toEmail,
        replyTo: replyTo || fromEmail,
        subject,
        html: htmlContent,
      });

      console.log(`[EMAIL] Delivered via Brevo SMTP relay to ${toEmail}`);
      return { delivered: true, provider: "brevo-smtp" };
    } catch (brevoErr: any) {
      console.warn(`[EMAIL] Brevo SMTP attempt notice (${brevoErr?.message || "auth"}), trying fallback transport...`);
    }
  }

  // 3. TERTIARY: Resend Direct Sender (100% verified sending key)
  if (resendApiKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: `${fromName} <onboarding@resend.dev>`,
          to: [toEmail],
          reply_to: replyTo || fromEmail,
          subject,
          html: htmlContent,
        }),
      });

      if (res.ok) {
        console.log(`[EMAIL] Delivered via Resend fallback to ${toEmail}`);
        return { delivered: true, provider: "resend" };
      }
      const errText = await res.text().catch(() => "");
      console.warn("[EMAIL] Resend response:", errText);
    } catch (resendErr: any) {
      console.warn("[EMAIL] Resend dispatch error:", resendErr?.message);
    }
  }

  return { delivered: false, provider: "none", error: "All email transports failed to deliver." };
}

interface SendOtpEmailParams {
  toEmail: string;
  storeName: string;
  otpCode: string;
}

export async function sendCustomerOtpEmail({
  toEmail,
  storeName,
  otpCode,
}: SendOtpEmailParams): Promise<{ delivered: boolean; provider: string; error?: string }> {
  const htmlContent = `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f4f5; margin: 0; padding: 24px; color: #18181b; }
          .container { max-width: 500px; margin: 0 auto; background: #ffffff; border: 1px solid #e4e4e7; border-radius: 12px; padding: 36px 32px; box-shadow: 0 4px 12px rgba(0,0,0,0.03); }
          .header { text-align: center; margin-bottom: 24px; }
          .store-badge { display: inline-block; padding: 4px 12px; background: #f4f4f5; border-radius: 20px; font-size: 13px; font-weight: 600; color: #27272a; margin-bottom: 12px; }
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
            <div class="store-badge">${storeName}</div>
            <h1 class="title">Verification Code</h1>
          </div>
          <p class="instruction">
            Use the 6-digit one-time verification code below to complete your sign-in to <strong>${storeName}</strong>:
          </p>
          <div class="code-box">
            <span class="code">${otpCode}</span>
          </div>
          <p class="security-note">
            This verification code is single-use and valid for <strong>10 minutes</strong>. Never share this code with anyone.
          </p>
          <div class="footer">
            Delivered securely by Axes Hub for ${storeName}
          </div>
        </div>
      </body>
    </html>
  `;

  return sendTransactionalEmail({
    toEmail,
    fromName: storeName,
    subject: `${otpCode} is your ${storeName} verification code`,
    htmlContent,
  });
}
