import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { VfsEngine } from "@/lib/theme-engine/vfs-engine";
import { getCurrentStoreContext } from "@/lib/current-store";

export const dynamic = "force-dynamic";

/**
 * GET /api/builder/vfs?path=templates/index.json&draft=true
 * Reads a file from the store's Virtual File System.
 */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const path = searchParams.get("path");
    const useDraft = searchParams.get("draft") !== "false";

    if (!path) {
      return NextResponse.json({ error: "Missing file path query parameter." }, { status: 400 });
    }

    const ctx = await getCurrentStoreContext();
    if (!ctx) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const supabase = createAdminClient();
    const fileResult = await VfsEngine.readFile(supabase, ctx.storeId, ctx.storeId, path, useDraft);

    if (!fileResult) {
      return NextResponse.json({ error: `File "${path}" not found in theme VFS.` }, { status: 404 });
    }

    return NextResponse.json({
      path,
      content: fileResult.content,
      contentType: fileResult.contentType,
      isModified: fileResult.isModified,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/**
 * POST /api/builder/vfs
 * Writes content to a file in the store's Virtual File System.
 * By default writes to draft_content staging branch.
 */
export async function POST(req: Request) {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { path, content, contentType = "json", asDraft = true } = body;

    if (!path || content === undefined) {
      return NextResponse.json({ error: "Path and content are required." }, { status: 400 });
    }

    const supabase = createAdminClient();
    const result = await VfsEngine.writeFile(
      supabase,
      ctx.storeId,
      ctx.storeId,
      path,
      content,
      contentType,
      asDraft
    );

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, path, asDraft });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/**
 * PUT /api/builder/vfs
 * Promotes all staging draft changes to live production atomically.
 */
export async function PUT(req: Request) {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const note = body.note || "Published via Visual Customizer";

    const supabase = createAdminClient();
    const result = await VfsEngine.publishDraft(supabase, ctx.storeId, ctx.storeId, note);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, publishedCount: result.publishedCount });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
