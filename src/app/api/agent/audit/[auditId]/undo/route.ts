import { NextResponse } from "next/server";
import { getAgentSupabaseClient, resolveAgentIdentity } from "@/lib/agent/auth/rbac";
import { ApprovalError, ApprovalManager } from "@/lib/agent/hitl/approval-manager";
import { handleAgentRouteError } from "@/lib/agent/http/responses";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  context: { params: Promise<{ auditId: string }> }
) {
  try {
    const { auditId } = await context.params;
    const identity = await resolveAgentIdentity(req);
    if (identity.roleMode === "PUBLIC_SHOPPER") {
      throw new ApprovalError("Forbidden: rollback is restricted to authenticated operators.", 403);
    }

    const supabase = getAgentSupabaseClient(identity);
    const manager = new ApprovalManager(supabase);
    const res = await manager.undoAuditLog({ auditId, identity });

    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}
