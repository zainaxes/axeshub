import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  DeleteObjectCommand,
  HeadBucketCommand,
} from "@aws-sdk/client-s3";
import type {
  BackblazeCredentials,
  BackupObject,
  BackupStorageProvider,
  ConnectionTestResult,
} from "../types";
import crypto from "crypto";

export class BackblazeB2Adapter implements BackupStorageProvider {
  public readonly id = "backblaze_b2";
  private client: S3Client;
  private bucket: string;
  private keyId: string;

  constructor(credentials: BackblazeCredentials) {
    this.keyId = credentials.keyId;
    this.bucket = credentials.bucketName.trim();
    const region = (credentials.region || credentials.regionEndpoint || "us-west-004").trim();

    // Prevent SSRF: sanitize and validate endpoint domain strictly
    let endpoint = credentials.endpoint?.trim();
    if (!endpoint) {
      endpoint = `https://s3.${region}.backblazeb2.com`;
    }

    const parsedUrl = new URL(endpoint);
    const isB2Host = parsedUrl.hostname === "backblazeb2.com" || parsedUrl.hostname.endsWith(".backblazeb2.com");
    if (!isB2Host) {
      throw new Error("Invalid Backblaze B2 endpoint. Must be a verified *.backblazeb2.com domain.");
    }

    this.client = new S3Client({
      region,
      endpoint,
      credentials: {
        accessKeyId: credentials.keyId.trim(),
        secretAccessKey: credentials.applicationKey.trim(),
      },
      forcePathStyle: true,
    });
  }

  async testConnection(): Promise<ConnectionTestResult> {
    const timestamp = new Date().toISOString();
    const testKey = `axes-hub-probe/${crypto.randomUUID()}.txt`;
    const probeData = Buffer.from(`Axes Hub Connection Probe ${timestamp}`);

    try {
      // 1. Check bucket access
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));

      // 2. Put test probe object
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: testKey,
          Body: probeData,
          ContentType: "text/plain",
        })
      );

      // 3. Get probe and verify content
      const getRes = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: testKey,
        })
      );
      const downloaded = Buffer.from(await getRes.Body!.transformToByteArray());
      if (!downloaded.equals(probeData)) {
        throw new Error("Probe verification failed: checksum mismatch on downloaded test object.");
      }

      // 4. Clean up probe object
      await this.client.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: testKey,
        })
      );

      const maskedKeyId = `${this.keyId.slice(0, 4)}••••${this.keyId.slice(-4)}`;

      return {
        success: true,
        accountIdentifier: `B2:${this.bucket} (${maskedKeyId})`,
        message: "Backblaze B2 connection verified with read, write, and delete capabilities.",
        testedAt: timestamp,
      };
    } catch (err: any) {
      // Try to clean up if failed mid-way
      try {
        await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: testKey }));
      } catch {}

      const msg = err instanceof Error ? err.message : "Backblaze connection failed";
      throw new Error(`Backblaze B2 Error: ${msg}`);
    }
  }

  async createBackupObject(
    path: string,
    buffer: Buffer
  ): Promise<{ success: boolean; path: string; sizeBytes: number }> {
    const cleanKey = path.replace(/^\/+/, "");
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: cleanKey,
        Body: buffer,
        ContentType: "application/octet-stream",
      })
    );

    return {
      success: true,
      path: cleanKey,
      sizeBytes: buffer.length,
    };
  }

  async downloadBackupObject(path: string): Promise<Buffer> {
    const cleanKey = path.replace(/^\/+/, "");
    const res = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: cleanKey,
      })
    );

    if (!res.Body) {
      throw new Error(`Empty response body for backup object: ${cleanKey}`);
    }

    const bytes = await res.Body.transformToByteArray();
    return Buffer.from(bytes);
  }

  async listBackupObjects(prefix: string): Promise<BackupObject[]> {
    const cleanPrefix = prefix.replace(/^\/+/, "");
    const res = await this.client.send(
      new ListObjectsV2Command({
        Bucket: this.bucket,
        Prefix: cleanPrefix,
      })
    );

    const items = res.Contents || [];
    return items.map((item) => ({
      path: item.Key || "",
      sizeBytes: item.Size || 0,
      lastModified: item.LastModified?.toISOString() || new Date().toISOString(),
    }));
  }

  async deleteBackupObject(path: string): Promise<void> {
    const cleanKey = path.replace(/^\/+/, "");
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: cleanKey,
      })
    );
  }

  async getMeasuredUsageBytes(prefix: string): Promise<number> {
    const objects = await this.listBackupObjects(prefix);
    return objects.reduce((sum, obj) => sum + obj.sizeBytes, 0);
  }
}
