import crypto from "node:crypto";
import path from "node:path";
import { NextResponse } from "next/server";
import { resolveAgentIdentity } from "@/lib/agent/auth/rbac";
import { handleAgentRouteError } from "@/lib/agent/http/responses";

export const dynamic = "force-dynamic";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const TEXT_EXTENSIONS = new Set([
  ".txt",
  ".md",
  ".csv",
  ".json",
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".html",
  ".css",
  ".sql",
  ".yml",
  ".yaml",
  ".xml",
]);
const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);

export async function POST(req: Request) {
  try {
    const url = new URL(req.url);
    const publicStoreSlug = url.searchParams.get("publicStoreSlug")?.trim() || undefined;
    const identity = await resolveAgentIdentity(req, { publicStoreSlug });

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ ok: false, error: "No file provided." }, { status: 400 });
    }

    const maxBytes = identity.roleMode === "PUBLIC_SHOPPER" ? 4 * 1024 * 1024 : MAX_FILE_BYTES;
    if (file.size <= 0 || file.size > maxBytes) {
      return NextResponse.json(
        { ok: false, error: `File "${file.name}" exceeds size limit or is empty.` },
        { status: 400 }
      );
    }

    const safeName = path.basename(file.name).replace(/[^\w.\- ()]/g, "_");
    const ext = path.extname(safeName).toLowerCase();
    const isImage = IMAGE_EXTENSIONS.has(ext) || file.type.startsWith("image/");
    const isText =
      identity.roleMode !== "PUBLIC_SHOPPER" &&
      (TEXT_EXTENSIONS.has(ext) || file.type.startsWith("text/"));

    if (!isImage && !isText) {
      return NextResponse.json(
        { ok: false, error: `Unsupported file type "${ext || file.type}".` },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const id = crypto.randomUUID();

    if (isImage) {
      const mime = file.type || `image/${ext.replace(".", "") || "png"}`;
      const dataUrl = `data:${mime};base64,${buffer.toString("base64")}`;
      return NextResponse.json({
        ok: true,
        attachment: {
          id,
          name: safeName,
          mimeType: mime,
          size: file.size,
          kind: "image",
          previewUrl: dataUrl,
          extractedText: `[Attached image: ${safeName} (${Math.round(file.size / 1024)} KB)]`,
        },
      });
    }

    const rawText = buffer.toString("utf8");
    const maxChars = 60_000;
    const extractedText =
      rawText.length > maxChars
        ? `${rawText.slice(0, maxChars)}\n\n[Truncated at ${maxChars} characters]`
        : rawText;

    return NextResponse.json({
      ok: true,
      attachment: {
        id,
        name: safeName,
        mimeType: file.type || "text/plain",
        size: file.size,
        kind: "text",
        extractedText,
      },
    });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}
