import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getStoreAndClient } from "@/lib/current-store";
import { resolveAxesAgentRuntimeCredentials } from "@/lib/axes-agent/store-sync";
import {
  createServerAgentRuntime,
  createSseResponseStream,
  detectStoreBusinessProfile,
  getGlobalAgentEventManager,
  redactSecrets,
  type AgentProviderId,
} from "@/lib/agent";

export const dynamic = "force-dynamic";

const StartRunSchema = z.object({
  prompt: z.string().trim().min(1, "Prompt is required").max(32000),
  conversationId: z.string().uuid().optional().nullable(),
  providerId: z
    .enum(["gemini", "openai", "anthropic", "openrouter", "custom", "local"])
    .optional(),
  modelId: z.string().trim().min(1).max(200).optional(),
  mode: z.enum(["turbo", "auto", "review", "default"]).optional(),
  reasoningLevel: z.enum(["low", "medium", "high"]).optional(),
  inBuilder: z.boolean().optional(),
  requireHighRiskConfirmation: z.boolean().optional(),
  stream: z.boolean().optional(),
  limits: z
    .object({
      maxIterations: z.number().int().min(1).max(40).optional(),
      maxTokensPerRun: z.number().int().min(1000).max(2_000_000).optional(),
      maxCostUsdPerRun: z.number().min(0.01).max(100).optional(),
      dailyStoreCostLimitUsd: z.number().min(0.05).max(1000).optional(),
      runTimeoutMs: z.number().int().min(5000).max(300_000).optional(),
    })
    .optional(),
  attachments: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        mimeType: z.string(),
        size: z.number(),
        dataUrl: z.string().optional(),
        textPreview: z.string().optional(),
      })
    )
    .optional(),
});

function authStatusForError(message: string): number {
  const lower = message.toLowerCase();
  if (lower.includes("no store associated") || lower.includes("unauthorized")) {
    return 401;
  }
  return 500;
}

export async function GET(req: Request) {
  try {
    const { storeId, client } = await getStoreAndClient();
    const { searchParams } = new URL(req.url);
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 30)));
    const { repository } = createServerAgentRuntime({ client });
    const runs = await repository.listRuns(storeId, limit);
    return NextResponse.json({ success: true, runs });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to list agent runs";
    return NextResponse.json(
      { success: false, error: redactSecrets(message) },
      { status: authStatusForError(message) }
    );
  }
}

export async function POST(req: Request) {
  try {
    const { ctx, storeId, client, userId, userEmail } = await getStoreAndClient();
    const rawBody = await req.json().catch(() => null);
    const parsed = StartRunSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).join("; "),
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const creds = await resolveAxesAgentRuntimeCredentials(client, storeId, input.providerId);
    const selectedProvider = (input.providerId ||
      (creds.providerId !== "local" ? creds.providerId : creds.settings.providerId) ||
      "gemini") as AgentProviderId;
    const selectedModel = (input.modelId || creds.modelId || creds.settings.modelId || "").trim();

    if (!selectedModel) {
      return NextResponse.json(
        {
          success: false,
          error: `No model selected for provider "${selectedProvider}". Configure a model in Axes Agent settings.`,
        },
        { status: 400 }
      );
    }

    if (selectedProvider !== "local" && !creds.apiKey) {
      return NextResponse.json(
        {
          success: false,
          error: `No API key configured for provider "${selectedProvider}". Add your BYOK key in Axes Agent settings.`,
        },
        { status: 400 }
      );
    }

    const { orchestrator, providerRegistry, repository } = createServerAgentRuntime({ client });

    // Ensure runtime does not silently fall back or start an unbacked run if provider adapter isn't registered yet
    if (!providerRegistry.get(selectedProvider)) {
      return NextResponse.json(
        {
          success: false,
          error: `Model provider adapter "${selectedProvider}" is not registered in this runtime configuration.`,
        },
        { status: 501 }
      );
    }

    let storeProfile = await repository.getStoreProfile(storeId);
    const isStale =
      !storeProfile ||
      Date.now() - new Date(storeProfile.updatedAt).getTime() > 12 * 60 * 60 * 1000;
    if (isStale) {
      storeProfile = await detectStoreBusinessProfile({ client, storeId });
      await repository.saveStoreProfile(storeProfile);
    }
    const runId = crypto.randomUUID();

    const actor = {
      storeId,
      storeName: ctx.storeName,
      storeSlug: ctx.storeSlug,
      userId,
      userEmail,
      isSuperAdmin: ctx.isSuperAdmin,
    };

    const wantsStream =
      input.stream === true || req.headers.get("accept")?.includes("text/event-stream");

    const runPromise = orchestrator.startRun({
      runId,
      actor,
      conversationId: input.conversationId,
      prompt: input.prompt,
      attachments: input.attachments,
      providerId: selectedProvider,
      modelId: selectedModel,
      apiKey: creds.apiKey,
      customBaseUrl: creds.customBaseUrl,
      mode: input.mode || creds.settings.defaultMode || "auto",
      reasoningLevel: input.reasoningLevel || creds.settings.reasoningLevel || "medium",
      requireHighRiskConfirmation:
        input.requireHighRiskConfirmation ?? creds.settings.requireHighRiskConfirmation ?? true,
      customSystemInstructions: creds.settings.customSystemInstructions,
      inBuilder: input.inBuilder,
      storeProfile,
      limits: input.limits,
      client,
    });

    if (wantsStream) {
      const eventManager = getGlobalAgentEventManager();
      const stream = createSseResponseStream({
        runId,
        eventManager,
      });

      runPromise.catch(async (err) => {
        const msg = redactSecrets(err instanceof Error ? err.message : String(err));
        await orchestrator.traceManager.emitTraceEvent(runId, storeId, "run.error", { error: msg });
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
          "X-Agent-Run-Id": runId,
        },
      });
    }

    const run = await runPromise;
    return NextResponse.json({ success: true, run });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to start agent run";
    return NextResponse.json(
      { success: false, error: redactSecrets(message) },
      { status: authStatusForError(message) }
    );
  }
}
