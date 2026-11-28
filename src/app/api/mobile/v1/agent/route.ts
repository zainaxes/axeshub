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
  type AgentAttachment,
  type AgentExecutionMode,
  type AgentProviderId,
  type AgentReasoningLevel,
  type CanonicalMessage,
} from "@/lib/agent";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

async function transcribeAudioCommand(audioBase64: string, mimeType: string): Promise<string> {
  const cleanB64 = audioBase64.replace(/^data:[^;]+;base64,/, "").trim();
  const groqKey = process.env.GROQ_API_KEY;
  const geminiKey = process.env.AXES_PLATFORM_GEMINI_API_KEY || process.env.GEMINI_API_KEY;

  if (groqKey) {
    try {
      const bytes = Buffer.from(cleanB64, "base64");
      const ext = mimeType.includes("wav") ? "wav" : mimeType.includes("webm") ? "webm" : "m4a";
      const form = new FormData();
      form.append("file", new Blob([bytes], { type: mimeType || "audio/m4a" }), `voice.${ext}`);
      form.append("model", "whisper-large-v3-turbo");
      form.append("response_format", "json");

      const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
        method: "POST",
        headers: { Authorization: `Bearer ${groqKey}` },
        body: form,
      });
      if (res.ok) {
        const json = (await res.json()) as { text?: string };
        if (json?.text?.trim()) return json.text.trim();
      }
    } catch {
      // Fall through to Gemini audio transcription
    }
  }

  if (geminiKey) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: "Transcribe this voice command verbatim in plain text. Output only the spoken words." },
                { inlineData: { mimeType: mimeType || "audio/mp4", data: cleanB64 } },
              ],
            },
          ],
        }),
      }
    );
    if (res.ok) {
      const json = await res.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (typeof text === "string" && text.trim()) return text.trim();
    }
  }

  throw new Error("Voice transcription service unavailable. Please type your command.");
}

export async function GET(req: Request) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const conversationId = searchParams.get("conversationId")?.trim();

    if (conversationId) {
      const conv = await getAxesConversationWithMessages(ctx.client, ctx.storeId, conversationId);
      return NextResponse.json({ conversation: conv });
    }

    const conversations = await listAxesConversations(ctx.client, ctx.storeId);
    const creds = await resolveAxesAgentRuntimeCredentials(ctx.client, ctx.storeId);
    const defaultModel =
      creds.providerId === "gemini" && (!creds.modelId || creds.modelId.includes("3.8"))
        ? "gemini-2.5-flash"
        : creds.modelId || "gemini-2.5-flash";

    return NextResponse.json({
      conversations,
      hasApiKeyConfigured: Boolean(creds?.apiKey),
      providerId: creds?.providerId || "gemini",
      modelId: defaultModel,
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
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    if (body.action === "transcribe") {
      const audioBase64 = String(body.audioBase64 || "");
      const mimeType = String(body.mimeType || "audio/m4a");
      if (!audioBase64) {
        return NextResponse.json({ error: "Audio payload is required" }, { status: 400 });
      }
      const text = await transcribeAudioCommand(audioBase64, mimeType);
      return NextResponse.json({ text });
    }

    if (body.action === "cancel" && body.runId) {
      const { orchestrator } = createServerAgentRuntime({ client: ctx.client });
      await orchestrator.taskManager.requestCancel(ctx.storeId, String(body.runId));
      return NextResponse.json({ success: true, status: "cancel_requested" });
    }

    const rawPrompt = String(body.message || "").trim();
    const rawAttachments = Array.isArray(body.attachments) ? body.attachments : [];
    const attachments: AgentAttachment[] = rawAttachments
      .slice(0, 6)
      .filter((a: any) => a && typeof a.name === "string")
      .map((a: any) => ({
        id: String(a.id || crypto.randomUUID()),
        name: String(a.name).slice(0, 120),
        mimeType: String(a.mimeType || "application/octet-stream"),
        size: typeof a.sizeBytes === "number" ? a.sizeBytes : Number(a.size || 0),
        dataUrl: typeof a.dataUrl === "string" ? a.dataUrl : undefined,
        textPreview:
          typeof a.textExcerpt === "string"
            ? a.textExcerpt.slice(0, 8000)
            : typeof a.textPreview === "string"
              ? a.textPreview.slice(0, 8000)
              : undefined,
      }));

    if (!rawPrompt && attachments.length === 0) {
      return NextResponse.json({ error: "Message or attachment is required" }, { status: 400 });
    }

    const attachmentContext = attachments
      .filter((a) => a.textPreview)
      .map((a) => `[Attached File: ${a.name}]\n${a.textPreview}`)
      .join("\n\n");

    const prompt = [rawPrompt || "Analyze the attached files and help with my store.", attachmentContext]
      .filter(Boolean)
      .join("\n\n");

    const requestedProvider = (body.providerId || undefined) as AgentProviderId | undefined;
    const creds = await resolveAxesAgentRuntimeCredentials(
      ctx.client,
      ctx.storeId,
      requestedProvider
    );

    const providerId = (requestedProvider ||
      (creds.providerId !== "local" ? creds.providerId : creds.settings.providerId) ||
      "gemini") as AgentProviderId;
    const rawModelId = String(body.modelId || creds.modelId || creds.settings.modelId || "").trim();
    const modelId =
      providerId === "gemini" && (!rawModelId || rawModelId.includes("3.8"))
        ? "gemini-2.5-flash"
        : rawModelId || (providerId === "groq" ? "openai/gpt-oss-120b" : "gemini-2.5-flash");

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

    let conversationId = body.conversationId ? String(body.conversationId) : "";
    if (!conversationId) {
      const created = await createAxesConversation(ctx.client, ctx.storeId, ctx.userId, {
        title: (rawPrompt || attachments[0]?.name || "New conversation").slice(0, 60),
        modelId,
        contextScope: "store",
        agentRole: "dashboard",
      });
      conversationId = created.id;
    }

    await appendAxesMessage(ctx.client, ctx.storeId, conversationId, {
      role: "user",
      content: rawPrompt || `Attached ${attachments.length} file(s)`,
      attachments: attachments.map((a) => ({
        id: a.id,
        name: a.name,
        mimeType: a.mimeType,
        size: a.size,
        dataUrl: a.mimeType.startsWith("image/") ? undefined : undefined,
      })),
      status: "done",
      updateTitleIfDefault: (rawPrompt || attachments[0]?.name || "Store task").slice(0, 60),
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

    const rawMode = String(body.mode || creds.settings.defaultMode || "auto").toLowerCase();
    const modeMap: Record<string, AgentExecutionMode> = {
      auto: "auto",
      turbo: "turbo",
      build: "turbo",
      review: "review",
      plan: "review",
      default: "default",
      ask: "default",
    };
    const mode: AgentExecutionMode = modeMap[rawMode] || "auto";
    const reasoningLevel = (["low", "medium", "high"].includes(String(body.reasoningLevel))
      ? String(body.reasoningLevel)
      : rawMode === "plan" || rawMode === "review"
        ? "high"
        : creds.settings.reasoningLevel || "medium") as AgentReasoningLevel;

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
      attachments,
      providerId,
      modelId,
      apiKey: creds.apiKey,
      customBaseUrl: creds.customBaseUrl,
      mode,
      reasoningLevel,
      requireHighRiskConfirmation: creds.settings.requireHighRiskConfirmation,
      customSystemInstructions: creds.settings.customSystemInstructions,
      storeProfile,
      client: ctx.client,
    });

    const replyText = redactSecrets(run.finalReply || run.errorMessage || "Operation completed.");
    const steps = run.toolHistory.map((t) => ({
      id: t.id,
      label: t.toolName,
      detail: redactSecrets(t.message || ""),
      toolName: t.fnName,
      status: t.success ? ("done" as const) : ("error" as const),
      durationMs: t.durationMs,
    }));

    await appendAxesMessage(ctx.client, ctx.storeId, conversationId, {
      role: "assistant",
      content: replyText,
      steps,
      status: "done",
    });

    return NextResponse.json({
      conversationId,
      runId: run.id,
      reply: replyText,
      steps,
      toolHistory: run.toolHistory.map((t) => ({
        id: t.id,
        toolName: t.toolName,
        fnName: t.fnName,
        success: t.success,
        message: redactSecrets(t.message || ""),
      })),
      mode,
      providerId,
      modelId,
      usedToday: usage.usedToday + 1,
      dailyLimit: Number.isFinite(usage.dailyLimit) ? usage.dailyLimit : null,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: redactSecrets(err?.message || "Agent execution failed") },
      { status: 500 }
    );
  }
}
