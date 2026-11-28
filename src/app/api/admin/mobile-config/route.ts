import { NextResponse } from "next/server";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { verifySuperAdmin } from "@/app/dashboard/admin/stores/actions";
import { loadMobileRemoteConfig, mergeRemoteConfig, getDefaultMobileRemoteConfig, type MobileRemoteConfig } from "@/lib/mobile/remote-config";

export const dynamic = "force-dynamic";

export async function GET() {
  const { isSuperAdmin } = await verifySuperAdmin();
  if (!isSuperAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const config = await loadMobileRemoteConfig();
  return NextResponse.json({
    config,
    r2Configured: Boolean(
      process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY
    ),
  });
}

export async function POST(req: Request) {
  const { isSuperAdmin } = await verifySuperAdmin();
  if (!isSuperAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as Partial<MobileRemoteConfig> | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const merged = mergeRemoteConfig(
    getDefaultMobileRemoteConfig(),
    { ...body, updatedAt: new Date().toISOString() },
    "cloudflare-r2"
  );

  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET_NAME || "zainaxes-media";

  if (!accountId || !accessKeyId || !secretAccessKey) {
    return NextResponse.json(
      {
        published: false,
        config: merged,
        error:
          "R2 credentials (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY) are not configured on this server. Download mobile-config.json below and upload it to Cloudflare R2 updates/mobile-config.json or set MOBILE_REMOTE_CONFIG_JSON.",
      },
      { status: 422 }
    );
  }

  try {
    const s3 = new S3Client({
      region: "auto",
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId, secretAccessKey },
    });

    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: "updates/mobile-config.json",
        Body: JSON.stringify(merged, null, 2),
        ContentType: "application/json",
        CacheControl: "public, max-age=30",
      })
    );

    return NextResponse.json({ published: true, config: merged });
  } catch (err: any) {
    return NextResponse.json(
      { published: false, config: merged, error: err?.message || "Failed uploading to Cloudflare R2" },
      { status: 500 }
    );
  }
}
