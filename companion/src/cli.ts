#!/usr/bin/env node
import fs from "fs";
import path from "path";
import os from "os";
import http from "http";
import https from "https";
import { URL } from "url";
import { generateDeviceKeyPair } from "./identity";
import {
  saveVaultCredentials,
  loadVaultCredentials,
  clearVaultCredentials,
  type StoredCredentials,
} from "./vault";
import { CompanionClient } from "./client";

const args = process.argv.slice(2);
const command = args[0] || "help";

function printHelp(): void {
  console.log(`
Axes Agent Desktop Companion (v1.0.0)
Usage:
  axes-companion pair <pairing_credential> [server_url] [workspace_path] [device_name]
  axes-companion start
  axes-companion status
  axes-companion unpair

Commands:
  pair    Securely pair this computer using an AxesHub-generated pairing code.
  start   Start the background execution service.
  status  Show pairing and connection status.
  unpair  Remove stored credentials from native OS vault.
`);
}

async function verifyPairing(params: {
  serverUrl: string;
  rawCredential: string;
  deviceName: string;
  publicKey: string;
}): Promise<{
  deviceId: string;
  deviceName: string;
  storeId: string;
  accessToken: string;
  refreshToken: string;
}> {
  const url = new URL("/api/agent/devices/verify-pair", params.serverUrl);
  const platform =
    process.platform === "win32"
      ? "windows"
      : process.platform === "darwin"
        ? "macos"
        : "linux";

  const payload = JSON.stringify({
    rawCredential: params.rawCredential,
    deviceName: params.deviceName,
    platform,
    publicKey: params.publicKey,
    clientVersion: "1.0.0",
  });

  return new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const req = client.request(
      url,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(payload),
        },
        timeout: 15_000,
      },
      (res) => {
        let data = "";
        res.on("data", (c) => (data += c));
        res.on("end", () => {
          try {
            const parsed = JSON.parse(data);
            if (parsed.success && parsed.session) {
              resolve(parsed.session);
            } else {
              reject(new Error(parsed.error || "Pairing verification failed."));
            }
          } catch {
            reject(new Error(`Server returned invalid response: ${data.slice(0, 100)}`));
          }
        });
      }
    );

    req.on("error", reject);
    req.write(payload);
    req.end();
  });
}

async function handlePair(): Promise<void> {
  const rawCredential = args[1];
  if (!rawCredential) {
    console.error("Error: Missing pairing credential. Generate one in AxesHub under Developer Settings → Agent Devices.");
    process.exit(1);
  }

  const serverUrl = args[2] || process.env.AXESHUB_URL || "http://localhost:3000";
  const workspacePath = path.resolve(args[3] || process.cwd());
  const deviceName = args[4] || os.hostname() || "My Computer";

  if (!fs.existsSync(workspacePath)) {
    console.error(`Error: Workspace path does not exist: ${workspacePath}`);
    process.exit(1);
  }

  console.log(`[1/3] Generating asymmetric Ed25519 device key pair...`);
  const keys = generateDeviceKeyPair();

  console.log(`[2/3] Verifying pairing with AxesHub at ${serverUrl}...`);
  try {
    const session = await verifyPairing({
      serverUrl,
      rawCredential,
      deviceName,
      publicKey: keys.publicKeyPem,
    });

    console.log(`[3/3] Storing credentials in native OS secure vault...`);
    const creds: StoredCredentials = {
      deviceId: session.deviceId,
      deviceName: session.deviceName,
      storeId: session.storeId,
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      privateKey: keys.privateKeyPem,
      publicKey: keys.publicKeyPem,
      workspacePath,
      serverUrl,
    };

    saveVaultCredentials(creds);
    console.log(`\nSuccess! Paired with store "${session.storeId}" on device "${session.deviceName}".`);
    console.log(`Authorized workspace: ${workspacePath}`);
    console.log(`Run 'axes-companion start' to connect.`);
  } catch (err) {
    console.error(`\nPairing failed: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}

async function handleStart(): Promise<void> {
  const creds = loadVaultCredentials();
  if (!creds) {
    console.error("Error: No paired credentials found in secure vault.");
    console.error("Please run: axes-companion pair <credential>");
    process.exit(1);
  }

  const client = new CompanionClient(creds);

  process.on("SIGINT", () => {
    client.stop();
    process.exit(0);
  });
  process.on("SIGTERM", () => {
    client.stop();
    process.exit(0);
  });

  await client.start();
}

function handleStatus(): void {
  const creds = loadVaultCredentials();
  if (!creds) {
    console.log("Status: NOT PAIRED. No credentials stored in secure vault.");
    return;
  }

  console.log(`
Axes Agent Companion Status:
  Device ID:       ${creds.deviceId}
  Device Name:     ${creds.deviceName}
  Store ID:        ${creds.storeId}
  Workspace Path:  ${creds.workspacePath}
  Control Plane:   ${creds.serverUrl}
  Vault Storage:   Protected by OS Secure Vault
`);
}

function handleUnpair(): void {
  clearVaultCredentials();
  console.log("Credentials cleared from OS vault. Device unpaired.");
}

async function main() {
  switch (command) {
    case "pair":
      await handlePair();
      break;
    case "start":
      await handleStart();
      break;
    case "status":
      handleStatus();
      break;
    case "unpair":
      handleUnpair();
      break;
    case "help":
    default:
      printHelp();
      break;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
