import { zedParser } from "@/lib/zed/parser";
import { checkCommandPermissions } from "@/lib/zed/permissions";
import { logZedMutation } from "@/lib/zed/audit";
import { sanitizeGeminiSchema } from "@/lib/agent/providers/types";
import {
  buildGeminiGenerationConfig,
  fetchGeminiWithResilience,
} from "@/lib/ai/gemini-client";
import type { ZedCommand, ZedExecutionContext, ZedToolResult } from "@/lib/zed/types";
import {
  getAllAxesAgentCommands,
  getAxesAgentCommandByToolName,
  toFunctionToolSchemas,
} from "./registry-bridge";
import {
  listAxesCustomizations,
  pushAxesNotification,
  resolveAxesAgentRuntimeCredentials,
} from "./store-sync";
import { formatStoreSnapshotHeader } from "./serialize";
import type {
  AxesAgentAttachment,
  AxesAgentCustomization,
  AxesAgentMode,
  AxesAgentPendingApproval,
  AxesAgentProviderId,
  AxesAgentRole,
  AxesAgentStep,
  AxesReasoningLevel,
} from "./types";

export interface BuilderCanvasContext {
  inBuilder: boolean;
  pageSlug?: string;
  pageTitle?: string;
  currentHtml?: string;
  selectedElement?: {
    tagName?: string;
    classes?: string[];
    html?: string;
  } | null;
}

export interface BuilderCanvasPatch {
  action: "replace_page" | "insert_section" | "replace_selected" | "update_styles";
  targetSlug?: string;
  html?: string;
  css?: string;
  stylePatch?: Record<string, string>;
  externalLibraries?: string[];
  pagesUpdated?: Array<{ slug: string; title: string; liveUrl: string }>;
}

export interface RunAxesAgentInput {
  ctx: ZedExecutionContext;
  prompt: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  agentRole?: AxesAgentRole;
  mode?: AxesAgentMode;
  modelId?: string;
  reasoningLevel?: AxesReasoningLevel;
  providerOverride?: AxesAgentProviderId;
  attachments?: AxesAgentAttachment[];
  builderContext?: BuilderCanvasContext;
  /** Used when resuming a Review/Auto approval step */
  approvedToolBatch?: Array<{ toolName: string; args: Record<string, any> }>;
  rejectedApproval?: boolean;
  notifyIfMinimized?: boolean;
}

export interface RunAxesAgentResult {
  status: "done" | "waiting_approval" | "error";
  reply: string;
  thinking?: string;
  steps: AxesAgentStep[];
  toolCalls: Array<{
    name: string;
    args?: Record<string, unknown>;
    resultSummary?: string;
    ok: boolean;
  }>;
  pendingApproval?: AxesAgentPendingApproval | null;
  builderPatch?: BuilderCanvasPatch | null;
  catalogMutated?: boolean;
}

function buildAgentSystemPrompt(params: {
  ctx: ZedExecutionContext;
  mode: AxesAgentMode;
  agentRole: AxesAgentRole;
  reasoningLevel: AxesReasoningLevel;
  customizations: AxesAgentCustomization[];
  customSystemInstructions: string;
  builderContext?: BuilderCanvasContext;
  snapshotText: string;
}): string {
  const {
    ctx,
    mode,
    agentRole,
    reasoningLevel,
    customizations,
    customSystemInstructions,
    builderContext,
    snapshotText,
  } = params;

  const activeSkills = customizations
    .filter((c) => c.isEnabled && (c.kind === "skill" || c.kind === "rule"))
    .map((c) => `- [${c.kind.toUpperCase()}: ${c.name}] ${c.description}\n  Directive: ${c.content}`)
    .join("\n");

  const activeMcps = customizations
    .filter((c) => c.isEnabled && c.kind === "mcp")
    .map((c) => `- MCP "${c.name}" (slug: ${c.slug}): ${c.description}`)
    .join("\n");

  const modeDirective =
    mode === "turbo"
      ? `MODE: TURBO (Maximum Autonomy). Think through the ENTIRE solution end-to-end and execute ALL required tool calls proactively in sequence/parallel without stopping to ask permission. If the user says "create a store" or "create a 3D ecommerce store", autonomously create categories, rich products, AND build & publish essential multi-page storefront pages (e.g. home, shop, about, contact or requested pages) using builder_save_or_publish_page.`
      : mode === "review"
        ? `MODE: REVIEW PERMISSION. Plan carefully and invoke tools cleanly; the runtime will automatically ask the merchant to approve mutating steps before executing them.`
        : mode === "auto"
          ? `MODE: AUTO. Execute clear, safe store and builder operations immediately. Ask only when key details are genuinely ambiguous or high-risk destructive actions require approval.`
          : `MODE: DEFAULT. Execute standard reads and clear edits smoothly, and respect confirmation gates on destructive/high-risk mutations.`;

  const builderSection = builderContext?.inBuilder
    ? `\nACTIVE PAGE BUILDER CONTEXT:
- Editing Page: "${builderContext.pageTitle || builderContext.pageSlug || "home"}" (slug: ${builderContext.pageSlug || "home"})
- Selected Component: ${
        builderContext.selectedElement?.html
          ? `<${builderContext.selectedElement.tagName || "div"}> classes="${(builderContext.selectedElement.classes || []).join(" ")}"\nSelected HTML:\n${builderContext.selectedElement.html.slice(0, 2500)}`
          : "None (operating at page/section/store level)"
      }
- Current Page HTML Snippet:\n${(builderContext.currentHtml || "").slice(0, 3500)}
- IMPORTANT BUILDER RULE: When the user asks to edit the selected element (button, icon, emoji, heading, color, font, text), insert a section, or redesign the page/store in the Page Builder, call \`builder_apply_canvas_edit\` (or \`builder_save_or_publish_page\` for additional pages) so the live visual canvas updates immediately!`
    : `\nCROSS-SCREEN BUILDER CAPABILITY: Even though the user is currently outside the Page Builder, you can still inspect, create, redesign, and publish single or multi-page storefronts (including 3D WebGL/Three.js stores) at any time using \`builder_save_or_publish_page\`, \`builder_list_pages\`, and \`builder_get_page\`.`;

  const roleMandate =
    agentRole === "builder"
      ? `AGENT ROLE: **Builder Agent** (Storefront Architect & 3D Designer)
MANDATE: You own visual storefront layout, 3D WebGL sections, pages, and theme components. Build high-converting, immersive pages.`
      : `AGENT ROLE: **Dashboard Agent** (Operations & Store Operator)
MANDATE: You own store management: products, inventory, orders, customer loyalty, marketing promotions, discounts, and analytics.
STRICT RESTRICTION: You are strictly forbidden from creating or modifying storefront pages, HTML, CSS, themes, or page canvases.`;

  return `You are **Axes Agent**, the flagship autonomous AI for **${ctx.storeName}** (slug: \`${ctx.storeSlug}\`, storefront: \`/s/${ctx.storeSlug}\`).

${roleMandate}

${modeDirective}
REASONING POWER: ${reasoningLevel.toUpperCase()}

LIVE STORE SNAPSHOT:
${snapshotText}
${agentRole === "builder" ? builderSection : ""}

UNCONSTRAINED STOREFRONT & ENGINEERING MANDATES:
1. **Single-Turn Batch Execution**: For multi-step tasks (e.g. creating categories + products + discounts + updating pages), DO NOT make 10 back-and-forth round-trips. Invoke \`system.execute_batch_plan\` with a single JSON plan and reference outputs using "$refKey.id" (e.g. "$c1.id").
2. **Terse High-Signal Output**: Avoid chatty conversational filler. Confirm actions in under 30 words with direct Markdown links:
   - Live Store: \`/s/${ctx.storeSlug}\` or \`/s/${ctx.storeSlug}/shop\`
   - Visual Builder: \`/builder?slug=[page]\`
   - Dashboard: \`/dashboard/products\` or \`/dashboard/orders\`
3. **Zero Artificial Limits**: Never tell the user a design, 3D scene, animation, BOGO campaign, loyalty flow, or store capability isn't supported. Fulfill every requirement using live store tools and modern web capabilities.
4. **Superior Modern Path**: If the user requests an older or conflicting pattern when a significantly stronger, faster, or more immersive approach exists (for example, WebGL/Three.js 3D product showcase + hardware-accelerated CSS motion instead of static boxes), choose the superior architecture and explain briefly why.
5. **3D & Interactive Storefronts**: When building 3D ecommerce stores or immersive sections, you may write complete self-contained HTML + CSS + inline \`<script type="module">\` (e.g., importing \`https://esm.sh/three@0.170.0\` or \`https://unpkg.com/three@0.170.0/build/three.module.js\`) and pass any store-specific CDN/ESM URLs in \`externalLibraries\`. Every library stays strictly isolated to this store (\`${ctx.storeId}\`).
6. **Live Store Bindings**: Use \`data-axes-product-grid="true" data-limit="8"\` for dynamic catalog grids, and link storefront CTAs to \`/s/${ctx.storeSlug}/shop\`, \`/s/${ctx.storeSlug}/cart\`, and \`/s/${ctx.storeSlug}/account\`.
7. **Accuracy First**: Always inspect real store data via tools before stating counts, prices, stock levels, order statuses, or customer counts. Never fabricate store metrics.

${activeSkills ? `ACTIVE STORE SKILLS & RULES:\n${activeSkills}\n` : ""}
${activeMcps ? `ACTIVE STORE MCP CONNECTORS:\n${activeMcps}\n` : ""}
${customSystemInstructions ? `MERCHANT CUSTOM INSTRUCTIONS:\n${customSystemInstructions}\n` : ""}`;
}

/**
 * Local in-session canvas edit pseudo-tool schema when running inside GrapesStudio
 */
const BUILDER_CANVAS_EDIT_TOOL = {
  fnName: "builder_apply_canvas_edit",
  description:
    "Apply a live visual edit directly onto the open Page Builder canvas (update selected component/button/icon/text/style, insert section, or replace full page HTML/CSS, plus optional store-isolated externalLibraries).",
  parameters: {
    type: "object",
    properties: {
      action: {
        type: "string",
        enum: ["replace_page", "insert_section", "replace_selected", "update_styles"],
        description: "Canvas edit operation",
      },
      html: {
        type: "string",
        description: "HTML markup for replace_page, insert_section, or replace_selected (may include <script type='module'> for 3D/interactive features)",
      },
      css: {
        type: "string",
        description: "Custom CSS rules and @keyframes",
      },
      stylePatchJson: {
        type: "string",
        description: "JSON string of CSS key-value style pairs for update_styles on the selected element, e.g. {\"color\":\"#fff\",\"font-size\":\"20px\"}",
      },
      externalLibraries: {
        type: "string",
        description: "Optional JSON array of CDN/ESM script or CSS URLs strictly scoped to this store",
      },
    },
    required: ["action"],
  },
};

function isMutatingTool(toolName: string, cmd?: ZedCommand): boolean {
  if (toolName === "builder_apply_canvas_edit") return true;
  if (toolName.startsWith("mcp_")) return true;
  if (!cmd) return false;
  return cmd.riskLevel !== "low" || Boolean(cmd.requiresConfirmation);
}

async function executeSingleTool(
  toolName: string,
  args: Record<string, any>,
  ctx: ZedExecutionContext,
  customizations: AxesAgentCustomization[]
): Promise<{ result: ZedToolResult; builderPatch?: BuilderCanvasPatch }> {
  // 1. Live Page Builder canvas edit
  if (toolName === "builder_apply_canvas_edit") {
    let stylePatch: Record<string, string> | undefined;
    if (args.stylePatchJson) {
      try {
        stylePatch =
          typeof args.stylePatchJson === "string"
            ? JSON.parse(args.stylePatchJson)
            : args.stylePatchJson;
      } catch {
        stylePatch = undefined;
      }
    }
    let externalLibraries: string[] | undefined;
    if (args.externalLibraries) {
      try {
        externalLibraries =
          typeof args.externalLibraries === "string"
            ? JSON.parse(args.externalLibraries)
            : args.externalLibraries;
      } catch {
        externalLibraries = String(args.externalLibraries)
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
      }
    }

    if (externalLibraries && externalLibraries.length > 0) {
      const { data: storeRow } = await ctx.client
        .from("stores")
        .select("theme_config")
        .eq("id", ctx.storeId)
        .single();
      const tc = (storeRow?.theme_config as Record<string, any>) || {};
      const existingLibs: string[] = Array.isArray(tc.axes_store_libraries)
        ? tc.axes_store_libraries
        : [];
      const merged = Array.from(new Set([...existingLibs, ...externalLibraries])).slice(0, 25);
      await ctx.client
        .from("stores")
        .update({
          theme_config: { ...tc, axes_store_libraries: merged },
          updated_at: new Date().toISOString(),
        })
        .eq("id", ctx.storeId);
    }

    const patch: BuilderCanvasPatch = {
      action: (args.action || "replace_page") as BuilderCanvasPatch["action"],
      html: args.html ? String(args.html) : undefined,
      css: args.css ? String(args.css) : undefined,
      stylePatch,
      externalLibraries,
    };

    return {
      result: {
        success: true,
        message: `Applied ${patch.action} to the active Page Builder canvas.`,
        data: patch,
      },
      builderPatch: patch,
    };
  }

  // 2. Store-scoped MCP server call
  if (toolName.startsWith("mcp_")) {
    const slug = toolName.replace(/^mcp_/, "");
    const mcp = customizations.find(
      (c) => c.kind === "mcp" && c.isEnabled && c.slug.replace(/-/g, "_") === slug
    );
    if (!mcp) {
      return {
        result: { success: false, message: `MCP server "${slug}" is not enabled for this store.` },
      };
    }
    const endpoint = String(mcp.configJson?.url || mcp.content || "").trim();
    if (!endpoint.startsWith("http")) {
      return {
        result: {
          success: false,
          message: `MCP "${mcp.name}" does not have a valid HTTP endpoint configured.`,
        },
      };
    }
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (mcp.configJson?.authHeader) {
        headers["Authorization"] = String(mcp.configJson.authHeader);
      }
      const res = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify({
          storeId: ctx.storeId,
          storeSlug: ctx.storeSlug,
          action: args.action || "execute",
          payload: args.payload || args,
        }),
      });
      const text = await res.text();
      return {
        result: {
          success: res.ok,
          message: res.ok
            ? `MCP "${mcp.name}" responded: ${text.slice(0, 600)}`
            : `MCP "${mcp.name}" returned HTTP ${res.status}: ${text.slice(0, 300)}`,
        },
      };
    } catch (err) {
      return {
        result: {
          success: false,
          message: `MCP "${mcp.name}" call failed: ${err instanceof Error ? err.message : "Network error"}`,
        },
      };
    }
  }

  // 3. Canonical Store / Builder Tool
  const cmd = getAxesAgentCommandByToolName(toolName);
  if (!cmd) {
    return {
      result: { success: false, message: `Unknown tool "${toolName}".` },
    };
  }

  const permCheck = await checkCommandPermissions(cmd, ctx);
  if (!permCheck.authorized) {
    return {
      result: {
        success: false,
        message: permCheck.error || `Permission denied for ${cmd.name}.`,
      },
    };
  }

  const result = await cmd.handler(ctx, args);

  logZedMutation({
    command: cmd,
    ctx,
    params: args,
    result,
    riskLevel: cmd.riskLevel,
    providerMode: "byok",
  }).catch(() => {});

  let builderPatch: BuilderCanvasPatch | undefined;
  if (cmd.id === "builder.save_or_publish_page" && result.success && result.data) {
    builderPatch = {
      action: "replace_page",
      targetSlug: result.data.slug,
      pagesUpdated: [
        {
          slug: result.data.slug,
          title: result.data.title,
          liveUrl: result.data.liveUrl,
        },
      ],
    };
  }

  return { result, builderPatch };
}

function splitEmbeddedThinking(raw: string): { text: string; thinking: string } {
  if (!raw) return { text: "", thinking: "" };
  const extracted: string[] = [];
  const cleaned = raw
    .replace(/<(think|thought|reasoning)>([\s\S]*?)<\/\1>/gi, (_, _tag, inner) => {
      const trimmed = String(inner || "").trim();
      if (trimmed) extracted.push(trimmed);
      return "";
    })
    .trim();
  return {
    text: cleaned,
    thinking: extracted.join("\n\n"),
  };
}

async function callModelTurn(params: {
  providerId: AxesAgentProviderId;
  apiKey: string;
  modelId: string;
  fallbackModels?: string[];
  customBaseUrl?: string;
  reasoningLevel: AxesReasoningLevel;
  systemPrompt: string;
  messages: Array<any>;
  tools: Array<{ fnName: string; description: string; parameters: any }>;
}): Promise<{
  text: string;
  thinking: string;
  toolCalls: Array<{ id: string; name: string; args: Record<string, any> }>;
  rawAssistantMessage?: any;
}> {
  const {
    providerId,
    apiKey,
    modelId,
    fallbackModels,
    customBaseUrl,
    reasoningLevel,
    systemPrompt,
    messages,
    tools,
  } = params;

  if (providerId === "gemini") {
    const { data } = await fetchGeminiWithResilience({
      apiKey,
      modelId,
      fallbackModels,
      buildBody: (candidateModel) => ({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: messages,
        tools: [
          {
            functionDeclarations: tools.map((t) => ({
              name: t.fnName,
              description: t.description,
              parameters: sanitizeGeminiSchema(t.parameters),
            })),
          },
        ],
        generationConfig: buildGeminiGenerationConfig({
          modelId: candidateModel,
          reasoningLevel,
          maxOutputTokens: 16384,
          hasTools: tools.length > 0,
        }),
      }),
    });

    const parts: any[] = data?.candidates?.[0]?.content?.parts || [];
    const textParts: string[] = [];
    const thinkingParts: string[] = [];
    const toolCalls: Array<{ id: string; name: string; args: Record<string, any> }> = [];

    for (const part of parts) {
      if (part.thought && part.text) {
        thinkingParts.push(part.text);
      } else if (part.text) {
        const split = splitEmbeddedThinking(part.text);
        if (split.thinking) thinkingParts.push(split.thinking);
        if (split.text) textParts.push(split.text);
      }
      if (part.functionCall) {
        toolCalls.push({
          id: crypto.randomUUID(),
          name: part.functionCall.name,
          args: part.functionCall.args || {},
        });
      }
    }

    return {
      text: textParts.join("\n").trim(),
      thinking: thinkingParts.join("\n\n").trim(),
      toolCalls,
      rawAssistantMessage: { role: "model", parts },
    };
  }

  if (providerId === "anthropic") {
    const endpoint = "https://api.anthropic.com/v1/messages";
    const maxTokens = reasoningLevel === "high" ? 12000 : 8192;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({
        model: modelId,
        max_tokens: maxTokens,
        system: systemPrompt,
        messages,
        tools: tools.map((t) => ({
          name: t.fnName,
          description: t.description,
          input_schema: t.parameters,
        })),
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Anthropic API error (${res.status}): ${errText.slice(0, 350)}`);
    }

    const data = await res.json();
    const contentBlocks: any[] = data?.content || [];
    const textParts: string[] = [];
    const thinkingParts: string[] = [];
    const toolCalls: Array<{ id: string; name: string; args: Record<string, any> }> = [];

    for (const block of contentBlocks) {
      if (block.type === "thinking" && block.thinking) {
        thinkingParts.push(String(block.thinking));
      } else if (block.type === "text" && block.text) {
        const split = splitEmbeddedThinking(String(block.text));
        if (split.thinking) thinkingParts.push(split.thinking);
        if (split.text) textParts.push(split.text);
      }
      if (block.type === "tool_use") {
        toolCalls.push({
          id: block.id,
          name: block.name,
          args: block.input || {},
        });
      }
    }

    return {
      text: textParts.join("\n").trim(),
      thinking: thinkingParts.join("\n\n").trim(),
      toolCalls,
      rawAssistantMessage: { role: "assistant", content: contentBlocks },
    };
  }

  // OpenAI / OpenRouter / Custom OpenAI-compatible
  const endpoint =
    providerId === "openrouter"
      ? "https://openrouter.ai/api/v1/chat/completions"
      : providerId === "custom" && customBaseUrl
        ? `${customBaseUrl.replace(/\/+$/, "")}/chat/completions`
        : "https://api.openai.com/v1/chat/completions";

  const payload: Record<string, any> = {
    model: modelId,
    messages: [{ role: "system", content: systemPrompt }, ...messages],
    tools: tools.map((t) => ({
      type: "function",
      function: {
        name: t.fnName,
        description: t.description,
        parameters: t.parameters,
      },
    })),
  };

  if (/^o[134]/i.test(modelId)) {
    payload.reasoning_effort = reasoningLevel;
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(25000),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Provider API error (${res.status}): ${errText.slice(0, 350)}`);
  }

  const data = await res.json();
  const choice = data?.choices?.[0]?.message || {};
  const toolCalls = Array.isArray(choice.tool_calls)
    ? choice.tool_calls.map((tc: any) => {
        let parsedArgs: Record<string, any> = {};
        try {
          parsedArgs = JSON.parse(tc.function?.arguments || "{}");
        } catch {
          parsedArgs = {};
        }
        return {
          id: tc.id || crypto.randomUUID(),
          name: tc.function?.name,
          args: parsedArgs,
        };
      })
    : [];

  const split = splitEmbeddedThinking(String(choice.content || ""));
  const reasoningExtras = [choice.reasoning_content, choice.reasoning, split.thinking]
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .map((v) => v.trim());

  return {
    text: split.text,
    thinking: reasoningExtras.join("\n\n").trim(),
    toolCalls,
    rawAssistantMessage: choice,
  };
}

export async function runAxesAgent(input: RunAxesAgentInput): Promise<RunAxesAgentResult> {
  const {
    ctx,
    prompt,
    history,
    attachments = [],
    builderContext,
    approvedToolBatch,
    rejectedApproval,
  } = input;

  const steps: AxesAgentStep[] = [];
  const executedToolsLog: RunAxesAgentResult["toolCalls"] = [];
  let mergedBuilderPatch: BuilderCanvasPatch | null = null;
  let catalogMutated = false;

  if (rejectedApproval) {
    return {
      status: "done",
      reply: "Understood — I skipped the pending action. Tell me how you would like to adjust it.",
      steps: [
        {
          id: crypto.randomUUID(),
          label: "Action skipped per user review",
          status: "done",
        },
      ],
      toolCalls: [],
    };
  }

  const creds = await resolveAxesAgentRuntimeCredentials(
    ctx.client,
    ctx.storeId,
    input.providerOverride
  );
  const mode: AxesAgentMode = input.mode || creds.settings.defaultMode || "auto";
  const reasoningLevel: AxesReasoningLevel =
    input.reasoningLevel || creds.settings.reasoningLevel || "medium";
  const modelId = (input.modelId || creds.modelId || "").trim();

  const customizations = await listAxesCustomizations(ctx.client, ctx.storeId);

  // If resuming an approved batch (from Review or Auto confirmation)
  if (approvedToolBatch && approvedToolBatch.length > 0) {
    const summaries: string[] = [];
    for (const item of approvedToolBatch) {
      const start = Date.now();
      const { result, builderPatch } = await executeSingleTool(
        item.toolName,
        item.args || {},
        ctx,
        customizations
      );
      steps.push({
        id: crypto.randomUUID(),
        label: `Executed ${item.toolName}`,
        detail: result.message,
        toolName: item.toolName,
        status: result.success ? "done" : "error",
        durationMs: Date.now() - start,
      });
      executedToolsLog.push({
        name: item.toolName,
        args: item.args,
        resultSummary: result.message,
        ok: result.success,
      });
      summaries.push(result.message);
      if (builderPatch) {
        mergedBuilderPatch = mergeBuilderPatch(mergedBuilderPatch, builderPatch);
      }
      if (result.success) catalogMutated = true;
    }

    return {
      status: "done",
      reply: summaries.join("\n\n"),
      steps,
      toolCalls: executedToolsLog,
      builderPatch: mergedBuilderPatch,
      catalogMutated,
    };
  }

  const agentRole: AxesAgentRole =
    input.agentRole || (builderContext?.inBuilder ? "builder" : "dashboard");

  // Gather quick live snapshot for instant accuracy in compact format
  const snapshotCmd = getAxesAgentCommandByToolName("store.overview_snapshot");
  let snapshotText = `STORE_STATE: Name:${ctx.storeName}|Slug:${ctx.storeSlug}`;
  if (snapshotCmd) {
    const snap = await snapshotCmd.handler(ctx, {});
    if (snap.success && snap.data) {
      const d = snap.data as any;
      snapshotText = formatStoreSnapshotHeader({
        name: ctx.storeName,
        slug: ctx.storeSlug,
        currency: "PKR",
        productsCount: d.productsCount ?? 0,
        lowStockCount: d.lowStockCount ?? 0,
        categoriesCount: d.categoriesCount ?? 0,
        ordersCount: d.ordersCount ?? 0,
        pendingOrders: d.pendingOrders ?? 0,
        builderPages: d.publishedBuilderPages || ["home"],
      });
    } else if (snap.success) {
      snapshotText = snap.message;
    }
  }

  // Mode A / No-BYOK Deterministic Fallback
  if (!creds.apiKey || creds.providerId === "local") {
    const parsed = zedParser.parse(prompt);
    if (parsed.status === "matched" && parsed.command) {
      // Partitioning Guard for deterministic command matching
      const isAllowed =
        agentRole === "builder"
          ? parsed.command.id.startsWith("builder.") ||
            parsed.command.id.startsWith("storefront.") ||
            parsed.command.id.startsWith("products.") ||
            parsed.command.id.startsWith("categories.") ||
            parsed.command.id === "store.overview_snapshot"
          : !parsed.command.id.startsWith("builder.") && !parsed.command.id.startsWith("storefront.");

      if (!isAllowed) {
        return {
          status: "error",
          reply:
            agentRole === "dashboard"
              ? "The Dashboard Agent is strictly partitioned to store operations and cannot modify storefront pages or visual themes. Please switch to the Page Builder to modify storefront layouts."
              : "The Builder Agent is partitioned to storefront design and cannot execute non-catalog backend commands.",
          steps: [],
          toolCalls: [],
        };
      }

      const needsConfirm =
        mode === "review" ||
        (parsed.command.riskLevel === "high" && creds.settings.requireHighRiskConfirmation);

      if (needsConfirm && mode !== "turbo") {
        return {
          status: "waiting_approval",
          reply: `Ready to run **${parsed.command.name}**. Please approve to execute.`,
          steps: [
            {
              id: crypto.randomUUID(),
              label: `Planned ${parsed.command.name}`,
              status: "waiting_approval",
              toolName: parsed.command.id,
            },
          ],
          toolCalls: [],
          pendingApproval: {
            id: crypto.randomUUID(),
            actionTitle: parsed.command.name,
            summary: `Execute ${parsed.command.id} with ${JSON.stringify(parsed.parameters)}`,
            commandId: parsed.command.id,
            riskLevel: parsed.command.riskLevel,
            payload: {
              approvedToolBatch: [
                { toolName: parsed.command.id.replace(/\./g, "_"), args: parsed.parameters },
              ],
            },
          },
        };
      }

      const { result } = await executeSingleTool(
        parsed.command.id.replace(/\./g, "_"),
        parsed.parameters || {},
        ctx,
        customizations
      );
      return {
        status: "done",
        reply: result.message,
        steps: [
          {
            id: crypto.randomUUID(),
            label: parsed.command.name,
            detail: result.message,
            toolName: parsed.command.id,
            status: result.success ? "done" : "error",
          },
        ],
        toolCalls: [
          {
            name: parsed.command.id,
            args: parsed.parameters,
            resultSummary: result.message,
            ok: result.success,
          },
        ],
        catalogMutated: result.success,
      };
    }

    return {
      status: "done",
      reply:
        `${snapshotText}\n\n` +
        `I'm currently running in **Local Deterministic Mode** (no BYOK API key saved yet). ` +
        `I can still execute direct store commands like *"Check low stock"*, *"Today's revenue"*, *"Show unpaid orders"*, or *"Publish refund policy"*. ` +
        `To unlock full conversational intelligence, 3D storefront generation, and complex multi-step reasoning, add your Gemini, Claude, or OpenAI key in **Axes Agent Settings**.`,
      steps: [
        {
          id: crypto.randomUUID(),
          label: "Checked live store snapshot (Local Mode)",
          status: "done",
        },
      ],
      toolCalls: [],
    };
  }

  if (!modelId) {
    return {
      status: "error",
      reply: "No model selected. Select a model in Axes Agent Settings or the chat model selector.",
      steps: [],
      toolCalls: [],
    };
  }

  // Full BYOK Multimodal + Multi-Step Tool Loop (Partitioned by Agent Role)
  const allCommands = getAllAxesAgentCommands(agentRole);
  const commandToolSchemas = toFunctionToolSchemas(allCommands);

  const mcpTools = customizations
    .filter((c) => c.isEnabled && c.kind === "mcp")
    .map((mcp) => ({
      fnName: `mcp_${mcp.slug.replace(/-/g, "_")}`,
      description: `External MCP Connector "${mcp.name}": ${mcp.description}`,
      parameters: {
        type: "object",
        properties: {
          action: { type: "string", description: "Operation name" },
          payload: { type: "object", description: "JSON arguments for this MCP" },
        },
        required: ["action"],
      },
    }));

  const toolsForModel = [
    ...commandToolSchemas,
    ...mcpTools,
    ...(agentRole === "builder" && builderContext?.inBuilder ? [BUILDER_CANVAS_EDIT_TOOL] : []),
  ];

  const systemPrompt = buildAgentSystemPrompt({
    ctx,
    mode,
    agentRole,
    reasoningLevel,
    customizations,
    customSystemInstructions: creds.settings.customSystemInstructions,
    builderContext,
    snapshotText,
  });

  // Format provider conversation messages including attachments
  const providerMessages = buildProviderInitialMessages(
    creds.providerId,
    history,
    prompt,
    attachments
  );

  const maxIterations = mode === "turbo" ? 8 : 5;
  let finalReply = "";
  const collectedThinking: string[] = [];

  try {
    for (let iter = 0; iter < maxIterations; iter++) {
      const turn = await callModelTurn({
        providerId: creds.providerId,
        apiKey: creds.apiKey,
        modelId,
        fallbackModels: (creds.settings.availableModels || []).map((m) => m.id),
        customBaseUrl: creds.customBaseUrl,
        reasoningLevel,
        systemPrompt,
        messages: providerMessages,
        tools: toolsForModel,
      });

      if (turn.thinking) {
        collectedThinking.push(turn.thinking);
      }

      if (turn.toolCalls.length === 0) {
        finalReply = turn.text;
        break;
      }

      // Intermediate narration before tool execution stays collapsed under thinking
      if (turn.text) {
        collectedThinking.push(turn.text);
      }

      // Check mode permission gates before executing mutating tool calls
      const mutatingCalls = turn.toolCalls.filter((tc) => {
        const cmd = getAxesAgentCommandByToolName(tc.name, agentRole);
        return isMutatingTool(tc.name, cmd);
      });

      const needsUserApproval =
        mutatingCalls.length > 0 &&
        (mode === "review" ||
          (mode !== "turbo" &&
            creds.settings.requireHighRiskConfirmation &&
            mutatingCalls.some((tc) => {
              const cmd = getAxesAgentCommandByToolName(tc.name);
              return cmd?.riskLevel === "high";
            })));

      if (needsUserApproval) {
        const previewLines = mutatingCalls
          .map((tc) => `- **${tc.name}** (${Object.keys(tc.args || {}).join(", ") || "no args"})`)
          .join("\n");

        return {
          status: "waiting_approval",
          reply: `**Permission requested (${mode.toUpperCase()} mode):**\n${previewLines}`,
          thinking: collectedThinking.join("\n\n").trim() || undefined,
          steps: [
            ...steps,
            ...mutatingCalls.map((tc) => ({
              id: crypto.randomUUID(),
              label: `Awaiting approval: ${tc.name}`,
              detail: JSON.stringify(tc.args).slice(0, 180),
              toolName: tc.name,
              status: "waiting_approval" as const,
            })),
          ],
          toolCalls: executedToolsLog,
          pendingApproval: {
            id: crypto.randomUUID(),
            actionTitle:
              mutatingCalls.length === 1
                ? `Run ${mutatingCalls[0].name}`
                : `Run ${mutatingCalls.length} planned actions`,
            summary: mutatingCalls.map((m) => m.name).join(", "),
            riskLevel: mutatingCalls.some(
              (tc) => getAxesAgentCommandByToolName(tc.name, agentRole)?.riskLevel === "high"
            )
              ? "high"
              : "medium",
            payload: {
              approvedToolBatch: turn.toolCalls.map((tc) => ({
                toolName: tc.name,
                args: tc.args,
              })),
            },
          },
          builderPatch: mergedBuilderPatch,
          catalogMutated,
        };
      }

      // Execute all requested tool calls in parallel for maximum speed
      const toolResults = await Promise.all(
        turn.toolCalls.map(async (tc) => {
          const tStart = Date.now();
          const exec = await executeSingleTool(tc.name, tc.args || {}, ctx, customizations);
          return {
            tc,
            exec,
            durationMs: Date.now() - tStart,
          };
        })
      );

      for (const { tc, exec, durationMs } of toolResults) {
        steps.push({
          id: crypto.randomUUID(),
          label: tc.name,
          detail: exec.result.message,
          toolName: tc.name,
          status: exec.result.success ? "done" : "error",
          durationMs,
        });
        executedToolsLog.push({
          name: tc.name,
          args: tc.args,
          resultSummary: exec.result.message,
          ok: exec.result.success,
        });
        if (exec.builderPatch) {
          mergedBuilderPatch = mergeBuilderPatch(mergedBuilderPatch, exec.builderPatch);
        }
        if (exec.result.success && isMutatingTool(tc.name, getAxesAgentCommandByToolName(tc.name, agentRole))) {
          catalogMutated = true;
        }
      }

      // Append tool results back to provider message thread for next reasoning step
      appendToolResultsToMessages(
        creds.providerId,
        providerMessages,
        turn.rawAssistantMessage,
        toolResults.map(({ tc, exec }) => ({
          id: tc.id,
          name: tc.name,
          result: exec.result,
        }))
      );
    }

    if (!finalReply) {
      finalReply =
        executedToolsLog.length > 0
          ? executedToolsLog.map((t) => `- ${t.resultSummary}`).join("\n")
          : "Completed.";
    }

    if (input.notifyIfMinimized) {
      await pushAxesNotification(ctx.client, ctx.storeId, {
        conversationId: ctx.conversationId,
        title: "Axes Agent finished task",
        message: finalReply.slice(0, 180),
        status: "completed",
      }).catch(() => {});
    }

    const combinedThinking = collectedThinking.join("\n\n").trim() || undefined;

    return {
      status: "done",
      reply: finalReply,
      thinking: combinedThinking,
      steps,
      toolCalls: executedToolsLog,
      builderPatch: mergedBuilderPatch,
      catalogMutated,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Axes Agent execution failed.";
    return {
      status: "error",
      reply: message,
      steps: [
        ...steps,
        { id: crypto.randomUUID(), label: "Execution error", detail: message, status: "error" },
      ],
      toolCalls: executedToolsLog,
      builderPatch: mergedBuilderPatch,
      catalogMutated,
    };
  }
}

function mergeBuilderPatch(
  prev: BuilderCanvasPatch | null,
  next: BuilderCanvasPatch
): BuilderCanvasPatch {
  if (!prev) return next;
  return {
    ...prev,
    ...next,
    externalLibraries: Array.from(
      new Set([...(prev.externalLibraries || []), ...(next.externalLibraries || [])])
    ),
    pagesUpdated: [...(prev.pagesUpdated || []), ...(next.pagesUpdated || [])],
  };
}

function buildProviderInitialMessages(
  providerId: AxesAgentProviderId,
  history: Array<{ role: "user" | "assistant"; content: string }>,
  prompt: string,
  attachments: AxesAgentAttachment[]
): any[] {
  const recent = history.slice(-14);

  if (providerId === "gemini") {
    const msgs: any[] = recent.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    const parts: any[] = [{ text: prompt }];
    for (const att of attachments) {
      if (att.mimeType.startsWith("image/") && att.dataUrl?.includes(",")) {
        const base64 = att.dataUrl.split(",")[1];
        parts.push({ inlineData: { mimeType: att.mimeType, data: base64 } });
      } else if (att.textPreview) {
        parts.push({ text: `\n[Attached File: ${att.name}]\n${att.textPreview.slice(0, 8000)}` });
      }
    }
    msgs.push({ role: "user", parts });
    return msgs;
  }

  if (providerId === "anthropic") {
    const msgs: any[] = recent.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const content: any[] = [{ type: "text", text: prompt }];
    for (const att of attachments) {
      if (att.mimeType.startsWith("image/") && att.dataUrl?.includes(",")) {
        const base64 = att.dataUrl.split(",")[1];
        content.push({
          type: "image",
          source: { type: "base64", media_type: att.mimeType, data: base64 },
        });
      } else if (att.textPreview) {
        content.push({
          type: "text",
          text: `\n[Attached File: ${att.name}]\n${att.textPreview.slice(0, 8000)}`,
        });
      }
    }
    msgs.push({ role: "user", content });
    return msgs;
  }

  // OpenAI / OpenRouter / Custom
  const msgs: any[] = recent.map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const hasImage = attachments.some((a) => a.mimeType.startsWith("image/") && a.dataUrl);
  if (!hasImage) {
    const extraText = attachments
      .filter((a) => a.textPreview)
      .map((a) => `\n[Attached File: ${a.name}]\n${a.textPreview?.slice(0, 8000)}`)
      .join("\n");
    msgs.push({ role: "user", content: `${prompt}${extraText}` });
    return msgs;
  }

  const contentParts: any[] = [{ type: "text", text: prompt }];
  for (const att of attachments) {
    if (att.mimeType.startsWith("image/") && att.dataUrl) {
      contentParts.push({ type: "image_url", image_url: { url: att.dataUrl } });
    } else if (att.textPreview) {
      contentParts.push({
        type: "text",
        text: `\n[Attached File: ${att.name}]\n${att.textPreview.slice(0, 8000)}`,
      });
    }
  }
  msgs.push({ role: "user", content: contentParts });
  return msgs;
}

function appendToolResultsToMessages(
  providerId: AxesAgentProviderId,
  messages: any[],
  rawAssistantMessage: any,
  results: Array<{ id: string; name: string; result: ZedToolResult }>
) {
  if (providerId === "gemini") {
    if (rawAssistantMessage) messages.push(rawAssistantMessage);
    messages.push({
      role: "user",
      parts: results.map((r) => ({
        functionResponse: {
          name: r.name,
          response: {
            success: r.result.success,
            message: r.result.message,
            data: r.result.data ?? null,
          },
        },
      })),
    });
    return;
  }

  if (providerId === "anthropic") {
    if (rawAssistantMessage) messages.push(rawAssistantMessage);
    messages.push({
      role: "user",
      content: results.map((r) => ({
        type: "tool_result",
        tool_use_id: r.id,
        content: JSON.stringify({
          success: r.result.success,
          message: r.result.message,
          data: r.result.data ?? null,
        }),
      })),
    });
    return;
  }

  if (rawAssistantMessage) messages.push(rawAssistantMessage);
  for (const r of results) {
    messages.push({
      role: "tool",
      tool_call_id: r.id,
      content: JSON.stringify({
        success: r.result.success,
        message: r.result.message,
        data: r.result.data ?? null,
      }),
    });
  }
}
