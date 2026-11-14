import fs from "fs";
import path from "path";
import os from "os";
import crypto from "crypto";
import { execFileSync } from "child_process";

export interface StoredCredentials {
  deviceId: string;
  deviceName: string;
  storeId: string;
  accessToken: string;
  refreshToken: string;
  privateKey: string;
  publicKey: string;
  workspacePath: string;
  serverUrl: string;
}

function getVaultDir(): string {
  const base =
    process.platform === "win32"
      ? process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local")
      : process.platform === "darwin"
        ? path.join(os.homedir(), "Library", "Application Support")
        : process.env.XDG_DATA_HOME || path.join(os.homedir(), ".local", "share");

  const dir = path.join(base, "AxesAgentCompanion");
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
  return dir;
}

function getVaultFilePath(): string {
  return path.join(getVaultDir(), "vault.dat");
}

/**
 * Windows DPAPI encryption via PowerShell
 */
function protectWindows(data: Buffer): Buffer {
  const b64 = data.toString("base64");
  const script = `
$bytes = [Convert]::FromBase64String('${b64}');
$protected = [System.Security.Cryptography.ProtectedData]::Protect($bytes, $null, [System.Security.Cryptography.DataProtectionScope]::CurrentUser);
[Convert]::ToBase64String($protected);
`;
  const out = execFileSync("powershell.exe", ["-NoProfile", "-Command", script], {
    encoding: "utf8",
    windowsHide: true,
  });
  return Buffer.from(out.trim(), "base64");
}

function unprotectWindows(data: Buffer): Buffer {
  const b64 = data.toString("base64");
  const script = `
$bytes = [Convert]::FromBase64String('${b64}');
$unprotected = [System.Security.Cryptography.ProtectedData]::Unprotect($bytes, $null, [System.Security.Cryptography.DataProtectionScope]::CurrentUser);
[Convert]::ToBase64String($unprotected);
`;
  const out = execFileSync("powershell.exe", ["-NoProfile", "-Command", script], {
    encoding: "utf8",
    windowsHide: true,
  });
  return Buffer.from(out.trim(), "base64");
}

/**
 * Fallback AES-256-GCM machine-bound derivation for platforms without native DPAPI
 */
function getFallbackMachineKey(): Buffer {
  const machineId = `${os.hostname()}::${os.userInfo().username}::${os.platform()}`;
  return crypto.scryptSync(machineId, "axeshub-companion-salt", 32);
}

function encryptFallback(data: Buffer): Buffer {
  const key = getFallbackMachineKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(data), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]);
}

function decryptFallback(data: Buffer): Buffer {
  const key = getFallbackMachineKey();
  const iv = data.subarray(0, 12);
  const tag = data.subarray(12, 28);
  const enc = data.subarray(28);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(enc), decipher.final()]);
}

export function saveVaultCredentials(creds: StoredCredentials): void {
  const jsonStr = JSON.stringify(creds);
  const plainBuf = Buffer.from(jsonStr, "utf8");

  let encrypted: Buffer;
  if (process.platform === "win32") {
    try {
      encrypted = protectWindows(plainBuf);
    } catch {
      encrypted = encryptFallback(plainBuf);
    }
  } else {
    encrypted = encryptFallback(plainBuf);
  }

  const filePath = getVaultFilePath();
  fs.writeFileSync(filePath, encrypted, { mode: 0o600 });
}

export function loadVaultCredentials(): StoredCredentials | null {
  const filePath = getVaultFilePath();
  if (!fs.existsSync(filePath)) return null;

  try {
    const raw = fs.readFileSync(filePath);
    let decrypted: Buffer;
    if (process.platform === "win32") {
      try {
        decrypted = unprotectWindows(raw);
      } catch {
        decrypted = decryptFallback(raw);
      }
    } else {
      decrypted = decryptFallback(raw);
    }

    return JSON.parse(decrypted.toString("utf8")) as StoredCredentials;
  } catch {
    return null;
  }
}

export function clearVaultCredentials(): void {
  const filePath = getVaultFilePath();
  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch {}
  }
}
