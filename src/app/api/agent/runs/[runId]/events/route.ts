import { getAgentSupabaseClient, resolveAgentIdentity } from "@/lib/agent/auth/rbac";
import { AgentStreamBus } from "@/lib/agent/events/stream-bus";
import {
  authorizeRunAccess,
  createSseResponse,
  handleAgentRouteError,
} from "@/lib/agent/http/responses";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ runId: string }> }
) {
  try {
    const { runId } = await context.params;
    const identity = await resolveAgentIdentity(req);
    const supabase = getAgentSupabaseClient(identity);

    await authorizeRunAccess(supabase, runId, identity);

    const url = new URL(req.url);
    const querySeq = Number(url.searchParams.get("afterSeq") || "0");
    const headerSeq = Number(req.headers.get("last-event-id") || "0");
    const afterSeq = Math.max(
      Number.isFinite(querySeq) ? querySeq : 0,
      Number.isFinite(headerSeq) ? headerSeq : 0
    );

    const bus = new AgentStreamBus(supabase);
    const stream = bus.createReplayStream({
      runId,
      afterSeq,
      signal: req.signal,
    });

    return createSseResponse(stream);
  } catch (err) {
    return handleAgentRouteError(err);
  }
}
