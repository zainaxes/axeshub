"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.startCompanionGuiServer = startCompanionGuiServer;
const node_http_1 = __importDefault(require("node:http"));
const node_https_1 = __importDefault(require("node:https"));
const node_path_1 = __importDefault(require("node:path"));
const node_os_1 = __importDefault(require("node:os"));
const node_url_1 = require("node:url");
const vault_js_1 = require("./vault.js");
const identity_js_1 = require("./identity.js");
const client_js_1 = require("./client.js");
const PORT = 47820;
let activeClient = null;
const currentStatus = {
    paired: false,
    connected: false,
    logs: [],
};
function addLog(msg) {
    const line = `[${new Date().toLocaleTimeString()}] ${msg}`;
    currentStatus.logs.push(line);
    if (currentStatus.logs.length > 100)
        currentStatus.logs.shift();
}
function refreshStatus() {
    const creds = (0, vault_js_1.loadVaultCredentials)();
    if (!creds) {
        currentStatus.paired = false;
        currentStatus.connected = false;
        currentStatus.deviceId = undefined;
        currentStatus.deviceName = undefined;
        currentStatus.serverUrl = undefined;
        currentStatus.workspacePath = undefined;
    }
    else {
        currentStatus.paired = true;
        currentStatus.deviceId = creds.deviceId;
        currentStatus.deviceName = creds.deviceName;
        currentStatus.serverUrl = creds.serverUrl;
        currentStatus.workspacePath = creds.workspacePath;
    }
}
async function startBackgroundClient() {
    const creds = (0, vault_js_1.loadVaultCredentials)();
    if (!creds)
        return;
    if (activeClient) {
        activeClient.stop();
        activeClient = null;
    }
    addLog(`Connecting to ${creds.serverUrl} as "${creds.deviceName}"...`);
    currentStatus.connected = true;
    activeClient = new client_js_1.CompanionClient(creds);
    activeClient.start().catch((err) => {
        currentStatus.connected = false;
        currentStatus.lastError = err?.message || String(err);
        addLog(`Connection error: ${currentStatus.lastError}`);
    });
    addLog("Companion background execution engine started.");
}
async function verifyPairing(params) {
    const url = new node_url_1.URL("/api/agent/devices/verify-pair", params.serverUrl);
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
        const client = url.protocol === "https:" ? node_https_1.default : node_http_1.default;
        const req = client.request(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Content-Length": Buffer.byteLength(payload),
            },
        }, (res) => {
            let body = "";
            res.on("data", (chunk) => (body += chunk));
            res.on("end", () => {
                try {
                    const data = JSON.parse(body);
                    if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300 && data.success && data.session) {
                        resolve(data.session);
                    }
                    else {
                        reject(new Error(data.error || `HTTP ${res.statusCode}: Failed to pair`));
                    }
                }
                catch (e) {
                    reject(new Error(`Invalid server response: ${body}`));
                }
            });
        });
        req.on("error", reject);
        req.write(payload);
        req.end();
    });
}
/**
 * Developer-focused minimal, high-contrast, brand-aligned GUI
 * Palette: #1e3f20, #d6d1dc, #bbb4c4, #c8c2cf, #000000
 */
const HTML_APP = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Axes Agent Companion</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: #c8c2cf;
      color: #000000;
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      height: 100vh;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    header {
      background: #bbb4c4;
      border-bottom: 1px solid rgba(0,0,0,0.15);
      padding: 12px 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      height: 56px;
      flex-shrink: 0;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .logo {
      width: 28px;
      height: 28px;
      border-radius: 8px;
      background: #1e3f20;
      color: #d6d1dc;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 13px;
    }
    .brand-title {
      font-size: 14px;
      font-weight: 600;
      letter-spacing: -0.01em;
      color: #000000;
    }
    .badge {
      font-family: 'JetBrains Mono', monospace;
      font-size: 11px;
      background: rgba(30,63,32,0.12);
      color: #1e3f20;
      border: 1px solid rgba(30,63,32,0.25);
      padding: 2px 7px;
      border-radius: 6px;
      font-weight: 500;
    }
    .header-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .btn-link {
      font-size: 12px;
      font-weight: 600;
      color: #1e3f20;
      text-decoration: none;
      padding: 6px 12px;
      border-radius: 8px;
      background: #d6d1dc;
      border: 1px solid rgba(0,0,0,0.15);
      transition: background 0.15s;
      cursor: pointer;
    }
    .btn-link:hover {
      background: #bbb4c4;
    }

    main {
      flex: 1;
      display: flex;
      overflow: hidden;
      position: relative;
    }

    /* Unpaired Screen: Minimal pairing card */
    #unpairedView {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .pair-card {
      background: #d6d1dc;
      border: 1px solid rgba(0,0,0,0.15);
      border-radius: 16px;
      padding: 28px;
      width: 100%;
      max-width: 440px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.06);
    }
    .pair-card h2 {
      font-size: 16px;
      font-weight: 600;
      margin-bottom: 6px;
    }
    .pair-card p {
      font-size: 12px;
      color: #3d3745;
      margin-bottom: 20px;
      line-height: 1.5;
    }
    .field {
      margin-bottom: 14px;
    }
    .field label {
      display: block;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #1f1c24;
      margin-bottom: 6px;
    }
    .field input {
      width: 100%;
      height: 38px;
      background: #e1dde7;
      border: 1px solid rgba(0,0,0,0.15);
      border-radius: 8px;
      padding: 0 12px;
      font-size: 13px;
      color: #000;
      font-family: inherit;
      outline: none;
    }
    .field input:focus {
      border-color: #1e3f20;
    }
    .field input.mono {
      font-family: 'JetBrains Mono', monospace;
      font-size: 12px;
    }
    .btn-primary {
      width: 100%;
      height: 40px;
      background: #1e3f20;
      color: #e1dde7;
      font-weight: 600;
      font-size: 13px;
      border: none;
      border-radius: 8px;
      cursor: pointer;
      transition: background 0.15s;
      margin-top: 6px;
    }
    .btn-primary:hover {
      background: #162e17;
    }
    .btn-primary:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .settings-hint {
      margin-top: 14px;
      text-align: center;
      font-size: 11px;
      color: #3d3745;
    }
    .settings-hint a {
      color: #1e3f20;
      font-weight: 600;
      text-decoration: underline;
    }

    /* Paired Screen: Native AxesHub Workspace Embedded */
    #pairedView {
      flex: 1;
      display: none;
      flex-direction: column;
      height: 100%;
      width: 100%;
    }
    .agent-iframe {
      width: 100%;
      height: 100%;
      border: none;
      background: #d6d1dc;
    }

    /* Stream Terminal Drawer (Togglable for developers) */
    .stream-drawer {
      height: 130px;
      background: #19171d;
      color: #c1d3c1;
      border-top: 1px solid rgba(0,0,0,0.2);
      display: flex;
      flex-direction: column;
      font-family: 'JetBrains Mono', monospace;
      font-size: 11px;
    }
    .stream-header {
      padding: 6px 14px;
      background: #131215;
      border-bottom: 1px solid rgba(255,255,255,0.06);
      display: flex;
      align-items: center;
      justify-content: space-between;
      color: #8e8896;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .stream-body {
      flex: 1;
      overflow-y: auto;
      padding: 8px 14px;
      line-height: 1.6;
    }
    .log-line {
      margin-bottom: 2px;
      word-break: break-all;
    }
    .dot-online {
      display: inline-block;
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #1e3f20;
      box-shadow: 0 0 6px #1e3f20;
      margin-right: 6px;
    }
  </style>
</head>
<body>
  <header>
    <div class="brand">
      <div class="logo">A</div>
      <div class="brand-title">Axes Agent Companion</div>
      <span class="badge" id="runtimeBadge">Local Engine</span>
    </div>
    <div class="header-actions">
      <span id="connectionStatus" style="font-size: 12px; font-weight: 500; display: flex; items-center;"></span>
      <a href="https://axeshub.zainaxes.com/dashboard/settings/devices" target="_blank" class="btn-link" id="settingsBtn">
        Open Settings
      </a>
      <button class="btn-link" style="color: #801818;" id="unpairBtn" onclick="handleUnpair()" style="display:none;">
        Unpair
      </button>
    </div>
  </header>

  <main>
    <!-- View 1: Unpaired Setup -->
    <div id="unpairedView">
      <div class="pair-card">
        <h2>Pairing Companion</h2>
        <p>Connect this machine to execute local file edits, git commands, and workspace tasks.</p>

        <div class="field">
          <label>Pairing Credential</label>
          <input type="text" id="credentialInput" class="mono" placeholder="Paste axh_pair_... code" />
        </div>

        <div class="field">
          <label>AxesHub Server URL</label>
          <input type="text" id="serverUrlInput" value="https://axeshub.zainaxes.com" />
        </div>

        <div class="field">
          <label>Local Store Workspace Directory</label>
          <input type="text" id="workspaceInput" class="mono" placeholder="C:\\path\\to\\store" />
        </div>

        <button class="btn-primary" id="pairBtn" onclick="handlePair()">
          Connect Device
        </button>

        <div class="settings-hint">
          Need a pairing credential? Generate one in
          <a href="https://axeshub.zainaxes.com/dashboard/settings/devices" target="_blank">Settings → Agent Devices</a>
        </div>
      </div>
    </div>

    <!-- View 2: Paired Workspace (Matches AxesHub Web UI exactly) -->
    <div id="pairedView">
      <iframe id="agentFrame" class="agent-iframe" src="about:blank"></iframe>
      <div class="stream-drawer" id="streamDrawer">
        <div class="stream-header">
          <div><span class="dot-online"></span> Local Task Relay Stream</div>
          <div id="workspaceLabel" style="font-family: inherit;">-</div>
        </div>
        <div class="stream-body" id="logBox">
          <div class="log-line">[System] Companion connected. Waiting for tasks from Axes Agent.</div>
        </div>
      </div>
    </div>
  </main>

  <script>
    let isCurrentlyPaired = false;
    let loadedIframeUrl = "";

    async function loadState() {
      try {
        const res = await fetch("/api/status");
        const data = await res.json();

        const unpairedView = document.getElementById("unpairedView");
        const pairedView = document.getElementById("pairedView");
        const connStatus = document.getElementById("connectionStatus");
        const settingsBtn = document.getElementById("settingsBtn");
        const unpairBtn = document.getElementById("unpairBtn");
        const agentFrame = document.getElementById("agentFrame");
        const workspaceLabel = document.getElementById("workspaceLabel");

        if (data.paired) {
          isCurrentlyPaired = true;
          unpairedView.style.display = "none";
          pairedView.style.display = "flex";
          unpairBtn.style.display = "inline-flex";
          
          if (settingsBtn) {
            settingsBtn.href = (data.serverUrl || "https://axeshub.zainaxes.com") + "/dashboard/settings/devices";
          }

          connStatus.innerHTML = '<span class="dot-online"></span><span style="color:#1e3f20; font-weight:600;">Connected</span>';
          workspaceLabel.innerText = data.workspacePath || "-";

          // Load Axes Agent Chat UI inside iframe with exact same web interface
          const targetUrl = (data.serverUrl || "https://axeshub.zainaxes.com") + "/dashboard/axes-agent";
          if (loadedIframeUrl !== targetUrl) {
            loadedIframeUrl = targetUrl;
            agentFrame.src = targetUrl;
          }
        } else {
          isCurrentlyPaired = false;
          unpairedView.style.display = "flex";
          pairedView.style.display = "none";
          unpairBtn.style.display = "none";
          connStatus.innerHTML = '<span style="color:#6d7175;">Not Connected</span>';
        }

        const logBox = document.getElementById("logBox");
        if (data.logs && data.logs.length > 0) {
          logBox.innerHTML = data.logs.map(l => '<div class="log-line">' + l + '</div>').join("");
          logBox.scrollTop = logBox.scrollHeight;
        }
      } catch (err) {}
    }

    async function handlePair() {
      const code = document.getElementById("credentialInput").value.trim();
      const serverUrl = document.getElementById("serverUrlInput").value.trim();
      const workspace = document.getElementById("workspaceInput").value.trim() || ".";

      if (!code) return alert("Please enter the pairing credential from AxesHub.");

      const btn = document.getElementById("pairBtn");
      btn.innerText = "Authorizing...";
      btn.disabled = true;

      try {
        const res = await fetch("/api/pair", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, serverUrl, workspace, deviceName: "Local-Workstation" })
        });
        const d = await res.json();
        if (d.success) {
          loadState();
        } else {
          alert("Pairing failed: " + (d.error || "Invalid code"));
        }
      } catch (e) {
        alert("Error connecting: " + e.message);
      } finally {
        btn.innerText = "Connect Device";
        btn.disabled = false;
      }
    }

    async function handleUnpair() {
      if (!confirm("Are you sure you want to disconnect this computer from AxesHub?")) return;
      await fetch("/api/unpair", { method: "POST" });
      loadedIframeUrl = "";
      loadState();
    }

    setInterval(loadState, 3000);
    loadState();
  </script>
</body>
</html>
`;
function startCompanionGuiServer(onReady) {
    refreshStatus();
    const server = node_http_1.default.createServer(async (req, res) => {
        const url = new node_url_1.URL(req.url || "/", `http://${req.headers.host}`);
        if (url.pathname === "/") {
            res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
            res.end(HTML_APP);
            return;
        }
        if (url.pathname === "/api/status") {
            refreshStatus();
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify(currentStatus));
            return;
        }
        if (url.pathname === "/api/pair" && req.method === "POST") {
            let body = "";
            req.on("data", (c) => (body += c));
            req.on("end", async () => {
                try {
                    const { code, serverUrl, workspace, deviceName } = JSON.parse(body);
                    const keyPair = (0, identity_js_1.generateDeviceKeyPair)();
                    addLog(`Exchanging credentials with ${serverUrl}...`);
                    const result = await verifyPairing({
                        serverUrl,
                        rawCredential: code,
                        deviceName: deviceName || node_os_1.default.hostname(),
                        publicKey: keyPair.publicKeyPem,
                    });
                    const creds = {
                        deviceId: result.deviceId,
                        deviceName: result.deviceName,
                        storeId: result.storeId,
                        accessToken: result.accessToken,
                        refreshToken: result.refreshToken,
                        privateKey: keyPair.privateKeyPem,
                        publicKey: keyPair.publicKeyPem,
                        workspacePath: node_path_1.default.resolve(workspace || process.cwd()),
                        serverUrl: serverUrl.replace(/\/+$/, ""),
                    };
                    (0, vault_js_1.saveVaultCredentials)(creds);
                    addLog(`Device successfully paired! Registered ID: ${result.deviceId}`);
                    refreshStatus();
                    await startBackgroundClient();
                    res.writeHead(200, { "Content-Type": "application/json" });
                    res.end(JSON.stringify({ success: true, device: result }));
                }
                catch (err) {
                    res.writeHead(500, { "Content-Type": "application/json" });
                    res.end(JSON.stringify({ success: false, error: err.message }));
                }
            });
            return;
        }
        if (url.pathname === "/api/reconnect" && req.method === "POST") {
            await startBackgroundClient();
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: true }));
            return;
        }
        if (url.pathname === "/api/unpair" && req.method === "POST") {
            if (activeClient) {
                activeClient.stop();
                activeClient = null;
            }
            (0, vault_js_1.clearVaultCredentials)();
            refreshStatus();
            addLog("Device credentials cleared from vault.");
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: true }));
            return;
        }
        res.writeHead(404);
        res.end();
    });
    server.listen(PORT, "127.0.0.1", () => {
        addLog(`Axes Agent Desktop Companion GUI started on http://127.0.0.1:${PORT}`);
        if (currentStatus.paired) {
            startBackgroundClient();
        }
        if (onReady)
            onReady(PORT);
    });
}
