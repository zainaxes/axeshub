import { NextResponse } from "next/server";
import { getCurrentStoreContext } from "@/lib/current-store";
import path from "node:path";
import crypto from "node:crypto";

export const dynamic = "force-dynamic";

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

const TEXT_EXTENSIONS = new Set([
  ".txt",
  ".md",
  ".csv",
  ".json",
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".py",
  ".html",
  ".css",
  ".sql",
  ".yml",
  ".yaml",
  ".xml",
  ".log",
]);

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);

export async function POST(req: Request) {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx || !ctx.storeId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ success: false, error: "No file provided" }, { status: 400 });
    }

    if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        {
          success: false,
          error: `File "${file.name}" exceeds the 10 MB limit or is empty.`,
        },
        { status: 400 }
      );
    }

    const safeBaseName = path.basename(file.name).replace(/[^\w.\- ()]/g, "_");
    const ext = path.extname(safeBaseName).toLowerCase();

    const isText = TEXT_EXTENSIONS.has(ext) || file.type.startsWith("text/");
    const isImage = IMAGE_EXTENSIONS.has(ext) || file.type.startsWith("image/");

    if (!isText && !isImage) {
      return NextResponse.json(
        {
          success: false,
          error: `Unsupported file type "${ext || file.type}". Supported: images (PNG, JPG, WebP, GIF) and text/data/code files (TXT, MD, CSV, JSON, TS, JS, PY, SQL, YAML).`,
        },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const id = crypto.randomUUID();

    if (isImage) {
      const mime = file.type || `image/${ext.replace(".", "") || "png"}`;
      const dataUrl = `data:${mime};base64,${buffer.toString("base64")}`;
      return NextResponse.json({
        success: true,
        attachment: {
          id,
          name: safeBaseName,
          mimeType: mime,
          size: file.size,
          kind: "image",
          previewUrl: dataUrl,
          extractedText: `[Attached image: ${safeBaseName} (${Math.round(file.size / 1024)} KB)]`,
        },
      });
    }

    const rawText = buffer.toString("utf8");
    const maxChars = 60_000;
    const truncated = rawText.length > maxChars;
    const extractedText = truncated
      ? `${rawText.slice(0, maxChars)}\n\n[Truncated at ${maxChars} characters]`
      : rawText;

    return NextResponse.json({
      success: true,
      attachment: {
        id,
        name: safeBaseName,
        mimeType: file.type || "text/plain",
        size: file.size,
        kind: "document",
        extractedText,
      },
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Upload failed" },
      { status: 500 }
    );
  }
}
