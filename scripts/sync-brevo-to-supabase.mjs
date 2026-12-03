#!/usr/bin/env node
/**
 * Syncs Brevo SMTP credentials + email REST keys from .env.local to Supabase Auth Custom SMTP
 * and Supabase Edge Function secrets via the Supabase Management API.
 *
 * Usage:
 *   SUPABASE_ACCESS_TOKEN=sbp_... node scripts/sync-brevo-to-supabase.mjs
 */

import fs from "node:fs";
import path from "node:path";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const result = {};
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
    result[key] = val;
  }
  return result;
}

const repoRoot = process.cwd();
const fileEnv = loadEnvFile(path.join(repoRoot, ".env.local"));
const env = { ...fileEnv, ...process.env };

const accessToken = env.SUPABASE_ACCESS_TOKEN || "";
const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL || "";
const projectMatch = supabaseUrl.match(/^https:\/\/([a-z0-9-]+)\.supabase\.co/i);
const projectRef = env.SUPABASE_PROJECT_REF || projectMatch?.[1] || "";

if (!projectRef) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL / SUPABASE_PROJECT_REF.");
  process.exit(1);
}

if (!accessToken) {
  console.error(
    [
      "Missing SUPABASE_ACCESS_TOKEN (Personal Access Token starting with sbp_...).",
      "Create one at: https://supabase.com/dashboard/account/tokens",
      "Then run:",
      "  SUPABASE_ACCESS_TOKEN=sbp_YOUR_TOKEN node scripts/sync-brevo-to-supabase.mjs",
    ].join("\n")
  );
  process.exit(1);
}

const brevoApiKey = env.BREVO_API_KEY || "";
const brevoSmtpHost = env.BREVO_SMTP_HOST || env.SMTP_HOST || "smtp-relay.brevo.com";
const brevoSmtpPort = String(env.BREVO_SMTP_PORT || env.SMTP_PORT || "587");
const brevoSmtpUser = env.BREVO_SMTP_LOGIN || env.SMTP_USER || "";
const brevoSmtpPass = env.BREVO_SMTP_KEY || env.SMTP_PASS || "";
const brevoSenderEmail = env.BREVO_SENDER_EMAIL || env.SMTP_FROM_EMAIL || "verify@zainaxes.com";

if (!brevoApiKey || !brevoSmtpUser || !brevoSmtpPass) {
  console.error("Missing required Brevo keys in .env.local (BREVO_API_KEY, BREVO_SMTP_LOGIN, BREVO_SMTP_KEY).");
  process.exit(1);
}

const freeDomains = ["gmail.com", "googlemail.com", "yahoo.com", "hotmail.com", "outlook.com"];
const senderDomain = brevoSenderEmail.split("@")[1]?.toLowerCase() || "";
if (!senderDomain || freeDomains.includes(senderDomain)) {
  console.error(`Refusing to configure unverified webmail sender address: ${brevoSenderEmail}`);
  process.exit(1);
}

async function run() {
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  // 1. Configure Supabase Auth Custom SMTP (replaces 2/hr built-in email cap with Brevo)
  const authPatchRes = await fetch(
    `https://api.supabase.com/v1/projects/${projectRef}/config/auth`,
    {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        external_email_enabled: true,
        smtp_admin_email: brevoSenderEmail,
        smtp_host: brevoSmtpHost,
        smtp_port: brevoSmtpPort,
        smtp_user: brevoSmtpUser,
        smtp_pass: brevoSmtpPass,
        smtp_sender_name: "Axes Hub",
      }),
    }
  );

  if (!authPatchRes.ok) {
    const errText = await authPatchRes.text().catch(() => "");
    throw new Error(`Supabase Auth SMTP update failed (${authPatchRes.status}): ${errText}`);
  }
  console.log(`[OK] Configured Supabase Auth Custom SMTP on project ${projectRef} (${brevoSenderEmail}).`);

  // 2. Upload Edge Function secrets (REST API keys, zero plaintext echo)
  const secretsPayload = [
    { name: "BREVO_API_KEY", value: brevoApiKey },
    { name: "BREVO_SENDER_EMAIL", value: brevoSenderEmail },
    { name: "BREVO_SMTP_LOGIN", value: brevoSmtpUser },
    { name: "BREVO_SMTP_KEY", value: brevoSmtpPass },
    ...(env.RESEND_API_KEY ? [{ name: "RESEND_API_KEY", value: env.RESEND_API_KEY }] : []),
    ...(env.MAILJET_API_KEY ? [{ name: "MAILJET_API_KEY", value: env.MAILJET_API_KEY }] : []),
    ...(env.MAILJET_SECRET_KEY ? [{ name: "MAILJET_SECRET_KEY", value: env.MAILJET_SECRET_KEY }] : []),
  ];

  const secretsRes = await fetch(
    `https://api.supabase.com/v1/projects/${projectRef}/secrets`,
    {
      method: "POST",
      headers,
      body: JSON.stringify(secretsPayload),
    }
  );

  if (!secretsRes.ok) {
    const errText = await secretsRes.text().catch(() => "");
    throw new Error(`Supabase Edge secrets upload failed (${secretsRes.status}): ${errText}`);
  }

  console.log(
    `[OK] Uploaded ${secretsPayload.length} email secret(s) to Supabase Edge secrets (${secretsPayload
      .map((s) => s.name)
      .join(", ")}).`
  );
}

run().catch((err) => {
  console.error("[ERROR]", err.message);
  process.exit(1);
});
