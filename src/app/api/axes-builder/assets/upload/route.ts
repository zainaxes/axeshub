import { NextResponse } from "next/server";
import { getStoreAndClient } from "@/lib/current-store";
import { uploadOptimizedImage } from "@/lib/storage";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

function detectImageTypeFromBytes(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return "image/png";
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  // GIF: GIF87a / GIF89a
  if (buf.subarray(0, 3).toString("ascii") === "GIF") {
    return "image/gif";
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

export async function POST(req: Request) {
  try {
    const { storeId, client } = await getStoreAndClient();
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ success: false, error: "No image file provided." }, { status: 400 });
    }

    if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { success: false, error: "Image must be between 1 byte and 5 MB." },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        { success: false, error: "Only PNG, JPEG, WEBP, and GIF images are supported." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const detectedMime = detectImageTypeFromBytes(buffer);

    if (!detectedMime || !ALLOWED_MIME_TYPES.has(detectedMime)) {
      return NextResponse.json(
        { success: false, error: "File content did not match an allowed image format." },
        { status: 400 }
      );
    }

    const ext = detectedMime.split("/")[1] === "jpeg" ? "jpg" : detectedMime.split("/")[1];
    const safeFileName = `axes_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const result = await uploadOptimizedImage(
      client,
      buffer,
      storeId,
      "axes-builder",
      safeFileName,
      detectedMime
    );

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error || "Storage upload failed." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      url: result.url,
      storagePath: result.storagePath,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed.";
    const status = message.toLowerCase().includes("unauthorized") ? 401 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
