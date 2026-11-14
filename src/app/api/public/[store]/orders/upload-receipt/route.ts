import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { uploadOptimizedImage } from "@/lib/storage";

export const dynamic = "force-dynamic";

const MAX_RECEIPT_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "application/pdf",
]);

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}

export async function POST(
  req: Request,
  props: { params: Promise<{ store: string }> }
) {
  try {
    const { store: storeSlug } = await props.params;

    // Rate limit: 15 uploads per minute per IP
    const rateCheck = checkRateLimit(getClientIp(req), 15);
    if (!rateCheck.allowed) return rateCheck.response;

    const supabase = createAdminClient();

    // Verify store exists
    const { data: store, error: storeErr } = await supabase
      .from("stores")
      .select("id, name, slug")
      .eq("slug", storeSlug)
      .maybeSingle();

    if (storeErr || !store) {
      return NextResponse.json(
        { error: "Store not found" },
        { status: 404, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof Blob)) {
      return NextResponse.json(
        { error: "No receipt file provided" },
        { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    if (file.size > MAX_RECEIPT_BYTES) {
      return NextResponse.json(
        { error: "File exceeds maximum size of 10 MB" },
        { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const mime = file.type || "image/jpeg";
    if (!ALLOWED_MIME_TYPES.has(mime.toLowerCase())) {
      return NextResponse.json(
        { error: "Only PNG, JPG, WEBP, or PDF payment slips are allowed" },
        { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const ext = mime.includes("pdf") ? "pdf" : mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
    const safeName = `slip_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const uploadRes = await uploadOptimizedImage(
      supabase,
      buffer,
      store.id,
      "receipts",
      safeName,
      mime
    );

    if (!uploadRes.success) {
      return NextResponse.json(
        { error: uploadRes.error || "Failed to upload receipt" },
        { status: 500, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    return NextResponse.json(
      {
        success: true,
        url: uploadRes.url,
        storagePath: uploadRes.storagePath,
      },
      { headers: { "Access-Control-Allow-Origin": "*" } }
    );
  } catch (err: any) {
    console.error("[upload-receipt] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to process upload" },
      { status: 500, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }
}
