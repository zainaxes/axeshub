"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.saveVaultCredentials = saveVaultCredentials;
exports.loadVaultCredentials = loadVaultCredentials;
exports.clearVaultCredentials = clearVaultCredentials;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const os_1 = __importDefault(require("os"));
const crypto_1 = __importDefault(require("crypto"));
const child_process_1 = require("child_process");
function getVaultDir() {
    const base = process.platform === "win32"
        ? process.env.LOCALAPPDATA || path_1.default.join(os_1.default.homedir(), "AppData", "Local")
        : process.platform === "darwin"
            ? path_1.default.join(os_1.default.homedir(), "Library", "Application Support")
            : process.env.XDG_DATA_HOME || path_1.default.join(os_1.default.homedir(), ".local", "share");
    const dir = path_1.default.join(base, "AxesAgentCompanion");
    if (!fs_1.default.existsSync(dir)) {
        fs_1.default.mkdirSync(dir, { recursive: true, mode: 0o700 });
    }
    return dir;
}
function getVaultFilePath() {
    return path_1.default.join(getVaultDir(), "vault.dat");
}
/**
 * Windows DPAPI encryption via PowerShell
 */
function protectWindows(data) {
    const b64 = data.toString("base64");
    const script = `
$bytes = [Convert]::FromBase64String('${b64}');
$protected = [System.Security.Cryptography.ProtectedData]::Protect($bytes, $null, [System.Security.Cryptography.DataProtectionScope]::CurrentUser);
[Convert]::ToBase64String($protected);
`;
    const out = (0, child_process_1.execFileSync)("powershell.exe", ["-NoProfile", "-Command", script], {
        encoding: "utf8",
        windowsHide: true,
    });
    return Buffer.from(out.trim(), "base64");
}
function unprotectWindows(data) {
    const b64 = data.toString("base64");
    const script = `
$bytes = [Convert]::FromBase64String('${b64}');
$unprotected = [System.Security.Cryptography.ProtectedData]::Unprotect($bytes, $null, [System.Security.Cryptography.DataProtectionScope]::CurrentUser);
[Convert]::ToBase64String($unprotected);
`;
    const out = (0, child_process_1.execFileSync)("powershell.exe", ["-NoProfile", "-Command", script], {
        encoding: "utf8",
        windowsHide: true,
    });
    return Buffer.from(out.trim(), "base64");
}
/**
 * Fallback AES-256-GCM machine-bound derivation for platforms without native DPAPI
 */
function getFallbackMachineKey() {
    const machineId = `${os_1.default.hostname()}::${os_1.default.userInfo().username}::${os_1.default.platform()}`;
    return crypto_1.default.scryptSync(machineId, "axeshub-companion-salt", 32);
}
function encryptFallback(data) {
    const key = getFallbackMachineKey();
    const iv = crypto_1.default.randomBytes(12);
    const cipher = crypto_1.default.createCipheriv("aes-256-gcm", key, iv);
    const enc = Buffer.concat([cipher.update(data), cipher.final()]);
    const tag = cipher.getAuthTag();
    return Buffer.concat([iv, tag, enc]);
}
function decryptFallback(data) {
    const key = getFallbackMachineKey();
    const iv = data.subarray(0, 12);
    const tag = data.subarray(12, 28);
    const enc = data.subarray(28);
    const decipher = crypto_1.default.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]);
}
function saveVaultCredentials(creds) {
    const jsonStr = JSON.stringify(creds);
    const plainBuf = Buffer.from(jsonStr, "utf8");
    let encrypted;
    if (process.platform === "win32") {
        try {
            encrypted = protectWindows(plainBuf);
        }
        catch {
            encrypted = encryptFallback(plainBuf);
        }
    }
    else {
        encrypted = encryptFallback(plainBuf);
    }
    const filePath = getVaultFilePath();
    fs_1.default.writeFileSync(filePath, encrypted, { mode: 0o600 });
}
function loadVaultCredentials() {
    const filePath = getVaultFilePath();
    if (!fs_1.default.existsSync(filePath))
        return null;
    try {
        const raw = fs_1.default.readFileSync(filePath);
        let decrypted;
        if (process.platform === "win32") {
            try {
                decrypted = unprotectWindows(raw);
            }
            catch {
                decrypted = decryptFallback(raw);
            }
        }
        else {
            decrypted = decryptFallback(raw);
        }
        return JSON.parse(decrypted.toString("utf8"));
    }
    catch {
        return null;
    }
}
function clearVaultCredentials() {
    const filePath = getVaultFilePath();
    if (fs_1.default.existsSync(filePath)) {
        try {
            fs_1.default.unlinkSync(filePath);
        }
        catch { }
    }
}
