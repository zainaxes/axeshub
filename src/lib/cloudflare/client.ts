import fs from "fs";
import path from "path";

export function getCloudflareApiToken(): string | null {
  // 1. Direct env variable if set
  if (process.env.CLOUDFLARE_API_TOKEN) {
    return process.env.CLOUDFLARE_API_TOKEN;
  }

  // 2. Read from default Wrangler config if running in local environment
  try {
    const appData = process.env.APPDATA || "";
    const home = process.env.USERPROFILE || process.env.HOME || "";
    const possiblePaths = [
      path.join(appData, "xdg.config", ".wrangler", "config", "default.toml"),
      path.join(home, ".config", ".wrangler", "config", "default.toml"),
      path.join(home, ".wrangler", "config", "default.toml"),
    ];

    for (const configPath of possiblePaths) {
      if (fs.existsSync(configPath)) {
        const content = fs.readFileSync(configPath, "utf-8");
        const match = content.match(/oauth_token\s*=\s*"([^"]+)"/);
        if (match && match[1]) {
          return match[1];
        }
      }
    }
  } catch (err) {
    console.warn("Unable to extract Cloudflare OAuth token from Wrangler config:", err);
  }

  return null;
}

export const CLOUDFLARE_ACCOUNT_ID =
  process.env.CLOUDFLARE_ACCOUNT_ID || "56b5446af14182b586e44980f64546db";
export const CLOUDFLARE_ZONE_ID =
  process.env.CLOUDFLARE_ZONE_ID || "802197cabb4741c4f6b235329d8bfd8e";
export const CLOUDFLARE_WORKER_SERVICE =
  process.env.CLOUDFLARE_WORKER_SERVICE || "axes-hub";
export const BASE_STORE_DOMAIN =
  process.env.NEXT_PUBLIC_STORE_BASE_DOMAIN || "zainaxes.com";
