import { NextResponse } from "next/server";
import { z } from "zod";
import { getStoreAndClient } from "@/lib/current-store";
import { resolveAxesAgentRuntimeCredentials } from "@/lib/axes-agent/store-sync";
import {
  createServerAgentRuntime,
  createSseResponseStream,
  getGlobalAgentEventManager,
  redactSecrets,
} from "@/lib/agent";

export const dynamic = "force-dynamic";

const ApproveSchema = z.object({
  approved: z.boolean(),
  stream: z.boolean().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ runId: string }> }
) {
  try {
    const { ctx, storeId, client, userId, userEmail } = await getStoreAndClient();
    const { runId } = await context.params;

    const rawBody = await req.json().catch(() => null);
    const parsed = ApproveSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Invalid request payload. Expected { approved: boolean }." },
        { status: 400 }
      );
    }

    const { orchestrator, providerRegistry, repository } = createServerAgentRuntime({ client });
    const existing = await repository.getRun(storeId, runId);

    if (!existing) {
      return NextResponse.json({ success: false, error: "Agent run not found." }, { status: 404 });
    }
    if (existing.status !== "waiting_approval") {
      return NextResponse.json(
        { success: false, error: `Run is currently "${existing.status}" and is not awaiting approval.` },
        { status: 400 }
      );
    }

    const creds = await resolveAxesAgentRuntimeCredentials(client, storeId, existing.providerId);
    const apiKey = creds.apiKey;
    const customBaseUrl = creds.customBaseUrl;
    const customSystemInstructions = creds.settings.customSystemInstructions;
    const requireHighRiskConfirmation = creds.settings.requireHighRiskConfirmation;

    if (parsed.data.approved) {
      if (existing.providerId !== "local" && !apiKey) {
        return NextResponse.json(
          {
            success: false,
            error: `Cannot resume run: API key for provider "${existing.providerId}" is missing.`,
          },
          { status: 400 }
        );
      }
      if (!providerRegistry.get(existing.providerId)) {
        return NextResponse.json(
          {
            success: false,
            error: `Cannot resume run: provider adapter "${existing.providerId}" is not registered.`,
          },
          { status: 501 }
        );
      }
    }

    const storeProfile = await repository.getStoreProfile(storeId);
    const wantsStream =
      parsed.data.stream === true || req.headers.get("accept")?.includes("text/event-stream");

    const resumePromise = orchestrator.resumeRun({
      storeId,
      runId,
      approved: parsed.data.approved,
      apiKey,
      customBaseUrl,
      actor: {
        storeId,
        storeName: ctx.storeName,
        storeSlug: ctx.storeSlug,
        userId,
        userEmail,
        isSuperAdmin: ctx.isSuperAdmin,
      },
      client,
      requireHighRiskConfirmation,
      customSystemInstructions,
      storeProfile,
    });

    if (wantsStream) {
      const eventManager = getGlobalAgentEventManager();
      const pastEvents = await repository.listEvents(storeId, runId, 0);
      if (pastEvents.length > 0) {
        eventManager.seedSeq(runId, pastEvents[pastEvents.length - 1].seq);
      }

      const stream = createSseResponseStream({
        runId,
        eventManager,
      });

      resumePromise.catch(async (err) => {
        const msg = redactSecrets(err instanceof Error ? err.message : String(err));
        await orchestrator.traceManager.emitTraceEvent(runId, storeId, "run.error", { error: msg });
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        },
      });
    }

    const run = await resumePromise;
    return NextResponse.json({ success: true, run });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to process approval";
    const status = message.toLowerCase().includes("no store associated") ? 401 : 500;
    return NextResponse.json({ success: false, error: redactSecrets(message) }, { status });
  }
}
