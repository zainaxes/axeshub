import { NextResponse } from "next/server";
import { z } from "zod";
import { getAgentSupabaseClient, redactSecrets, resolveAgentIdentity } from "@/lib/agent/auth/rbac";
import { AgentStreamBus, formatSseChunk } from "@/lib/agent/events/stream-bus";
import { ApprovalError, ApprovalManager } from "@/lib/agent/hitl/approval-manager";
import {
  createSseResponse,
  handleAgentRouteError,
  wantsEventStream,
} from "@/lib/agent/http/responses";

export const dynamic = "force-dynamic";

const ApproveSchema = z.object({
  approvalId: z.string().uuid().optional(),
  typedConfirmation: z.string().max(120).optional(),
  stream: z.boolean().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ runId: string }> }
) {
  try {
    const { runId } = await context.params;
    const rawBody = await req.json().catch(() => ({}));
    const parsed = ApproveSchema.parse(rawBody);

    const identity = await resolveAgentIdentity(req);
    if (identity.roleMode === "PUBLIC_SHOPPER") {
      throw new ApprovalError("Forbidden: public shoppers cannot approve governance actions.", 403);
    }

    const supabase = getAgentSupabaseClient(identity);
    const manager = new ApprovalManager(supabase);
    const bus = new AgentStreamBus(supabase);

    if (wantsEventStream(req, parsed.stream)) {
      const encoder = new TextEncoder();
      let closed = false;

      const stream = new ReadableStream<Uint8Array>({
        start: async (controller) => {
          const push = (ev: import("@/lib/agent/types").TypedStreamEvent) => {
            if (closed) return;
            try {
              controller.enqueue(encoder.encode(formatSseChunk(ev)));
            } catch {
              closed = true;
            }
          };
          const finish = () => {
            if (closed) return;
            closed = true;
            try {
              controller.close();
            } catch {
              // ignore
            }
          };

          try {
            await manager.approveAndResume({
              runId,
              approvalId: parsed.approvalId,
              identity,
              typedConfirmation: parsed.typedConfirmation,
              bus,
              onEvent: push,
            });
            finish();
          } catch (err) {
            push({
              type: "run.error",
              seq: 999999,
              ts: new Date().toISOString(),
              code: err instanceof ApprovalError ? "APPROVAL_ERROR" : "RESUME_ERROR",
              message: redactSecrets(
                err instanceof Error ? err.message : "Failed approving action."
              ),
            });
            finish();
          }
        },
      });

      return createSseResponse(stream);
    }

    const result = await manager.approveAndResume({
      runId,
      approvalId: parsed.approvalId,
      identity,
      typedConfirmation: parsed.typedConfirmation,
      bus,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}
