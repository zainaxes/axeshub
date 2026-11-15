import crypto from "crypto";
import { NextResponse } from "next/server";
import { getStoreAndClient } from "@/lib/current-store";
import {
  appendAxesMessage,
  checkAndIncrementDailyUsage,
  createAxesConversation,
  getAxesConversationWithMessages,
  listAxesCustomizations,
  pushAxesNotification,
  resolveAxesAgentRuntimeCredentials,
} from "@/lib/axes-agent/store-sync";
import {
  createServerAgentRuntime,
  detectStoreBusinessProfile,
  redactSecrets,
  type AgentExecutionMode,
  type AgentProviderId,
  type AgentReasoningLevel,
  type AgentRunRecord,
  type CanonicalMessage,
} from "@/lib/agent";

export const maxDuration = 120;
export const dynamic = "force-dynamic";

function mapRunToLegacyResponse(run: AgentRunRecord) {
  const steps = run.toolHistory.map((t) => {
    let command: string | undefined = undefined;
    if (t.args && typeof t.args === "object") {
      if ("command" in t.args && typeof t.args.command === "string") {
        command = t.args.command;
      }
    }
    return {
      id: t.id,
      label: t.toolName,
      detail: t.message,
      toolName: t.fnName,
      status: t.success ? ("done" as const) : ("error" as const),
      durationMs: t.durationMs,
      args: t.args,
      command,
    };
  });

  const toolCalls = run.toolHistory.map((t) => ({
    name: t.fnName,
    args: t.args,
    resultSummary: t.message,
    ok: t.success,
  }));

  let builderPatch: any = null;
  let catalogMutated = false;

  for (const rec of run.toolHistory) {
    if (!rec.success) continue;
    if (rec.mutated) catalogMutated = true;
    const summaryData = (rec.dataSummary || {}) as Record<string, any>;
    if (rec.fnName === "builder_apply_canvas_edit") {
      builderPatch = {
        action: summaryData.action || "replace_page",
        html: summaryData.html,
        css: summaryData.css,
        stylePatch: summaryData.stylePatch,
        externalLibraries: summaryData.externalLibraries,
      };
    } else if (rec.fnName === "storefront_page_save_or_publish" && summaryData.slug) {
      builderPatch = {
        action: "replace_page",
        targetSlug: summaryData.slug,
        pagesUpdated: [
          {
            slug: summaryData.slug,
            title: summaryData.title || summaryData.slug,
            liveUrl: summaryData.liveUrl || "",
          },
        ],
      };
    }
  }

  const pendingApproval =
    run.status === "waiting_approval" && run.pendingApproval
      ? {
          id: run.pendingApproval.approvalId,
          actionTitle: run.pendingApproval.actionTitle,
          summary: run.pendingApproval.summary,
          commandId: run.pendingApproval.calls[0]?.toolName,
          riskLevel: run.pendingApproval.riskLevel,
          payload: {
            runId: run.id,
            approvedToolBatch: run.pendingApproval.calls.map((c) => ({
              toolName: c.fnName,
              args: c.args,
            })),
          },
        }
      : null;

  const status =
    run.status === "waiting_approval"
      ? ("waiting_approval" as const)
      : run.status === "failed"
        ? ("error" as const)
        : ("done" as const);

  return {
    status,
    reply: run.finalReply || run.errorMessage || "Completed.",
    thinking: run.thinkingSummary,
    steps,
    toolCalls,
    pendingApproval,
    builderPatch,
    catalogMutated,
  };
}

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
    let existingHistory: CanonicalMessage[] = [];
    let waitingRunIdFromHistory = "";

    // Determine Agent Role:
    // If in builder or explicitly specified as builder, role = "builder", else "dashboard"
    const agentRole = body.agentRole === "builder" || body.builderContext?.inBuilder ? "builder" : "dashboard";

    if (conversationId) {
      const conv = await getAxesConversationWithMessages(client, storeId, conversationId);
      if (conv) {
        existingHistory = (conv.messages || [])
          .filter((m) => m.role === "user" || m.role === "assistant")
          .slice(-16)
          .map((m) => ({
            id: m.id,
            role: m.role as "user" | "assistant",
            parts: [{ type: "text", text: m.content }],
            createdAt: m.createdAt,
          }));
        const waitingMsg = [...(conv.messages || [])]
          .reverse()
          .find((m) => m.status === "waiting_approval" && (m.pendingApproval?.payload as any)?.runId);
        waitingRunIdFromHistory = String((waitingMsg?.pendingApproval?.payload as any)?.runId || "");

        // If conversation exists in fallback but not in database table, sync or promote it
        const { data: dbExists } = await client
          .from("axes_agent_conversations")
          .select("id")
          .eq("id", conversationId)
          .maybeSingle();

        if (!dbExists) {
          // Try inserting into database so foreign key constraints on agent_runs are satisfied
          const syncRes = await client.from("axes_agent_conversations").insert({
            id: conversationId,
            store_id: storeId,
            user_id: ctx.userId,
            title: conv.title || "New conversation",
            model: conv.modelId || "gemini-3.8-flash",
            created_at: conv.createdAt,
            updated_at: conv.updatedAt,
          });

          if (syncRes.error) {
            // If ID-specific insert fails, create a fresh persistent conversation
            const freshConv = await createAxesConversation(client, storeId, ctx.userId, {
              title: conv.title,
              mode: conv.mode,
              modelId: conv.modelId,
              reasoningLevel: conv.reasoningLevel,
              contextScope: conv.contextScope,
            });
            conversationId = freshConv.id;
          }
        }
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
        contextScope: agentRole === "builder" ? "builder" : "store",
        agentRole,
      });
      conversationId = conv.id;
    }

    if (prompt) {
      await appendAxesMessage(client, storeId, conversationId, {
        role: "user",
        content: prompt,
        attachments: Array.isArray(body.attachments) ? body.attachments : [],
        status: "done",
        updateTitleIfDefault: prompt.slice(0, 72),
      });
    }

    // FAST-PATH CHITCHAT INTENT ROUTING:
    // If the prompt is simple chitchat (e.g. "hi", "hello", "what can you do") and not an action,
    // stream immediately without running the heavy multi-tool reasoning pipeline.
    const isChitchat =
      !approvedToolBatch &&
      !rejectedApproval &&
      Boolean(
        prompt &&
          prompt.length < 50 &&
          /^(hi|hello|hey|hola|greetings|how are you|who are you|what can you do|good morning|good evening|test)\b/i.test(
            prompt.trim()
          )
      );

    if (isChitchat) {
      const fastReply =
        `Hello! I am your Axes Agent — your senior ecommerce architect, full-stack engineer, and 3D designer. ` +
        `I can create and customize your entire store, design interactive 3D WebGL showcases, add or reorder sections in Puck, ` +
        `manage your catalog, and launch sales directly. How can I help you elevate your store today?`;

      const assistantMsg = await appendAxesMessage(client, storeId, conversationId, {
        role: "assistant",
        content: fastReply,
        steps: [],
        toolCalls: [],
        status: "done",
      });

      return NextResponse.json({
        success: true,
        conversationId,
        message: assistantMsg,
        status: "done",
        steps: [],
        toolCalls: [],
        usage: { totalTokens: 35, estimatedCostUsd: 0 },
      });
    }

    const requestedProvider = (body.providerOverride || undefined) as AgentProviderId | undefined;
    const creds = await resolveAxesAgentRuntimeCredentials(client, storeId, requestedProvider);
    const providerId = (requestedProvider ||
      (creds.providerId !== "local" ? creds.providerId : creds.settings.providerId) ||
      "gemini") as AgentProviderId;
    const modelId = String(body.modelId || creds.modelId || creds.settings.modelId || "").trim();

    // Built-in Daily Free Tier Limit Enforcement (Zero Cost Constraint)
    const usageCheck = await checkAndIncrementDailyUsage(client, storeId, creds.keySource);
    if (!usageCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: usageCheck.reason,
          quotaExceeded: true,
          usedToday: usageCheck.usedToday,
          dailyLimit: usageCheck.dailyLimit,
        },
        { status: 429 }
      );
    }

    if (!modelId) {
      return NextResponse.json(
        {
          success: false,
          error: `No model configured for "${providerId}". Select a model in Axes Agent Settings.`,
        },
        { status: 400 }
      );
    }
    if (providerId !== "local" && !creds.apiKey) {
      return NextResponse.json(
        {
          success: false,
          error: `No API key configured for "${providerId}". Save your BYOK key in Axes Agent Settings.`,
        },
        { status: 400 }
      );
    }

    const { orchestrator, providerRegistry, repository } = createServerAgentRuntime({ client });
    if (!providerRegistry.get(providerId)) {
      return NextResponse.json(
        {
          success: false,
          error: `Provider adapter "${providerId}" is not available in runtime.`,
        },
        { status: 501 }
      );
    }

    let storeProfile = await repository.getStoreProfile(storeId);
    if (!storeProfile) {
      storeProfile = await detectStoreBusinessProfile({ client, storeId });
      await repository.saveStoreProfile(storeProfile);
    }

    const customizations = await listAxesCustomizations(client, storeId);
    const activeDirectives = customizations
      .filter((c) => c.isEnabled && (c.kind === "skill" || c.kind === "rule"))
      .map((c) => `- [${c.kind.toUpperCase()}: ${c.name}] ${c.description}\n  ${c.content}`)
      .join("\n");
    const activeMcps = customizations
      .filter((c) => c.isEnabled && c.kind === "mcp")
      .map((c) => `- MCP "${c.name}" (slug: ${c.slug}): ${c.description}`)
      .join("\n");

    const actor = {
      storeId,
      storeName: ctx.storeName,
      storeSlug: ctx.storeSlug,
      userId: ctx.userId,
      userEmail: ctx.userEmail,
      isSuperAdmin: ctx.isSuperAdmin,
    };

    const resumeRunId = String(body.runId || waitingRunIdFromHistory || "");
    let run: AgentRunRecord;

    if ((approvedToolBatch || rejectedApproval) && resumeRunId) {
      run = await orchestrator.resumeRun({
        storeId,
        runId: resumeRunId,
        approved: !rejectedApproval,
        apiKey: creds.apiKey,
        customBaseUrl: creds.customBaseUrl,
        actor,
        agentRole,
        client,
        requireHighRiskConfirmation: creds.settings.requireHighRiskConfirmation,
        customSystemInstructions: creds.settings.customSystemInstructions,
        activeSkillsSummary: [activeDirectives, activeMcps].filter(Boolean).join("\n\n"),
        storeProfile,
      });
    } else {
      const builderCtx = body.builderContext;
      const volatileBuilderBlock = builderCtx?.inBuilder
        ? [
            `ACTIVE PAGE BUILDER: slug="${builderCtx.pageSlug || "home"}", title="${builderCtx.pageTitle || "Home"}"`,
            builderCtx.selectedElement?.html
              ? `SELECTED ELEMENT (<${builderCtx.selectedElement.tagName || "div"}>): ${builderCtx.selectedElement.html.slice(0, 1500)}`
              : "No element selected; operate on full page via builder_apply_canvas_edit or storefront_page_save_or_publish.",
          ].join("\n")
        : undefined;

      run = await orchestrator.startRun({
        actor,
        agentRole,
        conversationId,
        prompt:
          prompt ||
          (approvedToolBatch ? "Execute the approved action and verify completion." : "Action declined."),
        history: existingHistory,
        attachments: Array.isArray(body.attachments) ? body.attachments : [],
        providerId,
        modelId,
        apiKey: creds.apiKey,
        customBaseUrl: creds.customBaseUrl,
        mode: (body.mode || creds.settings.defaultMode || "auto") as AgentExecutionMode,
        reasoningLevel: (body.reasoningLevel || creds.settings.reasoningLevel || "medium") as AgentReasoningLevel,
        requireHighRiskConfirmation: creds.settings.requireHighRiskConfirmation,
        customSystemInstructions: creds.settings.customSystemInstructions,
        activeSkillsSummary: [activeDirectives, activeMcps].filter(Boolean).join("\n\n"),
        volatileContextBlock: volatileBuilderBlock,
        inBuilder: Boolean(builderCtx?.inBuilder),
        hasMcpTools: activeMcps.length > 0,
        storeProfile,
        client,
      });
    }

    const mapped = mapRunToLegacyResponse(run);
    const persistedSteps = mapped.thinking
      ? [
          {
            id: crypto.randomUUID(),
            label: "Thinking",
            detail: mapped.thinking,
            toolName: "__thinking__",
            status: "done" as const,
          },
          ...mapped.steps,
        ]
      : mapped.steps;

    const assistantMsg = await appendAxesMessage(client, storeId, conversationId, {
      role: "assistant",
      content: mapped.reply,
      thinking: mapped.thinking,
      steps: persistedSteps,
      toolCalls: mapped.toolCalls,
      pendingApproval: mapped.pendingApproval,
      status: mapped.status,
    });

    if (mapped.status === "waiting_approval" && body.notifyIfMinimized) {
      await pushAxesNotification(client, storeId, {
        conversationId,
        title: "Axes Agent needs approval",
        message: mapped.pendingApproval?.actionTitle || "Review pending action",
        status: "needs_approval",
      }).catch(() => {});
    }

    return NextResponse.json({
      success: mapped.status !== "error",
      runId: run.id,
      conversationId,
      message: assistantMsg,
      status: mapped.status,
      steps: mapped.steps,
      toolCalls: mapped.toolCalls,
      pendingApproval: mapped.pendingApproval,
      builderPatch: mapped.builderPatch,
      catalogMutated: mapped.catalogMutated,
      usage: run.usage,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Axes Agent request failed.";
    return NextResponse.json({ success: false, error: redactSecrets(message) }, { status: 500 });
  }
}
