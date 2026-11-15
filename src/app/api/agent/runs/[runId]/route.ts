import { NextRequest, NextResponse } from "next/server";
import { getAgentOrchestrator } from "@/lib/agent/orchestrator";
import { getTaskManager } from "@/lib/agent/tasks/manager";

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

    const taskManager = getTaskManager();
    const run = await taskManager.getRun(runId);

    if (!run) {
      return NextResponse.json({ error: "Run not found" }, { status: 404 });
    }

    return NextResponse.json({ run });
  } catch (error: any) {
    console.error(`[API /runs/${params}] GET error:`, error);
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

    const orchestrator = getAgentOrchestrator();

    if (action === "pause") {
      const result = await orchestrator.pauseRun(runId);
      return NextResponse.json({ success: true, ...result });
    }

    if (action === "resume") {
      // Resume run
      const result = await orchestrator.resumeRun(runId, feedback);
      return NextResponse.json({ success: true, ...result });
    }

    if (action === "cancel") {
      const result = await orchestrator.cancelRun(runId, reason || "Cancelled by user");
      return NextResponse.json({ success: true, ...result });
    }

    return NextResponse.json(
      { error: `Unknown action: "${action}". Supported: pause, resume, cancel.` },
      { status: 400 }
    );
  } catch (error: any) {
    console.error(`[API /runs/${params}] POST error:`, error);
    return NextResponse.json(
      { error: error?.message || "Failed to process run control action" },
      { status: 500 }
    );
  }
}
