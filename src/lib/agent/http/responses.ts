import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ZodError } from "zod";
import { AgentAuthError, assertStoreIsolation, redactSecrets } from "@/lib/agent/auth/rbac";
import { ApprovalError } from "@/lib/agent/hitl/approval-manager";
import type { AgentIdentity } from "@/lib/agent/types";

export const SSE_HEADERS: Record<string, string> = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  Connection: "keep-alive",
  "X-Accel-Buffering": "no",
};

export function createSseResponse(stream: ReadableStream<Uint8Array>): Response {
  return new Response(stream, {
    status: 200,
    headers: SSE_HEADERS,
  });
}

export function wantsEventStream(req: Request, explicitStreamFlag?: boolean): boolean {
  if (explicitStreamFlag === false) return false;
  if (explicitStreamFlag === true) return true;
  const accept = req.headers.get("accept") || "";
  return accept.includes("text/event-stream");
}

export function handleAgentRouteError(err: unknown): NextResponse {
  if (err instanceof AgentAuthError) {
    return NextResponse.json(
      { ok: false, error: redactSecrets(err.message), code: err.code },
      { status: err.status }
    );
  }
  if (err instanceof ApprovalError) {
    return NextResponse.json(
      { ok: false, error: redactSecrets(err.message), code: "APPROVAL_ERROR" },
      { status: err.status }
    );
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        ok: false,
        error: err.issues[0]?.message || "Invalid request payload.",
        code: "VALIDATION_ERROR",
      },
      { status: 400 }
    );
  }

  const rawMsg = err instanceof Error ? err.message : "Internal agent runtime error.";
  const safeMsg = redactSecrets(rawMsg);
  const status = safeMsg.toLowerCase().includes("forbidden") ? 403 : 500;

  return NextResponse.json({ ok: false, error: safeMsg }, { status });
}

export function getClientIp(req: Request): string {
  const cfIp = req.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return "unknown";
}

export async function authorizeRunAccess(
  supabase: SupabaseClient,
  runId: string,
  identity: AgentIdentity
): Promise<Record<string, unknown>> {
  const { data: run, error } = await supabase
    .from("agent_runs")
    .select(
      "id, store_id, thread_id, user_id, role_mode, provider_id, model_id, model_tier, mode, status, goal, final_reply, error_message, token_usage, pending_approval_json, created_at, updated_at, completed_at"
    )
    .eq("id", runId)
    .maybeSingle();

  if (error || !run) {
    throw new AgentAuthError("Agent run not found.", 404, "RUN_NOT_FOUND");
  }

  if (run.role_mode === "FOUNDER_OWNER" && identity.roleMode !== "FOUNDER_OWNER") {
    throw new AgentAuthError(
      "Forbidden: Founder run cannot be accessed in merchant or shopper mode.",
      403,
      "FORBIDDEN"
    );
  }

  assertStoreIsolation(identity, run.store_id ? String(run.store_id) : undefined);
  return run as Record<string, unknown>;
}

export async function authorizeThreadAccess(
  supabase: SupabaseClient,
  threadId: string,
  identity: AgentIdentity
): Promise<Record<string, unknown>> {
  const { data: thread, error } = await supabase
    .from("agent_threads")
    .select("*")
    .eq("id", threadId)
    .maybeSingle();

  if (error || !thread) {
    throw new AgentAuthError("Conversation thread not found.", 404, "THREAD_NOT_FOUND");
  }

  if (thread.role_mode === "FOUNDER_OWNER" && identity.roleMode !== "FOUNDER_OWNER") {
    throw new AgentAuthError(
      "Forbidden: Founder thread cannot be accessed in merchant or shopper mode.",
      403,
      "FORBIDDEN"
    );
  }

  assertStoreIsolation(identity, thread.store_id ? String(thread.store_id) : undefined);

  if (
    identity.roleMode === "PUBLIC_SHOPPER" &&
    thread.customer_id &&
    thread.customer_id !== identity.customerId
  ) {
    throw new AgentAuthError("Forbidden: thread belongs to another customer.", 403, "FORBIDDEN");
  }

  return thread as Record<string, unknown>;
}
