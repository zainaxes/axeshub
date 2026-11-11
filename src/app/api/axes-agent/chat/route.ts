import { NextResponse } from "next/server";
import { getStoreAndClient } from "@/lib/current-store";
import { runAxesAgent } from "@/lib/axes-agent/agent-engine";
import {
  appendAxesMessage,
  createAxesConversation,
  getAxesConversationWithMessages,
  pushAxesNotification,
} from "@/lib/axes-agent/store-sync";
import type { ZedExecutionContext } from "@/lib/zed/types";

export const maxDuration = 120;
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const { storeId, client, ctx } = await getStoreAndClient();
    const body = await req.json();

    const prompt = String(body.prompt || "").trim();
    const approvedToolBatch = Array.isArray(body.approvedToolBatch)
      ? body.approvedToolBatch
      : undefined;
    const rejectedApproval = Boolean(body.rejectedApproval);

    if (!prompt && !approvedToolBatch && !rejectedApproval) {
      return NextResponse.json(
        { success: false, error: "Prompt is required." },
        { status: 400 }
      );
    }

    let conversationId = typeof body.conversationId === "string" ? body.conversationId : "";
    let existingHistory: Array<{ role: "user" | "assistant"; content: string }> = [];

    if (conversationId) {
      const conv = await getAxesConversationWithMessages(client, storeId, conversationId);
      if (conv) {
        existingHistory = (conv.messages || [])
          .filter((m) => m.role === "user" || m.role === "assistant")
          .map((m) => ({
            role: m.role as "user" | "assistant",
            content: m.content,
          }));
      } else {
        conversationId = "";
      }
    }

    if (!conversationId) {
      const conv = await createAxesConversation(client, storeId, ctx.userId, {
        title: (prompt || "New conversation").slice(0, 72),
        mode: body.mode,
        modelId: body.modelId,
        reasoningLevel: body.reasoningLevel,
        contextScope: body.builderContext?.inBuilder ? "builder" : "store",
      });
      conversationId = conv.id;
    }

    // Save user message if not purely a confirmation click
    if (prompt) {
      await appendAxesMessage(client, storeId, conversationId, {
        role: "user",
        content: prompt,
        attachments: Array.isArray(body.attachments) ? body.attachments : [],
        status: "done",
        updateTitleIfDefault: prompt.slice(0, 72),
      });
    }

    const zedCtx: ZedExecutionContext = {
      storeId,
      storeName: ctx.storeName,
      storeSlug: ctx.storeSlug,
      userId: ctx.userId,
      userEmail: ctx.userEmail,
      isSuperAdmin: ctx.isSuperAdmin,
      conversationId,
      client,
    };

    const result = await runAxesAgent({
      ctx: zedCtx,
      prompt: prompt || (approvedToolBatch ? "Execute approved actions" : "Cancel pending action"),
      history: existingHistory,
      mode: body.mode,
      modelId: body.modelId,
      reasoningLevel: body.reasoningLevel,
      providerOverride: body.providerOverride,
      attachments: Array.isArray(body.attachments) ? body.attachments : [],
      builderContext: body.builderContext,
      approvedToolBatch,
      rejectedApproval,
      notifyIfMinimized: Boolean(body.notifyIfMinimized),
    });

    const persistedSteps = result.thinking
      ? [
          {
            id: crypto.randomUUID(),
            label: "Thinking",
            detail: result.thinking,
            toolName: "__thinking__",
            status: "done" as const,
          },
          ...result.steps,
        ]
      : result.steps;

    const assistantMsg = await appendAxesMessage(client, storeId, conversationId, {
      role: "assistant",
      content: result.reply,
      thinking: result.thinking,
      steps: persistedSteps,
      toolCalls: result.toolCalls,
      pendingApproval: result.pendingApproval || null,
      status:
        result.status === "waiting_approval"
          ? "waiting_approval"
          : result.status === "error"
            ? "error"
            : "done",
    });

    if (result.status === "waiting_approval" && body.notifyIfMinimized) {
      await pushAxesNotification(client, storeId, {
        conversationId,
        title: "Axes Agent needs approval",
        message: result.pendingApproval?.actionTitle || "Review pending action",
        status: "needs_approval",
      }).catch(() => {});
    }

    return NextResponse.json({
      success: result.status !== "error",
      conversationId,
      message: assistantMsg,
      status: result.status,
      steps: result.steps,
      toolCalls: result.toolCalls,
      pendingApproval: result.pendingApproval || null,
      builderPatch: result.builderPatch || null,
      catalogMutated: Boolean(result.catalogMutated),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Axes Agent request failed.";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
