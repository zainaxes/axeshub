import { NextResponse } from "next/server";
import { getAgentSupabaseClient, resolveAgentIdentity } from "@/lib/agent/auth/rbac";
import { AgentStreamBus } from "@/lib/agent/events/stream-bus";
import { authorizeRunAccess, handleAgentRouteError } from "@/lib/agent/http/responses";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  context: { params: Promise<{ runId: string }> }
) {
  try {
    const { runId } = await context.params;
    const identity = await resolveAgentIdentity(req);
    const supabase = getAgentSupabaseClient(identity);

    const run = await authorizeRunAccess(supabase, runId, identity);

    const bus = new AgentStreamBus(supabase);
    const abortedLive = bus.abortRun(runId);

    const now = new Date().toISOString();
    await supabase
      .from("agent_runs")
      .update({
        status: "CANCELLED",
        completed_at: now,
        updated_at: now,
      })
      .eq("id", runId);

    await supabase
      .from("agent_approvals")
      .update({ status: "REJECTED", decision_note: "Cancelled by user.", decided_at: now })
      .eq("run_id", runId)
      .eq("status", "PENDING");

    if (!abortedLive) {
      await bus.ensureRunNextSeq(runId);
      await bus.emit(runId, run.store_id ? String(run.store_id) : null, {
        type: "run.error",
        code: "ABORTED",
        message: "Run cancelled by user.",
      });
    }
    bus.markClosed(runId);

    return NextResponse.json({
      ok: true,
      runId,
      status: "CANCELLED",
      abortedLive,
    });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}
