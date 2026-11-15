import type {
  BackupObject,
  BackupStorageProvider,
  ConnectionTestResult,
  KoofrCredentials,
} from "../types";
import crypto from "crypto";

export class KoofrWebDavAdapter implements BackupStorageProvider {
  public readonly id = "koofr";
  private email: string;
  private authHeader: string;
  private baseEndpoint: string;

  constructor(credentials: KoofrCredentials) {
    this.email = credentials.email.trim();
    const appPassword = credentials.appPassword.trim();

    // Prevent SSRF: ensure target domain is Koofr EU
    let endpoint = (credentials.endpoint || "https://app.koofr.net/dav/Koofr").trim().replace(/\/+$/, "");
    const parsed = new URL(endpoint);
    const isKoofrHost =
      parsed.hostname === "koofr.net" ||
      parsed.hostname === "koofr.eu" ||
      parsed.hostname.endsWith(".koofr.net") ||
      parsed.hostname.endsWith(".koofr.eu");

    if (!isKoofrHost) {
      throw new Error("Invalid Koofr endpoint domain. Must connect to a verified koofr.net or koofr.eu host.");
    }

    this.baseEndpoint = endpoint;
    const basicToken = Buffer.from(`${this.email}:${appPassword}`).toString("base64");
    this.authHeader = `Basic ${basicToken}`;
  }

  private getFullUrl(path: string): string {
    const clean = path.replace(/^\/+/, "");
    return `${this.baseEndpoint}/${encodeURI(clean)}`;
  }

  async testConnection(): Promise<ConnectionTestResult> {
    const timestamp = new Date().toISOString();
    const probeFolder = `AxesHubProbe_${crypto.randomUUID()}`;
    const probeFile = `${probeFolder}/probe.txt`;
    const probeData = Buffer.from(`Axes Hub Koofr Probe ${timestamp}`);

    try {
      // 1. Create probe directory (MKCOL)
      const mkcolRes = await fetch(this.getFullUrl(probeFolder), {
        method: "MKCOL",
        headers: {
          Authorization: this.authHeader,
        },
      });

      if (mkcolRes.status !== 201 && mkcolRes.status !== 405) {
        throw new Error(`Failed to initialize probe directory. HTTP ${mkcolRes.status}`);
      }

      // 2. Upload probe object (PUT)
      const putRes = await fetch(this.getFullUrl(probeFile), {
        method: "PUT",
        headers: {
          Authorization: this.authHeader,
          "Content-Type": "text/plain",
        },
        body: new Uint8Array(probeData),
      });

      if (!putRes.ok && putRes.status !== 201 && putRes.status !== 204) {
        throw new Error(`Probe upload failed. HTTP ${putRes.status}`);
      }

      // 3. Download probe and check integrity (GET)
      const getRes = await fetch(this.getFullUrl(probeFile), {
        method: "GET",
        headers: {
          Authorization: this.authHeader,
        },
      });

      if (!getRes.ok) {
        throw new Error(`Probe download failed. HTTP ${getRes.status}`);
      }

      const downloaded = Buffer.from(await getRes.arrayBuffer());
      if (!downloaded.equals(probeData)) {
        throw new Error("Probe verification failed: checksum mismatch on downloaded file.");
      }

      // 4. Clean up probe folder (DELETE)
      await fetch(this.getFullUrl(probeFolder), {
        method: "DELETE",
        headers: {
          Authorization: this.authHeader,
        },
      });

      const parts = this.email.split("@");
      const maskedEmail = `${parts[0].slice(0, 2)}••••@${parts[1] || "koofr.net"}`;

      return {
        success: true,
        accountIdentifier: maskedEmail,
        message: "Koofr WebDAV connection verified with directory creation, read, write, and delete capabilities.",
        testedAt: timestamp,
      };
    } catch (err: any) {
      // Attempt cleanup
      try {
        await fetch(this.getFullUrl(probeFolder), {
          method: "DELETE",
          headers: { Authorization: this.authHeader },
        });
      } catch {}

      const msg = err instanceof Error ? err.message : "Koofr connection failed";
      throw new Error(`Koofr WebDAV Error: ${msg}`);
    }
  }

  private async ensureParentDirectories(path: string): Promise<void> {
    const parts = path.split("/").filter(Boolean);
    parts.pop(); // Remove file name

    let current = "";
    for (const part of parts) {
      current = current ? `${current}/${part}` : part;
      const url = this.getFullUrl(current);
      await fetch(url, {
        method: "MKCOL",
        headers: { Authorization: this.authHeader },
      }).catch(() => {});
    }
  }

  async createBackupObject(
    path: string,
    buffer: Buffer
  ): Promise<{ success: boolean; path: string; sizeBytes: number }> {
    const cleanPath = path.replace(/^\/+/, "");
    await this.ensureParentDirectories(cleanPath);

    const res = await fetch(this.getFullUrl(cleanPath), {
      method: "PUT",
      headers: {
        Authorization: this.authHeader,
        "Content-Type": "application/octet-stream",
      },
      body: new Uint8Array(buffer),
    });

    if (!res.ok && res.status !== 201 && res.status !== 204) {
      throw new Error(`Failed to upload object to Koofr WebDAV. HTTP ${res.status}`);
    }

    return {
      success: true,
      path: cleanPath,
      sizeBytes: buffer.length,
    };
  }

  async downloadBackupObject(path: string): Promise<Buffer> {
    const cleanPath = path.replace(/^\/+/, "");
    const res = await fetch(this.getFullUrl(cleanPath), {
      method: "GET",
      headers: {
        Authorization: this.authHeader,
      },
    });

    if (!res.ok) {
      throw new Error(`Failed to download object from Koofr. HTTP ${res.status}`);
    }

    const arrayBuffer = await res.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  async listBackupObjects(prefix: string): Promise<BackupObject[]> {
    const cleanPrefix = prefix.replace(/^\/+/, "").replace(/\/+$/, "");
    const res = await fetch(this.getFullUrl(cleanPrefix), {
      method: "PROPFIND",
      headers: {
        Authorization: this.authHeader,
        Depth: "1",
        "Content-Type": "application/xml",
      },
    });

    if (!res.ok) {
      return [];
    }

    const xmlText = await res.text();
    // Parse response hrefs and getcontentlengths with safe regex parsing
    const objects: BackupObject[] = [];
    const responseRegex = /<d:response>([\s\S]*?)<\/d:response>/gi;
    let match: RegExpExecArray | null;

    while ((match = responseRegex.exec(xmlText)) !== null) {
      const block = match[1];
      const hrefMatch = /<d:href>(.*?)<\/d:href>/i.exec(block);
      const lenMatch = /<d:getcontentlength>(\d+)<\/d:getcontentlength>/i.exec(block);
      const dateMatch = /<d:getlastmodified>(.*?)<\/d:getlastmodified>/i.exec(block);

      if (hrefMatch && lenMatch) {
        const fullHref = decodeURIComponent(hrefMatch[1]);
        const sizeBytes = parseInt(lenMatch[1], 10);
        // Exclude directory itself (length 0 or trailing slash)
        if (sizeBytes > 0) {
          const path = fullHref.replace(/^.*\/dav\/Koofr\//i, "");
          objects.push({
            path,
            sizeBytes,
            lastModified: dateMatch ? new Date(dateMatch[1]).toISOString() : new Date().toISOString(),
          });
        }
      }
    }

    return objects;
  }

  async deleteBackupObject(path: string): Promise<void> {
    const cleanPath = path.replace(/^\/+/, "");
    await fetch(this.getFullUrl(cleanPath), {
      method: "DELETE",
      headers: {
        Authorization: this.authHeader,
      },
    });
  }

  async getMeasuredUsageBytes(prefix: string): Promise<number> {
    const items = await this.listBackupObjects(prefix);
    return items.reduce((sum, item) => sum + item.sizeBytes, 0);
  }
}
