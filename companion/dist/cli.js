#!/usr/bin/env node
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const os_1 = __importDefault(require("os"));
const http_1 = __importDefault(require("http"));
const https_1 = __importDefault(require("https"));
const url_1 = require("url");
const identity_1 = require("./identity");
const vault_1 = require("./vault");
const client_1 = require("./client");
const args = process.argv.slice(2);
const command = args[0] || "help";
function printHelp() {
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
async function verifyPairing(params) {
    const url = new url_1.URL("/api/agent/devices/verify-pair", params.serverUrl);
    const platform = process.platform === "win32"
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
        const client = url.protocol === "https:" ? https_1.default : http_1.default;
        const req = client.request(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Content-Length": Buffer.byteLength(payload),
            },
            timeout: 15_000,
        }, (res) => {
            let data = "";
            res.on("data", (c) => (data += c));
            res.on("end", () => {
                try {
                    const parsed = JSON.parse(data);
                    if (parsed.success && parsed.session) {
                        resolve(parsed.session);
                    }
                    else {
                        reject(new Error(parsed.error || "Pairing verification failed."));
                    }
                }
                catch {
                    reject(new Error(`Server returned invalid response: ${data.slice(0, 100)}`));
                }
            });
        });
        req.on("error", reject);
        req.write(payload);
        req.end();
    });
}
async function handlePair() {
    const rawCredential = args[1];
    if (!rawCredential) {
        console.error("Error: Missing pairing credential. Generate one in AxesHub under Developer Settings → Agent Devices.");
        process.exit(1);
    }
    const serverUrl = args[2] || process.env.AXESHUB_URL || "http://localhost:3000";
    const workspacePath = path_1.default.resolve(args[3] || process.cwd());
    const deviceName = args[4] || os_1.default.hostname() || "My Computer";
    if (!fs_1.default.existsSync(workspacePath)) {
        console.error(`Error: Workspace path does not exist: ${workspacePath}`);
        process.exit(1);
    }
    console.log(`[1/3] Generating asymmetric Ed25519 device key pair...`);
    const keys = (0, identity_1.generateDeviceKeyPair)();
    console.log(`[2/3] Verifying pairing with AxesHub at ${serverUrl}...`);
    try {
        const session = await verifyPairing({
            serverUrl,
            rawCredential,
            deviceName,
            publicKey: keys.publicKeyPem,
        });
        console.log(`[3/3] Storing credentials in native OS secure vault...`);
        const creds = {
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
        (0, vault_1.saveVaultCredentials)(creds);
        console.log(`\nSuccess! Paired with store "${session.storeId}" on device "${session.deviceName}".`);
        console.log(`Authorized workspace: ${workspacePath}`);
        console.log(`Run 'axes-companion start' to connect.`);
    }
    catch (err) {
        console.error(`\nPairing failed: ${err instanceof Error ? err.message : String(err)}`);
        process.exit(1);
    }
}
async function handleStart() {
    const creds = (0, vault_1.loadVaultCredentials)();
    if (!creds) {
        console.error("Error: No paired credentials found in secure vault.");
        console.error("Please run: axes-companion pair <credential>");
        process.exit(1);
    }
    const client = new client_1.CompanionClient(creds);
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
function handleStatus() {
    const creds = (0, vault_1.loadVaultCredentials)();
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
function handleUnpair() {
    (0, vault_1.clearVaultCredentials)();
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
