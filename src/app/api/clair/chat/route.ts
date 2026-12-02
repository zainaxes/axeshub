import { NextResponse } from "next/server";
import { z } from "zod";
import { requireClairOwner } from "@/lib/clair/auth";
import { getAgentSupabaseClient, resolveAgentIdentity } from "@/lib/agent/auth/rbac";
import { handleAgentRouteError } from "@/lib/agent/http/responses";
import { AgentRunService } from "@/lib/agent/runtime/run-service";

export const dynamic = "force-dynamic";

const ClairChatSchema = z.object({
  message: z.string().trim().min(1).max(16000),
  threadId: z.string().uuid().optional(),
  previousInteractionId: z.string().optional(),
  imageBase64: z.string().optional(),
  imageMimeType: z.string().optional(),
  executionMode: z.enum(["default", "auto", "turbo"]).optional(),
});

export async function POST(req: Request) {
  const auth = await requireClairOwner();
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const parsed = ClairChatSchema.parse(body);

    const identity = await resolveAgentIdentity(req, {
      requestedRoleMode: "FOUNDER_OWNER",
    });
    const supabase = getAgentSupabaseClient(identity);
    const service = new AgentRunService(supabase);

    const attachments = parsed.imageBase64
      ? [
          {
            name: "clair-image-upload",
            mimeType: parsed.imageMimeType || "image/jpeg",
            extractedText: "[Image attachment included with founder prompt]",
          },
        ]
      : undefined;

    let resolvedThreadId = parsed.threadId;
    if (!resolvedThreadId && parsed.previousInteractionId) {
      const isUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          parsed.previousInteractionId
        );
      if (isUuid) {
        const { data: prevRun } = await supabase
          .from("agent_runs")
          .select("thread_id")
          .eq("id", parsed.previousInteractionId)
          .maybeSingle();
        if (prevRun?.thread_id) {
          resolvedThreadId = String(prevRun.thread_id);
        }
      }
    }

    const outcome = await service.executeRun({
      identity,
      supabase,
      threadId: resolvedThreadId,
      message: parsed.message,
      executionMode: parsed.executionMode || "auto",
      attachments,
      currentRoute: "/dashboard/clair",
    });

    return NextResponse.json({
      ok: true,
      interactionId: outcome.runId,
      runId: outcome.runId,
      threadId: outcome.threadId,
      status: outcome.status,
      reply: outcome.finalText,
      approvalId: outcome.approvalId,
      metrics: outcome.metrics,
    });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}
