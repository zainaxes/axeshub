import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
} from "@aws-sdk/client-s3";

const accountId = process.env.R2_ACCOUNT_ID;
const accessKeyId = process.env.R2_ACCESS_KEY_ID;
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
const bucketName = process.env.R2_BUCKET_NAME;
const publicUrl = process.env.NEXT_PUBLIC_R2_PUBLIC_URL?.replace(/\/$/, "");

export function isR2Configured(): boolean {
  return Boolean(accountId && accessKeyId && secretAccessKey && bucketName);
}

let s3ClientInstance: S3Client | null = null;

export function getR2Client(): S3Client {
  if (!s3ClientInstance) {
    if (!isR2Configured()) {
      throw new Error("Cloudflare R2 credentials are not configured in environment variables.");
    }
    s3ClientInstance = new S3Client({
      region: "auto",
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: accessKeyId!,
        secretAccessKey: secretAccessKey!,
      },
    });
  }
  return s3ClientInstance;
}

export async function uploadToR2(
  buffer: Buffer,
  storageKey: string,
  contentType: string = "image/webp"
): Promise<{ success: boolean; url: string; error?: string }> {
  try {
    const client = getR2Client();
    await client.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: storageKey,
        Body: buffer,
        ContentType: contentType,
        CacheControl: "public, max-age=31536000, immutable",
      })
    );

    const url = getR2PublicUrl(storageKey);
    return { success: true, url };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to upload to Cloudflare R2";
    console.error("Cloudflare R2 upload error:", err);
    return { success: false, url: "", error: message };
  }
}

export async function deleteFromR2(storageKey: string): Promise<{ success: boolean; error?: string }> {
  try {
    const client = getR2Client();
    await client.send(
      new DeleteObjectCommand({
        Bucket: bucketName,
        Key: storageKey,
      })
    );
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to delete from Cloudflare R2";
    console.error("Cloudflare R2 delete error:", err);
    return { success: false, error: message };
  }
}

export async function deleteManyFromR2(storageKeys: string[]): Promise<{ success: boolean; error?: string }> {
  if (storageKeys.length === 0) return { success: true };
  try {
    const client = getR2Client();
    await client.send(
      new DeleteObjectsCommand({
        Bucket: bucketName,
        Delete: {
          Objects: storageKeys.map((Key) => ({ Key })),
          Quiet: true,
        },
      })
    );
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to batch delete from Cloudflare R2";
    console.error("Cloudflare R2 batch delete error:", err);
    return { success: false, error: message };
  }
}

export function getR2PublicUrl(storageKey: string): string {
  if (!publicUrl) {
    return storageKey;
  }
  return `${publicUrl}/${storageKey}`;
}
