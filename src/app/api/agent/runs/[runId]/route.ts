import { NextResponse } from "next/server";
import { getAgentSupabaseClient, resolveAgentIdentity } from "@/lib/agent/auth/rbac";
import { AgentStreamBus } from "@/lib/agent/events/stream-bus";
import { authorizeRunAccess, handleAgentRouteError } from "@/lib/agent/http/responses";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ runId: string }> }
) {
  try {
    const { runId } = await context.params;
    const identity = await resolveAgentIdentity(req);
    const supabase = getAgentSupabaseClient(identity);

    const run = await authorizeRunAccess(supabase, runId, identity);

    const [{ data: pendingApprovals }, events] = await Promise.all([
      supabase
        .from("agent_approvals")
        .select("id, call_id, tool_name, risk_tier, title, description, diff_json, status, expires_at, created_at")
        .eq("run_id", runId)
        .eq("status", "PENDING")
        .order("created_at", { ascending: false })
        .limit(5),
      new AgentStreamBus(supabase).loadEventsSince(runId, 0),
    ]);

    return NextResponse.json({
      ok: true,
      run,
      pendingApprovals: pendingApprovals || [],
      events,
    });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}
