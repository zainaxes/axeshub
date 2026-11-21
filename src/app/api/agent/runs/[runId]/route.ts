import { NextRequest, NextResponse } from "next/server";
import { getStoreAndClient } from "@/lib/current-store";
import { createServerAgentRuntime } from "@/lib/agent/runtime-factory";

export const runtime = "nodejs";

/**
 * GET /api/agent/runs/[runId]
 * Fetches the current live execution details of a specific run.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ runId: string }> }
) {
  try {
    const { runId } = await params;
    if (!runId) {
      return NextResponse.json({ error: "Missing runId parameter" }, { status: 400 });
    }

    const { client, storeId } = await getStoreAndClient();
    const runtime = createServerAgentRuntime({ client });
    const run = await runtime.orchestrator.taskManager.getRun(storeId, runId);

    if (!run) {
      return NextResponse.json({ error: "Run not found" }, { status: 404 });
    }

    return NextResponse.json({ run });
  } catch (error: any) {
    console.error(`[API /runs] GET error:`, error);
    return NextResponse.json(
      { error: error?.message || "Failed to fetch run details" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/agent/runs/[runId]
 * Actions:
 *  - { action: "pause", reason?: string }
 *  - { action: "resume", feedback?: string }
 *  - { action: "cancel", reason?: string }
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ runId: string }> }
) {
  try {
    const { runId } = await params;
    if (!runId) {
      return NextResponse.json({ error: "Missing runId parameter" }, { status: 400 });
    }

    const body = await req.json().catch(() => ({}));
    const { action, reason, feedback } = body;

    const { client, storeId, ctx } = await getStoreAndClient();
    const runtime = createServerAgentRuntime({ client });
    const orchestrator = runtime.orchestrator;

    if (action === "pause") {
      const result = await orchestrator.pauseRun(storeId, runId);
      return NextResponse.json(result);
    }

    if (action === "resume") {
      const result = await orchestrator.resumeRun({
        storeId,
        runId,
        approved: body.approved ?? true,
        apiKey: process.env.GEMINI_API_KEY || "",
        actor: {
          storeId,
          storeName: ctx.storeName || "Axes Store",
          storeSlug: ctx.storeSlug || "store",
          userId: ctx.userId || "system",
          userEmail: ctx.userEmail || "merchant@store",
          isSuperAdmin: Boolean(ctx.isSuperAdmin),
        },
        client,
        feedback,
      });
      return NextResponse.json({ success: true, run: result });
    }

    if (action === "cancel") {
      await orchestrator.taskManager.requestCancel(storeId, runId);
      return NextResponse.json({ success: true, status: "cancel_requested" });
    }

    return NextResponse.json(
      { error: `Unknown action: "${action}". Supported: pause, resume, cancel.` },
      { status: 400 }
    );
  } catch (error: any) {
    console.error(`[API /runs] POST error:`, error);
    return NextResponse.json(
      { error: error?.message || "Failed to process run control action" },
      { status: 500 }
    );
  }
}
