import { NextResponse } from "next/server";
import { z } from "zod";
import { getAgentSupabaseClient, resolveAgentIdentity } from "@/lib/agent/auth/rbac";
import { AgentStreamBus } from "@/lib/agent/events/stream-bus";
import { ApprovalError, ApprovalManager } from "@/lib/agent/hitl/approval-manager";
import { handleAgentRouteError } from "@/lib/agent/http/responses";

export const dynamic = "force-dynamic";

const RejectSchema = z.object({
  approvalId: z.string().uuid().optional(),
  reason: z.string().max(400).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ runId: string }> }
) {
  try {
    const { runId } = await context.params;
    const rawBody = await req.json().catch(() => ({}));
    const parsed = RejectSchema.parse(rawBody);

    const identity = await resolveAgentIdentity(req);
    if (identity.roleMode === "PUBLIC_SHOPPER") {
      throw new ApprovalError("Forbidden: public shoppers cannot reject governance actions.", 403);
    }

    const supabase = getAgentSupabaseClient(identity);
    const manager = new ApprovalManager(supabase);
    const bus = new AgentStreamBus(supabase);

    const res = await manager.rejectApproval({
      runId,
      approvalId: parsed.approvalId,
      identity,
      reason: parsed.reason,
      bus,
    });

    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}
