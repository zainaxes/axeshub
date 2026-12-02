import { NextResponse } from "next/server";
import {
  AgentAuthError,
  getAgentSupabaseClient,
  resolveAgentIdentity,
} from "@/lib/agent/auth/rbac";
import { handleAgentRouteError } from "@/lib/agent/http/responses";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const identity = await resolveAgentIdentity(req);
    if (identity.roleMode === "PUBLIC_SHOPPER") {
      throw new AgentAuthError("Forbidden: audit logs require merchant or founder access.", 403, "FORBIDDEN");
    }

    const supabase = getAgentSupabaseClient(identity);
    const url = new URL(req.url);
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || "40"), 1), 100);
    const toolName = url.searchParams.get("toolName")?.trim() || null;

    let auditQuery = supabase
      .from("agent_audit_logs")
      .select(
        "id, run_id, approval_id, store_id, actor_email, role_mode, tool_name, risk_tier, action_summary, rollback_status, rolled_back_at, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(limit);

    let approvalQuery = supabase
      .from("agent_approvals")
      .select(
        "id, run_id, thread_id, store_id, call_id, tool_name, risk_tier, role_mode, title, description, diff_json, affected_count, confirmation_token, status, expires_at, created_at"
      )
      .eq("status", "PENDING")
      .order("created_at", { ascending: false })
      .limit(30);

    if (identity.roleMode !== "FOUNDER_OWNER") {
      auditQuery = auditQuery.eq("store_id", identity.storeId!);
      approvalQuery = approvalQuery.eq("store_id", identity.storeId!);
    } else if (identity.storeId) {
      auditQuery = auditQuery.or(`store_id.eq.${identity.storeId},store_id.is.null`);
      approvalQuery = approvalQuery.or(`store_id.eq.${identity.storeId},store_id.is.null`);
    }

    if (toolName) {
      auditQuery = auditQuery.eq("tool_name", toolName);
    }

    const [{ data: audits, error: auditErr }, { data: pendingApprovals, error: appErr }] =
      await Promise.all([auditQuery, approvalQuery]);

    if (auditErr) throw new Error(auditErr.message);
    if (appErr) throw new Error(appErr.message);

    return NextResponse.json({
      ok: true,
      audits: audits || [],
      pendingApprovals: pendingApprovals || [],
    });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}
