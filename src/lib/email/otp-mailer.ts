import nodemailer from "nodemailer";

export interface TransactionalEmailParams {
  toEmail: string;
  fromName: string;
  subject: string;
  htmlContent: string;
}

export async function sendTransactionalEmail({
  toEmail,
  fromName,
  subject,
  htmlContent,
}: TransactionalEmailParams): Promise<{ delivered: boolean; provider: string; error?: string }> {
  const fromEmail = process.env.SMTP_FROM_EMAIL || "no-reply@axeshub.zainaxes.com";
  const smtpPassword = process.env.GMAIL_APP_PASSWORD || process.env.SMTP_PASSWORD;
  const resendApiKey = process.env.RESEND_API_KEY;

  if (smtpPassword) {
    try {
      const transporter = nodemailer.createTransport({
        service: process.env.SMTP_SERVICE || "gmail",
        auth: {
          user: fromEmail,
          pass: smtpPassword,
        },
      });

      await transporter.sendMail({
        from: `"${fromName}" <${fromEmail}>`,
        to: toEmail,
        subject,
        html: htmlContent,
      });

      return { delivered: true, provider: "smtp" };
    } catch (smtpErr: any) {
      console.error("[EMAIL] SMTP send error:", smtpErr);
    }
  }

  if (resendApiKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: `${fromName} <${fromEmail}>`,
          to: [toEmail],
          subject,
          html: htmlContent,
        }),
      });

      if (res.ok) {
        return { delivered: true, provider: "resend" };
      }
      const errText = await res.text().catch(() => "");
      console.warn("[EMAIL] Resend error:", errText);
    } catch (resendErr: any) {
      console.warn("[EMAIL] Resend dispatch error:", resendErr?.message);
    }
  }

  return { delivered: false, provider: "none", error: "Email transport is not configured." };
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
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f6f6f7; margin: 0; padding: 20px; color: #202223; }
          .container { max-width: 520px; margin: 0 auto; background: #ffffff; border: 1px solid #e1e3e5; border-radius: 8px; padding: 32px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
          .header { text-align: center; margin-bottom: 24px; }
          .store-name { font-size: 18px; font-weight: 700; color: #202223; }
          .code-box { background: #f1f2f4; border: 1px dashed #c9cccf; border-radius: 6px; padding: 18px; text-align: center; margin: 24px 0; }
          .code { font-size: 32px; font-weight: 800; letter-spacing: 6px; color: #008060; font-family: monospace; }
          .footer { font-size: 11px; color: #6d7175; text-align: center; margin-top: 24px; border-top: 1px solid #e1e3e5; padding-top: 16px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div class="store-name">${storeName}</div>
            <h2 style="font-size: 20px; font-weight: 600; margin-top: 8px; color: #202223;">Verify your email address</h2>
          </div>
          <p style="font-size: 14px; line-height: 1.5; color: #6d7175;">
            Use the 6-digit verification code below to complete your sign-in to your <strong>${storeName}</strong> account:
          </p>
          <div class="code-box">
            <span class="code">${otpCode}</span>
          </div>
          <p style="font-size: 12px; color: #6d7175; line-height: 1.4;">
            This verification code is single-use and will expire in 10 minutes. If you did not request this code, you can safely ignore this email.
          </p>
          <div class="footer">
            Sent by ${storeName} via Axes Hub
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
