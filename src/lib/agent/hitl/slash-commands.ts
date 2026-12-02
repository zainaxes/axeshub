import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AgentStreamBus } from "@/lib/agent/events/stream-bus";
import { ApprovalError, ApprovalManager } from "@/lib/agent/hitl/approval-manager";
import type { AgentIdentity, TypedStreamEvent } from "@/lib/agent/types";

export interface InlineSlashResult {
  handled: boolean;
  command?: "approve" | "reject" | "undo";
  runId: string;
  threadId: string;
  status: string;
  finalText: string;
  approvalId?: string;
  undoAuditId?: string;
}

/**
 * Handles deterministic HITL slash commands (`/approve`, `/reject`, `/undo`) directly in chat
 * with zero LLM tokens consumed.
 */
export async function tryHandleHitlSlashCommand(params: {
  message: string;
  identity: AgentIdentity;
  supabase: SupabaseClient;
  threadId?: string;
  onEvent?: (event: TypedStreamEvent) => void;
}): Promise<InlineSlashResult | null> {
  const trimmed = params.message.trim();
  const lower = trimmed.toLowerCase();

  const isApprove = lower === "/approve" || lower.startsWith("/approve ");
  const isReject = lower === "/reject" || lower.startsWith("/reject ");
  const isUndo = lower === "/undo" || lower.startsWith("/undo ");

  if (!isApprove && !isReject && !isUndo) {
    return null;
  }

  if (params.identity.roleMode === "PUBLIC_SHOPPER") {
    throw new ApprovalError("HITL governance commands are disabled on public storefront chat.", 403);
  }

  const manager = new ApprovalManager(params.supabase);
  const bus = new AgentStreamBus(params.supabase);
  const syntheticRunId = crypto.randomUUID();
  const syntheticThreadId = params.threadId || crypto.randomUUID();
  const storeId =
    params.identity.roleMode === "FOUNDER_OWNER" && !params.identity.storeId
      ? null
      : params.identity.storeId;

  const emitSynthetic = async (
    text: string,
    status: string,
    extra: { approvalId?: string; undoAuditId?: string } = {}
  ): Promise<InlineSlashResult> => {
    bus.registerRun(syntheticRunId);
    const evStart = await bus.emit(syntheticRunId, storeId, {
      type: "run.started",
      runId: syntheticRunId,
      threadId: syntheticThreadId,
      mode: params.identity.roleMode,
      modelTier: "tier0",
      providerId: "deterministic",
      modelId: "hitl-slash",
    });
    params.onEvent?.(evStart);

    const msgId = crypto.randomUUID();
    const evDelta = await bus.emit(syntheticRunId, storeId, {
      type: "text.delta",
      messageId: msgId,
      delta: text,
    });
    params.onEvent?.(evDelta);

    const evDone = await bus.emit(syntheticRunId, storeId, {
      type: "run.completed",
      runId: syntheticRunId,
      threadId: syntheticThreadId,
      finalText: text,
    });
    params.onEvent?.(evDone);
    bus.markClosed(syntheticRunId);

    return {
      handled: true,
      command: isApprove ? "approve" : isReject ? "reject" : "undo",
      runId: syntheticRunId,
      threadId: syntheticThreadId,
      status,
      finalText: text,
      ...extra,
    };
  };

  if (isUndo) {
    let auditId = trimmed.slice("/undo".length).trim();
    if (!auditId) {
      let query = params.supabase
        .from("agent_audit_logs")
        .select("id")
        .eq("rollback_status", "AVAILABLE")
        .order("created_at", { ascending: false })
        .limit(1);

      if (params.identity.roleMode !== "FOUNDER_OWNER" && params.identity.storeId) {
        query = query.eq("store_id", params.identity.storeId);
      } else if (params.identity.storeId) {
        query = query.eq("store_id", params.identity.storeId);
      }

      const { data: latest } = await query.maybeSingle();
      if (!latest?.id) {
        return emitSynthetic("No rollback-eligible action was found in your store audit log.", "COMPLETED");
      }
      auditId = String(latest.id);
    }

    const res = await manager.undoAuditLog({ auditId, identity: params.identity });
    return emitSynthetic(`Rolled back cleanly: ${res.summary}`, "COMPLETED", {
      undoAuditId: res.rollbackAuditId,
    });
  }

  // Locate latest pending approval in thread or store
  let approvalQuery = params.supabase
    .from("agent_approvals")
    .select("id, run_id, thread_id")
    .eq("status", "PENDING")
    .order("created_at", { ascending: false })
    .limit(1);

  if (params.threadId) {
    approvalQuery = approvalQuery.eq("thread_id", params.threadId);
  } else if (params.identity.storeId) {
    approvalQuery = approvalQuery.eq("store_id", params.identity.storeId);
  }

  const { data: pending } = await approvalQuery.maybeSingle();
  if (!pending?.id || !pending?.run_id) {
    return emitSynthetic("No pending approval action found for this thread.", "COMPLETED");
  }

  const runId = String(pending.run_id);
  const approvalId = String(pending.id);

  if (isReject) {
    const reason = trimmed.slice("/reject".length).trim() || undefined;
    const res = await manager.rejectApproval({
      runId,
      approvalId,
      identity: params.identity,
      reason,
      bus,
    });
    return emitSynthetic(`Action rejected (${res.approvalId}).`, "CANCELLED", { approvalId });
  }

  // `/approve [confirmation]`
  const typedConfirmation = trimmed.slice("/approve".length).trim() || undefined;
  const res = await manager.approveAndResume({
    runId,
    approvalId,
    identity: params.identity,
    typedConfirmation,
    bus,
    onEvent: params.onEvent,
  });

  return {
    handled: true,
    command: "approve",
    runId,
    threadId: String(pending.thread_id || syntheticThreadId),
    status: res.status,
    finalText: res.finalText,
    approvalId: res.approvalId,
    undoAuditId: res.undoAuditId,
  };
}
