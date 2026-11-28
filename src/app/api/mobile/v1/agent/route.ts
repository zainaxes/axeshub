import { NextResponse } from "next/server";
import { resolveMobileStoreContext } from "@/lib/mobile/auth";
import {
  appendAxesMessage,
  checkAndIncrementDailyUsage,
  createAxesConversation,
  getAxesConversationWithMessages,
  listAxesConversations,
  resolveAxesAgentRuntimeCredentials,
} from "@/lib/axes-agent/store-sync";
import {
  createServerAgentRuntime,
  detectStoreBusinessProfile,
  redactSecrets,
  type AgentExecutionMode,
  type AgentProviderId,
  type AgentReasoningLevel,
  type CanonicalMessage,
} from "@/lib/agent";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET(req: Request) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const conversationId = searchParams.get("conversationId")?.trim();

    if (conversationId) {
      const conv = await getAxesConversationWithMessages(
        ctx.client,
        ctx.storeId,
        conversationId
      );
      return NextResponse.json({ conversation: conv });
    }

    const conversations = await listAxesConversations(ctx.client, ctx.storeId);
    const creds = await resolveAxesAgentRuntimeCredentials(ctx.client, ctx.storeId);
    return NextResponse.json({
      conversations,
      hasApiKeyConfigured: Boolean(creds?.apiKey),
      providerId: creds?.providerId || "gemini",
      modelId: creds?.modelId || "gemini-2.5-flash",
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: redactSecrets(err?.message || "Failed loading agent data") },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json().catch(() => null);
    const prompt = String(body?.message || "").trim();
    if (!prompt) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    const requestedProvider = (body?.providerId || undefined) as AgentProviderId | undefined;
    const creds = await resolveAxesAgentRuntimeCredentials(
      ctx.client,
      ctx.storeId,
      requestedProvider
    );

    const providerId = (requestedProvider ||
      (creds.providerId !== "local" ? creds.providerId : creds.settings.providerId) ||
      "gemini") as AgentProviderId;
    const modelId = String(body?.modelId || creds.modelId || creds.settings.modelId || "").trim();

    if (!creds?.apiKey && providerId !== "local") {
      return NextResponse.json(
        {
          error:
            "No AI provider API key is configured for this store. Add your Gemini, OpenAI, Anthropic, or OpenRouter key in Axes Agent Settings.",
        },
        { status: 400 }
      );
    }

    const usage = await checkAndIncrementDailyUsage(ctx.client, ctx.storeId, creds.keySource);
    if (!usage.allowed) {
      return NextResponse.json(
        { error: usage.reason || "Daily agent request limit reached for your current plan." },
        { status: 429 }
      );
    }

    let conversationId = body?.conversationId ? String(body.conversationId) : "";
    if (!conversationId) {
      const created = await createAxesConversation(ctx.client, ctx.storeId, ctx.userId, {
        title: prompt.slice(0, 60),
        modelId,
        contextScope: "store",
        agentRole: "dashboard",
      });
      conversationId = created.id;
    }

    await appendAxesMessage(ctx.client, ctx.storeId, conversationId, {
      role: "user",
      content: prompt,
      status: "done",
      updateTitleIfDefault: prompt.slice(0, 60),
    });

    const conv = await getAxesConversationWithMessages(ctx.client, ctx.storeId, conversationId);
    const history: CanonicalMessage[] = (conv?.messages || [])
      .filter((m) => m.role === "user" || m.role === "assistant")
      .slice(-12)
      .map((m) => ({
        id: m.id,
        role: m.role as "user" | "assistant",
        parts: [{ type: "text", text: String(m.content || "") }],
        createdAt: m.createdAt,
      }));

    const { orchestrator, repository } = createServerAgentRuntime({ client: ctx.client });

    let storeProfile = await repository.getStoreProfile(ctx.storeId);
    if (!storeProfile) {
      storeProfile = await detectStoreBusinessProfile({ client: ctx.client, storeId: ctx.storeId });
      await repository.saveStoreProfile(storeProfile);
    }

    const run = await orchestrator.startRun({
      actor: {
        storeId: ctx.storeId,
        storeName: ctx.storeName,
        storeSlug: ctx.storeSlug,
        userId: ctx.userId,
        userEmail: ctx.userEmail,
        isSuperAdmin: ctx.isSuperAdmin,
      },
      agentRole: "dashboard",
      conversationId,
      prompt,
      history,
      providerId,
      modelId: modelId || "gemini-2.5-flash",
      apiKey: creds.apiKey,
      customBaseUrl: creds.customBaseUrl,
      mode: (creds.settings.defaultMode || "auto") as AgentExecutionMode,
      reasoningLevel: (creds.settings.reasoningLevel || "medium") as AgentReasoningLevel,
      requireHighRiskConfirmation: creds.settings.requireHighRiskConfirmation,
      customSystemInstructions: creds.settings.customSystemInstructions,
      storeProfile,
      client: ctx.client,
    });

    const replyText = redactSecrets(run.finalReply || run.errorMessage || "Operation completed.");
    const steps = run.toolHistory.map((t) => ({
      id: t.id,
      label: t.toolName,
      detail: t.message,
      toolName: t.fnName,
      status: t.success ? ("done" as const) : ("error" as const),
    }));

    await appendAxesMessage(ctx.client, ctx.storeId, conversationId, {
      role: "assistant",
      content: replyText,
      steps,
      status: "done",
    });

    return NextResponse.json({
      conversationId,
      reply: replyText,
      toolHistory: run.toolHistory.map((t) => ({
        id: t.id,
        toolName: t.toolName,
        success: t.success,
        message: t.message,
      })),
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: redactSecrets(err?.message || "Agent execution failed") },
      { status: 500 }
    );
  }
}
