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
                    if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300 && data.success) {
                        resolve(data);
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
const HTML_APP = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Axes Agent Companion</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    body { background: #131215; color: #e1dde7; display: flex; flex-direction: column; height: 100vh; overflow: hidden; }
    header { background: #1b191f; border-bottom: 1px solid rgba(255,255,255,0.08); padding: 14px 24px; display: flex; align-items: center; justify-content: space-between; }
    .brand { display: flex; align-items: center; gap: 10px; }
    .logo { width: 28px; height: 28px; border-radius: 8px; background: #1e3f20; color: #87a987; display: flex; align-items: center; justify-content: center; font-weight: bold; border: 1px solid #87a987; font-size: 14px; }
    .brand h1 { font-size: 15px; font-weight: 600; color: #fff; letter-spacing: -0.01em; }
    .brand span { font-size: 11px; background: rgba(135,169,135,0.15); color: #87a987; border: 1px solid rgba(135,169,135,0.3); padding: 2px 8px; border-radius: 12px; font-family: monospace; }
    
    main { flex: 1; display: grid; grid-template-columns: 340px 1fr; overflow: hidden; }
    .sidebar { background: #17151b; border-right: 1px solid rgba(255,255,255,0.08); padding: 20px; display: flex; flex-direction: column; gap: 16px; overflow-y: auto; }
    .content { padding: 24px; display: flex; flex-direction: column; gap: 20px; overflow-y: auto; }
    
    .card { background: #1f1d24; border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 16px; }
    .card h2 { font-size: 13px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: #a59cb0; margin-bottom: 12px; }
    
    .status-badge { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; padding: 6px 12px; border-radius: 20px; }
    .status-online { background: rgba(30,63,32,0.4); border: 1px solid #87a987; color: #87a987; }
    .status-offline { background: rgba(220,38,38,0.15); border: 1px solid rgba(220,38,38,0.3); color: #f87171; }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: currentColor; }
    
    label { font-size: 11px; font-weight: 500; color: #bbb4c4; display: block; margin-bottom: 6px; }
    input { width: 100%; background: #131215; border: 1px solid rgba(255,255,255,0.15); border-radius: 8px; padding: 10px 12px; color: #fff; font-size: 13px; outline: none; margin-bottom: 12px; transition: border-color 0.2s; }
    input:focus { border-color: #87a987; }
    
    button { background: #1e3f20; color: #e1dde7; border: 1px solid #87a987; border-radius: 8px; padding: 10px 16px; font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.2s; width: 100%; }
    button:hover { background: #28542b; }
    button.secondary { background: rgba(255,255,255,0.05); border-color: rgba(255,255,255,0.12); color: #bbb4c4; margin-top: 8px; }
    button.secondary:hover { background: rgba(255,255,255,0.08); color: #fff; }
    button.danger { background: rgba(220,38,38,0.15); border-color: rgba(220,38,38,0.4); color: #f87171; margin-top: 8px; }
    button.danger:hover { background: rgba(220,38,38,0.25); }

    .kv { display: flex; justify-content: space-between; font-size: 12px; padding: 6px 0; border-bottom: 1px solid rgba(255,255,255,0.05); }
    .kv span:first-child { color: #8e8896; }
    .kv span:last-child { color: #e1dde7; font-family: monospace; max-width: 180px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

    .logbox { flex: 1; background: #0c0b0e; border: 1px solid rgba(255,255,255,0.08); border-radius: 10px; padding: 14px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: #c1d3c1; overflow-y: auto; min-height: 220px; line-height: 1.6; }
    .log-line { margin-bottom: 4px; word-break: break-all; }
  </style>
</head>
<body>
  <header>
    <div class="brand">
      <div class="logo">A</div>
      <div>
        <h1>Axes Agent Desktop Companion</h1>
      </div>
      <span>v1.0.0 Local Runtime</span>
    </div>
    <div id="statusPill"></div>
  </header>

  <main>
    <div class="sidebar">
      <div class="card" id="pairCard">
        <h2>Pairing & Authorization</h2>
        <div id="pairForm">
          <label>Pairing Credential Code</label>
          <input type="text" id="credentialInput" placeholder="Paste axh_pair_... code" />
          
          <label>AxesHub Server URL</label>
          <input type="text" id="serverUrlInput" value="https://axeshub.zainaxes.com" />

          <label>Local Repository Workspace</label>
          <input type="text" id="workspaceInput" placeholder="C:\\path\\to\\your\\store" />

          <label>Device Name</label>
          <input type="text" id="deviceNameInput" value="My-Workstation" />

          <button onclick="handlePair()" id="pairBtn">Pair with AxesHub</button>
        </div>

        <div id="pairedDetails" style="display:none;">
          <div class="kv"><span>Device Name</span><span id="dName">-</span></div>
          <div class="kv"><span>Device ID</span><span id="dId">-</span></div>
          <div class="kv"><span>Server</span><span id="dServer">-</span></div>
          <div class="kv"><span>Workspace</span><span id="dPath">-</span></div>
          <button class="secondary" onclick="handleReconnect()">Reconnect</button>
          <button class="danger" onclick="handleUnpair()">Disconnect & Unpair</button>
        </div>
      </div>

      <div class="card">
        <h2>Security & Vault</h2>
        <div class="kv"><span>Key Storage</span><span>Windows DPAPI</span></div>
        <div class="kv"><span>Crypto Suite</span><span>Ed25519 PoP</span></div>
        <div class="kv"><span>Process Jail</span><span>Path Strict</span></div>
        <div class="kv"><span>Token Scrub</span><span>Active</span></div>
      </div>
    </div>

    <div class="content">
      <div class="card" style="flex:1; display:flex; flex-direction:column;">
        <h2>Local Execution Stream</h2>
        <div class="logbox" id="logBox">
          <div class="log-line">Waiting for connection...</div>
        </div>
      </div>
    </div>
  </main>

  <script>
    async function loadState() {
      try {
        const res = await fetch("/api/status");
        const data = await res.json();
        
        const pill = document.getElementById("statusPill");
        if (data.connected) {
          pill.innerHTML = '<div class="status-badge status-online"><span class="dot"></span> Online & Executing</div>';
        } else if (data.paired) {
          pill.innerHTML = '<div class="status-badge status-online" style="opacity:0.8;"><span class="dot"></span> Paired (Idle)</div>';
        } else {
          pill.innerHTML = '<div class="status-badge status-offline"><span class="dot"></span> Not Paired</div>';
        }

        const pairForm = document.getElementById("pairForm");
        const pairedDetails = document.getElementById("pairedDetails");

        if (data.paired) {
          pairForm.style.display = "none";
          pairedDetails.style.display = "block";
          document.getElementById("dName").innerText = data.deviceName || "-";
          document.getElementById("dId").innerText = (data.deviceId || "-").slice(0, 16) + "...";
          document.getElementById("dServer").innerText = data.serverUrl || "-";
          document.getElementById("dPath").innerText = data.workspacePath || "-";
        } else {
          pairForm.style.display = "block";
          pairedDetails.style.display = "none";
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
      const workspace = document.getElementById("workspaceInput").value.trim();
      const deviceName = document.getElementById("deviceNameInput").value.trim();

      if (!code) return alert("Please enter the pairing code from AxesHub.");
      if (!workspace) return alert("Please enter your local workspace directory path.");

      const btn = document.getElementById("pairBtn");
      btn.innerText = "Pairing...";
      btn.disabled = true;

      try {
        const res = await fetch("/api/pair", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, serverUrl, workspace, deviceName })
        });
        const d = await res.json();
        if (d.success) {
          loadState();
        } else {
          alert("Pairing failed: " + d.error);
        }
      } catch (e) {
        alert("Error connecting: " + e.message);
      } finally {
        btn.innerText = "Pair with AxesHub";
        btn.disabled = false;
      }
    }

    async function handleReconnect() {
      await fetch("/api/reconnect", { method: "POST" });
      loadState();
    }

    async function handleUnpair() {
      if (!confirm("Are you sure you want to unpair this computer?")) return;
      await fetch("/api/unpair", { method: "POST" });
      loadState();
    }

    setInterval(loadState, 2000);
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
                        workspacePath: node_path_1.default.resolve(workspace),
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
