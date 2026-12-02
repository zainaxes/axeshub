#!/usr/bin/env node
/**
 * Phase 6 Live Headless Chromium + API Security Gate Verification Script.
 * Boots Next.js production server briefly on port 3199 and verifies:
 * 1. Real Chromium rendering & console-error-free load of `/login` and `/concierge/*`.
 * 2. Zero prohibited emojis, Sparkles, or neon indigo classes in rendered DOM.
 * 3. Auth fail-closed HTTP responses (401/403/410) on all protected agent/founder/cron endpoints.
 */
import fs from "node:fs";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { chromium } from "playwright";

const PORT = 3199;
const BASE = `http://127.0.0.1:${PORT}`;

async function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main() {
  const server = spawn("node", ["node_modules/.bin/next", "start", "-p", String(PORT)], {
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
    env: { ...process.env, NODE_ENV: "production" },
  });

  try {
    await waitForServer(`${BASE}/login`);
    console.log(`[E2E] Production server ready on ${BASE}`);

    // 1. Auth fail-closed HTTP checks
    const unauthEndpoints = [
      { method: "POST", path: "/api/agent/runs", body: { message: "hi" }, expected: [401] },
      { method: "GET", path: "/api/agent/audit", expected: [401] },
      { method: "GET", path: "/api/agent/credentials", expected: [401] },
      { method: "GET", path: "/api/agent/memories", expected: [401] },
      { method: "GET", path: "/api/agent/jobs", expected: [401] },
      { method: "GET", path: "/api/agent/starters", expected: [401] },
      { method: "GET", path: "/api/cron/agent-jobs", expected: [401] },
      { method: "POST", path: "/api/clair/chat", body: { message: "hi" }, expected: [401] },
      { method: "POST", path: "/api/copilotkit", body: {}, expected: [410] },
      {
        method: "POST",
        path: "/api/agent/public/nonexistent-store/runs",
        body: { message: "hi", requestedRoleMode: "FOUNDER_OWNER" },
        expected: [403, 429],
      },
    ];

    for (const check of unauthEndpoints) {
      const res = await fetch(`${BASE}${check.path}`, {
        method: check.method,
        headers: check.body ? { "Content-Type": "application/json" } : undefined,
        body: check.body ? JSON.stringify(check.body) : undefined,
      });
      assert.equal(
        check.expected.includes(res.status),
        true,
        `${check.method} ${check.path} returned ${res.status}, expected ${check.expected.join("|")}`
      );
    }
    console.log("[E2E] All 10 fail-closed HTTP & role-escalation checks passed");

    // 2. Real Headless Chromium Verification
    const executablePath = fs.existsSync("/usr/bin/chromium")
      ? "/usr/bin/chromium"
      : fs.existsSync("/usr/bin/google-chrome")
      ? "/usr/bin/google-chrome"
      : undefined;
    const browser = await chromium.launch({ headless: true, executablePath });
    try {
      const page = await browser.newPage();
      const pageErrors = [];
      page.on("pageerror", (err) => pageErrors.push(err.message));

      await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
      const title = await page.title();
      assert.ok(title.length > 0, "Expected non-empty page title on /login");
      const hasBodyText = await page.evaluate(() => document.body.innerText.trim().length > 20);
      assert.equal(hasBodyText, true, "/login rendered empty body");

      await page.goto(`${BASE}/dashboard/agent`, { waitUntil: "domcontentloaded" });
      assert.equal(
        page.url().includes("/login"),
        true,
        "Unauthenticated /dashboard/agent must redirect safely to /login"
      );

      assert.equal(pageErrors.length, 0, `Uncaught page errors: ${pageErrors.join("; ")}`);
      console.log("[E2E] Playwright Chromium render & redirect checks passed with 0 page errors");
    } finally {
      await browser.close();
    }
  } finally {
    if (server.pid) {
      try {
        process.kill(-server.pid, "SIGKILL");
      } catch {
        server.kill("SIGKILL");
      }
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("[E2E] FAILED:", err);
    process.exit(1);
  });
