import { NextResponse } from "next/server";
import { z } from "zod";
import { redactSecrets } from "@/lib/agent/auth/rbac";
import { formatSseChunk } from "@/lib/agent/events/stream-bus";
import { tryHandleHitlSlashCommand } from "@/lib/agent/hitl/slash-commands";
import { AgentRunService } from "@/lib/agent/runtime/run-service";
import { createSseResponse, wantsEventStream } from "@/lib/agent/http/responses";
import type {
  AgentIdentity,
  ExecutionMode,
  ModelTier,
  ProviderId,
  TypedStreamEvent,
} from "@/lib/agent/types";
import type { SupabaseClient } from "@supabase/supabase-js";

export const RunRequestSchema = z.object({
  threadId: z.string().uuid().optional(),
  message: z.string().trim().min(1).max(16000),
  executionMode: z.enum(["default", "auto", "turbo"]).optional(),
  providerId: z
    .enum(["google", "gemini", "openai", "anthropic", "groq", "openrouter", "custom"])
    .optional(),
  modelId: z.string().max(120).nullable().optional(),
  forceTier: z.enum(["tier0", "tier1", "tier2"]).nullable().optional(),
  currentRoute: z.string().max(200).nullable().optional(),
  requestedRoleMode: z.enum(["PUBLIC_SHOPPER", "PUBLIC_MERCHANT", "FOUNDER_OWNER"]).optional(),
  mentions: z
    .array(
      z.object({
        kind: z.string().max(32),
        id: z.string().max(128),
        label: z.string().max(160),
      })
    )
    .max(20)
    .optional(),
  attachments: z
    .array(
      z.object({
        id: z.string().max(128).optional(),
        name: z.string().max(200),
        mimeType: z.string().max(100),
        extractedText: z.string().max(60000).optional(),
      })
    )
    .max(8)
    .optional(),
  extraPageContext: z.record(z.string(), z.unknown()).nullable().optional(),
  stream: z.boolean().optional(),
});

export type ParsedRunRequest = z.infer<typeof RunRequestSchema>;

export async function executeRunHttpResponse(params: {
  req: Request;
  identity: AgentIdentity;
  supabase: SupabaseClient;
  input: ParsedRunRequest;
  defaultStream?: boolean;
}): Promise<Response> {
  const shouldStream = wantsEventStream(
    params.req,
    params.input.stream ?? params.defaultStream
  );

  if (shouldStream) {
    const encoder = new TextEncoder();
    let streamClosed = false;

    const stream = new ReadableStream<Uint8Array>({
      start: async (controller) => {
        const pushEvent = (ev: TypedStreamEvent) => {
          if (streamClosed) return;
          try {
            controller.enqueue(encoder.encode(formatSseChunk(ev)));
          } catch {
            streamClosed = true;
          }
        };

        const closeStream = () => {
          if (streamClosed) return;
          streamClosed = true;
          try {
            controller.close();
          } catch {
            // already closed
          }
        };

        try {
          const inlineRes = await tryHandleHitlSlashCommand({
            message: params.input.message,
            identity: params.identity,
            supabase: params.supabase,
            threadId: params.input.threadId,
            onEvent: pushEvent,
          });

          if (inlineRes) {
            closeStream();
            return;
          }

          const service = new AgentRunService(params.supabase);
          await service.executeRun(
            {
              identity: params.identity,
              supabase: params.supabase,
              threadId: params.input.threadId,
              message: params.input.message,
              executionMode: (params.input.executionMode || "auto") as ExecutionMode,
              providerId: params.input.providerId as ProviderId | undefined,
              modelId: params.input.modelId,
              forceTier: params.input.forceTier as ModelTier | null | undefined,
              currentRoute: params.input.currentRoute,
              mentions: params.input.mentions,
              attachments: params.input.attachments,
              extraPageContext: params.input.extraPageContext,
            },
            { onEvent: pushEvent }
          );
          closeStream();
        } catch (err) {
          const message = redactSecrets(
            err instanceof Error ? err.message : "Run stream failed."
          );
          pushEvent({
            type: "run.error",
            seq: 999999,
            ts: new Date().toISOString(),
            code: "STREAM_ERROR",
            message,
          });
          closeStream();
        }
      },
    });

    return createSseResponse(stream);
  }

  // Non-streaming JSON response
  const inlineRes = await tryHandleHitlSlashCommand({
    message: params.input.message,
    identity: params.identity,
    supabase: params.supabase,
    threadId: params.input.threadId,
  });

  if (inlineRes) {
    return NextResponse.json({
      ok: true,
      runId: inlineRes.runId,
      threadId: inlineRes.threadId,
      status: inlineRes.status,
      reply: inlineRes.finalText,
      approvalId: inlineRes.approvalId,
      undoAuditId: inlineRes.undoAuditId,
    });
  }

  const service = new AgentRunService(params.supabase);
  const outcome = await service.executeRun({
    identity: params.identity,
    supabase: params.supabase,
    threadId: params.input.threadId,
    message: params.input.message,
    executionMode: (params.input.executionMode || "auto") as ExecutionMode,
    providerId: params.input.providerId as ProviderId | undefined,
    modelId: params.input.modelId,
    forceTier: params.input.forceTier as ModelTier | null | undefined,
    currentRoute: params.input.currentRoute,
    mentions: params.input.mentions,
    attachments: params.input.attachments,
    extraPageContext: params.input.extraPageContext,
  });

  return NextResponse.json({
    ok: true,
    runId: outcome.runId,
    threadId: outcome.threadId,
    status: outcome.status,
    reply: outcome.finalText,
    metrics: outcome.metrics,
    approvalId: outcome.approvalId,
    events: outcome.events,
  });
}
