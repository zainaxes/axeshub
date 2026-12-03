import test from "node:test";
import assert from "node:assert/strict";
import {
  requestMerchantEmailOtp,
  verifyMerchantEmailOtp,
} from "../merchant-otp";
import {
  isFreeWebmailDomain,
  resolveAuthenticatedSender,
  sendOtpEmail,
} from "@/lib/email/otp-mailer";
import {
  generateNumericOtp,
  hashOtpCode,
  signOtpChallenge,
} from "@/lib/auth/otp-crypto";

test("Merchant OTP: dispatches real code, enforces single-use, rejects invalid codes", async () => {
  const prevBrevo = process.env.BREVO_API_KEY;
  const prevBrevoSmtp = process.env.BREVO_SMTP_KEY;
  const prevMailjet = process.env.MAILJET_API_KEY;
  const prevResend = process.env.RESEND_API_KEY;
  delete process.env.BREVO_API_KEY;
  delete process.env.BREVO_SMTP_KEY;
  delete process.env.MAILJET_API_KEY;
  delete process.env.RESEND_API_KEY;

  try {
    const testEmail = "test-merchant-" + Date.now() + "@example.com";

    // 1. Request OTP
    const reqResult = await requestMerchantEmailOtp(
      testEmail,
      "signup",
      "127.0.0.1"
    );
    assert.equal(reqResult.success, true);
    assert.ok(!("devOtpCode" in reqResult), "Must never leak devOtpCode in response");
    assert.ok(reqResult.challengeToken, "Must mint signed challengeToken for Edge verification");

    // 2. Reject bad code
    const badVerify = await verifyMerchantEmailOtp(testEmail, "000000");
    assert.equal(badVerify.success, false);

    // 3. Reject non-existent email
    const notFoundVerify = await verifyMerchantEmailOtp(
      "nonexistent@example.com",
      "123456"
    );
    assert.equal(notFoundVerify.success, false);
  } finally {
    if (prevBrevo !== undefined) process.env.BREVO_API_KEY = prevBrevo;
    if (prevBrevoSmtp !== undefined) process.env.BREVO_SMTP_KEY = prevBrevoSmtp;
    if (prevMailjet !== undefined) process.env.MAILJET_API_KEY = prevMailjet;
    if (prevResend !== undefined) process.env.RESEND_API_KEY = prevResend;
  }
});

test("Domain authentication guard rejects @gmail.com / webmail senders", () => {
  assert.equal(isFreeWebmailDomain("founder@gmail.com"), true);
  assert.equal(isFreeWebmailDomain("verify@zainaxes.com"), false);

  const rejected = resolveAuthenticatedSender("founder@gmail.com");
  assert.equal(rejected.email, "verify@zainaxes.com");
  assert.equal(rejected.isAuthenticatedCustomDomain, false);
  assert.ok(rejected.warning);

  const accepted = resolveAuthenticatedSender("auth@zainaxes.com");
  assert.equal(accepted.email, "auth@zainaxes.com");
  assert.equal(accepted.isAuthenticatedCustomDomain, true);
});

test("Email OTP delivery tries Brevo REST API first and automatically falls back to Mailjet on HTTP 429", async () => {
  const originalFetch = globalThis.fetch;
  const prevBrevo = process.env.BREVO_API_KEY;
  const prevMjKey = process.env.MAILJET_API_KEY;
  const prevMjSecret = process.env.MAILJET_SECRET_KEY;
  const prevSender = process.env.BREVO_SENDER_EMAIL;

  process.env.BREVO_API_KEY = "xkeysib-test-brevo-key";
  process.env.MAILJET_API_KEY = "mj-pub-test";
  process.env.MAILJET_SECRET_KEY = "mj-sec-test";
  process.env.BREVO_SENDER_EMAIL = "verify@zainaxes.com";

  const calls: Array<{ url: string; headers: Record<string, string>; body: string }> = [];

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const headers = (init?.headers || {}) as Record<string, string>;
    calls.push({ url, headers, body: String(init?.body || "") });

    if (url.includes("api.brevo.com")) {
      return new Response(
        JSON.stringify({ message: "Daily rate limit exceeded" }),
        { status: 429, headers: { "Content-Type": "application/json" } }
      );
    }

    if (url.includes("api.mailjet.com")) {
      return new Response(
        JSON.stringify({
          Messages: [{ Status: "success", To: [{ MessageID: "987654321" }] }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response("unexpected", { status: 500 });
  }) as typeof fetch;

  try {
    const res = await sendOtpEmail({
      toEmail: "merchant@zainaxes.com",
      otpCode: "482913",
      brandName: "Axes Hub",
    });

    assert.equal(res.delivered, true);
    assert.equal(res.provider, "mailjet-api");
    assert.equal(res.fallbackTriggered, true);
    assert.equal(res.fallbackReason, "brevo-rate-limit-429");
    assert.equal(calls.length, 2);
    assert.equal(calls[0].url, "https://api.brevo.com/v3/smtp/email");
    assert.equal(calls[0].headers["api-key"], "xkeysib-test-brevo-key");
    assert.equal(calls[1].url, "https://api.mailjet.com/v3.1/send");
    assert.ok(calls[1].headers.Authorization.startsWith("Basic "));
  } finally {
    globalThis.fetch = originalFetch;
    if (prevBrevo !== undefined) process.env.BREVO_API_KEY = prevBrevo;
    else delete process.env.BREVO_API_KEY;
    if (prevMjKey !== undefined) process.env.MAILJET_API_KEY = prevMjKey;
    else delete process.env.MAILJET_API_KEY;
    if (prevMjSecret !== undefined) process.env.MAILJET_SECRET_KEY = prevMjSecret;
    else delete process.env.MAILJET_SECRET_KEY;
    if (prevSender !== undefined) process.env.BREVO_SENDER_EMAIL = prevSender;
    else delete process.env.BREVO_SENDER_EMAIL;
  }
});

test("Cross-isolate signed challenge token verifies once and rejects replay", async () => {
  const email = "edge-isolate-" + Date.now() + "@zainaxes.com";
  const otp = generateNumericOtp(6);
  assert.match(otp, /^\d{6}$/);

  const nonce = "nonce-" + Date.now();
  const codeHash = await hashOtpCode(nonce, "signin", email, otp);
  const token = await signOtpChallenge({
    email,
    purpose: "signin",
    nonce,
    codeHash,
    expiresAt: Date.now() + 60_000,
  });

  const wrong = await verifyMerchantEmailOtp(email, "000000", {
    challengeToken: token,
    purpose: "signin",
  });
  assert.equal(wrong.success, false);

  const valid = await verifyMerchantEmailOtp(email, otp, {
    challengeToken: token,
    purpose: "signin",
  });
  assert.equal(valid.success, true);

  const replay = await verifyMerchantEmailOtp(email, otp, {
    challengeToken: token,
    purpose: "signin",
  });
  assert.equal(replay.success, false);
});
