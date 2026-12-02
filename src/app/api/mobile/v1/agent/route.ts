import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AgentAuthError,
  getAgentSupabaseClient,
  resolveAgentIdentity,
} from "@/lib/agent/auth/rbac";
import { AgentStreamBus } from "@/lib/agent/events/stream-bus";
import { ApprovalError, ApprovalManager } from "@/lib/agent/hitl/approval-manager";
import { tryHandleHitlSlashCommand } from "@/lib/agent/hitl/slash-commands";
import {
  authorizeRunAccess,
  authorizeThreadAccess,
  handleAgentRouteError,
} from "@/lib/agent/http/responses";
import { executeRunHttpResponse } from "@/lib/agent/http/run-stream-handler";
import { transcribeAudioWithVault } from "@/lib/agent/http/transcribe-helper";
import { AgentRunService } from "@/lib/agent/runtime/run-service";
import { AgentCredentialVault } from "@/lib/agent/security/vault";
import type { ExecutionMode, ProviderId } from "@/lib/agent/types";

export const dynamic = "force-dynamic";

const MobileAgentPostSchema = z.object({
  action: z.enum(["chat", "transcribe", "cancel", "approve", "reject", "undo"]).optional(),
  conversationId: z.string().uuid().optional(),
  threadId: z.string().uuid().optional(),
  runId: z.string().uuid().optional(),
  approvalId: z.string().uuid().optional(),
  auditId: z.string().uuid().optional(),
  typedConfirmation: z.string().max(120).optional(),
  reason: z.string().max(400).optional(),
  message: z.string().max(16000).optional(),
  providerId: z
    .enum(["google", "gemini", "openai", "anthropic", "groq", "openrouter", "custom"])
    .optional(),
  modelId: z.string().max(120).optional(),
  mode: z.enum(["default", "auto", "turbo", "plan", "build", "ask"]).optional(),
  stream: z.boolean().optional(),
  audioBase64: z.string().optional(),
  mimeType: z.string().max(100).optional(),
  imageBase64: z.string().optional(),
  imageMimeType: z.string().max(100).optional(),
  attachments: z
    .array(
      z.object({
        id: z.string().optional(),
        name: z.string().max(200),
        mimeType: z.string().max(100),
        textPreview: z.string().max(60000).optional(),
        extractedText: z.string().max(60000).optional(),
      })
    )
    .max(8)
    .optional(),
});

export async function GET(req: Request) {
  try {
    const identity = await resolveAgentIdentity(req);
    if (identity.roleMode === "PUBLIC_SHOPPER") {
      throw new AgentAuthError("Forbidden: mobile agent requires merchant or founder auth.", 403, "FORBIDDEN");
    }

    const supabase = getAgentSupabaseClient(identity);
    const url = new URL(req.url);
    const threadId = url.searchParams.get("conversationId") || url.searchParams.get("threadId");

    if (threadId) {
      const thread = await authorizeThreadAccess(supabase, threadId, identity);
      const [{ data: messages }, { data: pendingApprovals }] = await Promise.all([
        supabase
          .from("agent_messages")
          .select("*")
          .eq("thread_id", threadId)
          .order("created_at", { ascending: true })
          .limit(100),
        supabase
          .from("agent_approvals")
          .select(
            "id, run_id, call_id, tool_name, risk_tier, title, description, diff_json, status, confirmation_token, expires_at, created_at"
          )
          .eq("thread_id", threadId)
          .eq("status", "PENDING")
          .order("created_at", { ascending: false })
          .limit(10),
      ]);

      return NextResponse.json({
        ok: true,
        conversation: {
          ...thread,
          messages: messages || [],
          pendingApprovals: pendingApprovals || [],
        },
      });
    }

    const vault = new AgentCredentialVault(supabase);
    let threadsQuery = supabase
      .from("agent_threads")
      .select("id, title, mode, model_id, model_tier, role_mode, updated_at, created_at")
      .eq("is_archived", false)
      .order("updated_at", { ascending: false })
      .limit(25);

    if (identity.roleMode === "FOUNDER_OWNER") {
      threadsQuery = identity.storeId
        ? threadsQuery.or(`store_id.eq.${identity.storeId},store_id.is.null`)
        : threadsQuery.is("store_id", null);
    } else {
      threadsQuery = threadsQuery.eq("store_id", identity.storeId!);
    }

    const [{ data: threads }, creds] = await Promise.all([
      threadsQuery,
      vault.listSummaries({ storeId: identity.storeId, userId: identity.userId }),
    ]);

    const platformFallback =
      identity.roleMode === "FOUNDER_OWNER" &&
      Boolean(process.env.GEMINI_API_KEY || process.env.AXES_PLATFORM_GEMINI_API_KEY);

    return NextResponse.json({
      ok: true,
      conversations: threads || [],
      hasApiKeyConfigured: creds.length > 0 || platformFallback,
      providerId: creds[0]?.providerId || "google",
      modelId: "gemini-3-flash-preview",
      roleMode: identity.roleMode,
    });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = MobileAgentPostSchema.parse(body);

    const identity = await resolveAgentIdentity(req);
    if (identity.roleMode === "PUBLIC_SHOPPER") {
      throw new AgentAuthError("Forbidden: mobile agent requires merchant or founder auth.", 403, "FORBIDDEN");
    }
    const supabase = getAgentSupabaseClient(identity);

    if (parsed.action === "transcribe") {
      if (!parsed.audioBase64) {
        return NextResponse.json({ ok: false, error: "audioBase64 is required." }, { status: 400 });
      }
      const bytes = new Uint8Array(Buffer.from(parsed.audioBase64, "base64"));
      const res = await transcribeAudioWithVault({
        identity,
        supabase,
        audioBytes: bytes,
        fileName: "mobile-recording.m4a",
        mimeType: parsed.mimeType || "audio/m4a",
      });
      return NextResponse.json({ ok: true, text: res.text, engine: res.engine });
    }

    if (parsed.action === "cancel") {
      if (!parsed.runId) {
        return NextResponse.json({ ok: false, error: "runId is required." }, { status: 400 });
      }
      await authorizeRunAccess(supabase, parsed.runId, identity);
      const bus = new AgentStreamBus(supabase);
      bus.abortRun(parsed.runId);
      await supabase
        .from("agent_runs")
        .update({ status: "CANCELLED", completed_at: new Date().toISOString() })
        .eq("id", parsed.runId);
      bus.markClosed(parsed.runId);
      return NextResponse.json({ ok: true, success: true });
    }

    const approvalManager = new ApprovalManager(supabase);
    if (parsed.action === "approve") {
      if (!parsed.runId) throw new ApprovalError("runId is required.", 400);
      const res = await approvalManager.approveAndResume({
        runId: parsed.runId,
        approvalId: parsed.approvalId,
        identity,
        typedConfirmation: parsed.typedConfirmation,
      });
      return NextResponse.json({ ok: true, ...res });
    }

    if (parsed.action === "reject") {
      if (!parsed.runId) throw new ApprovalError("runId is required.", 400);
      const res = await approvalManager.rejectApproval({
        runId: parsed.runId,
        approvalId: parsed.approvalId,
        identity,
        reason: parsed.reason,
      });
      return NextResponse.json({ ok: true, ...res });
    }

    if (parsed.action === "undo") {
      if (!parsed.auditId) throw new ApprovalError("auditId is required.", 400);
      const res = await approvalManager.undoAuditLog({
        auditId: parsed.auditId,
        identity,
      });
      return NextResponse.json({ ok: true, ...res });
    }

    if (!parsed.message?.trim()) {
      return NextResponse.json({ ok: false, error: "message is required." }, { status: 400 });
    }

    const normalizedMode: ExecutionMode =
      parsed.mode === "default" || parsed.mode === "turbo" || parsed.mode === "auto"
        ? parsed.mode
        : "auto";

    const mappedAttachments = [
      ...(parsed.attachments || []).map((a) => ({
        id: a.id,
        name: a.name,
        mimeType: a.mimeType,
        extractedText: a.extractedText || a.textPreview,
      })),
      ...(parsed.imageBase64
        ? [
            {
              name: "mobile-capture.jpg",
              mimeType: parsed.imageMimeType || "image/jpeg",
              extractedText: "[Mobile camera/photo attachment included in turn]",
            },
          ]
        : []),
    ];

    const threadId = parsed.threadId || parsed.conversationId;

    if (parsed.stream) {
      return await executeRunHttpResponse({
        req,
        identity,
        supabase,
        defaultStream: true,
        input: {
          threadId,
          message: parsed.message,
          executionMode: normalizedMode,
          providerId: parsed.providerId,
          modelId: parsed.modelId,
          attachments: mappedAttachments,
          stream: true,
        },
      });
    }

    const slashRes = await tryHandleHitlSlashCommand({
      message: parsed.message,
      identity,
      supabase,
      threadId,
    });
    if (slashRes) {
      return NextResponse.json({
        ok: true,
        conversationId: slashRes.threadId,
        threadId: slashRes.threadId,
        runId: slashRes.runId,
        status: slashRes.status,
        reply: slashRes.finalText,
        steps: [],
        toolHistory: [],
        approvalId: slashRes.approvalId,
        undoAuditId: slashRes.undoAuditId,
      });
    }

    const service = new AgentRunService(supabase);
    const outcome = await service.executeRun({
      identity,
      supabase,
      threadId,
      message: parsed.message,
      executionMode: normalizedMode,
      providerId: parsed.providerId as ProviderId | undefined,
      modelId: parsed.modelId,
      attachments: mappedAttachments,
    });

    const steps = outcome.events
      .filter((e): e is Extract<typeof e, { type: "status.step" }> => e.type === "status.step")
      .map((s) => ({
        id: s.stepId,
        label: s.label,
        detail: s.label,
        toolName: s.stepId,
        status: s.state === "error" ? ("error" as const) : ("done" as const),
        durationMs: s.durationMs,
      }));

    const toolResults = outcome.events.filter(
      (e): e is Extract<typeof e, { type: "tool.result" }> => e.type === "tool.result"
    );
    const toolHistory = toolResults.map((t) => ({
      id: t.callId,
      toolName: t.toolName,
      fnName: t.toolName,
      success: t.success,
      message: t.summary,
    }));

    const uiCards = outcome.events.filter(
      (e) => (e.type === "tool.result" && e.uiComponentType) || e.type === "approval.required"
    );
    const pendingApproval =
      outcome.events.find(
        (e): e is Extract<typeof e, { type: "approval.required" }> =>
          e.type === "approval.required"
      ) || null;

    return NextResponse.json({
      ok: true,
      conversationId: outcome.threadId,
      threadId: outcome.threadId,
      runId: outcome.runId,
      status: outcome.status,
      reply: outcome.finalText,
      steps,
      toolHistory,
      uiCards,
      pendingApproval,
      approvalId: outcome.approvalId,
      metrics: outcome.metrics,
      mode: normalizedMode,
      providerId: outcome.metrics.providerId,
      modelId: outcome.metrics.modelId,
    });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}
