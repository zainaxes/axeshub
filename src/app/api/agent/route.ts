import { streamText, isStepCount } from "ai";
import { getCurrentStoreContext } from "@/lib/current-store";
import { resolveBYOKModel, type BYOKConfig } from "@/lib/agent/byok-resolver";
import { ContextCompressor } from "@/lib/agent/context-compressor";
import { buildDashboardPrompt, buildBuilderPrompt } from "@/lib/agent/prompts";
import { createDashboardTools } from "@/lib/agent/tools/dashboard-tools";
import { createBuilderTools } from "@/lib/agent/tools/builder-tools";

export const maxDuration = 120;
export const dynamic = "force-dynamic";

interface AgentRequestBody {
  messages: Array<{
    role: "user" | "assistant" | "system";
    content: string;
  }>;
  mode?: "dashboard" | "builder";
  workspaceContext?: {
    screenId?: string;
    entityId?: string;
    pageSlug?: string;
    pageTitle?: string;
    activeSectionId?: string;
    dataSnapshot?: Record<string, any>;
    selectedIds?: string[];
    astSections?: Array<{ id?: string; type?: string; props?: Record<string, any> }>;
    puckContent?: Array<{ type: string; props: Record<string, any> }>;
  };
  storeId?: string;
  providerConfig?: BYOKConfig;
}

export async function POST(req: Request) {
  try {
    const body: AgentRequestBody = await req.json();
    const { messages, mode = "dashboard", workspaceContext, providerConfig } = body;

    // Resolve store session and multi-tenant RLS context (fail closed if unauthenticated)
    const currentStore = await getCurrentStoreContext();
    if (!currentStore || !currentStore.storeId) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }
    const storeId = currentStore.storeId;
    const storeName = currentStore.storeName || "Axes Store";
    const storeSlug = currentStore.storeSlug || "axes-store";
    const userId = currentStore.userId;

    // 1. Multi-Provider BYOK Engine
    const model = resolveBYOKModel(
      providerConfig || {
        provider: "platform",
      }
    );

    // 2. Strict Mode Partitioning
    let systemPrompt = "";
    let tools: Record<string, any> = {};

    if (mode === "builder") {
      // MODE B: 3D Storefront Builder
      // Strips page bloat, feeds only active node summaries
      const compressedSummary = ContextCompressor.compressBuilder(workspaceContext);

      systemPrompt = buildBuilderPrompt({
        storeName,
        storeSlug,
        activeScreen: workspaceContext?.pageSlug || "home",
        compressedContextSummary: compressedSummary,
      });

      // ONLY 3D WebGL & AST tools loaded
      tools = createBuilderTools({
        storeId,
        storeSlug,
        pageSlug: workspaceContext?.pageSlug,
      });
    } else {
      // MODE A: Command OS Dashboard Ops
      const compressedSummary = ContextCompressor.compressDashboard(workspaceContext);

      systemPrompt = buildDashboardPrompt({
        storeName,
        storeSlug,
        activeScreen: workspaceContext?.screenId || "dashboard",
        activeEntityId: workspaceContext?.entityId,
        compressedContextSummary: compressedSummary,
      });

      // ONLY MedusaJS, COD Shield, Courier, and Planning tools loaded
      tools = createDashboardTools({
        storeId,
        storeSlug,
        userId,
      });
    }

    // 3. Autonomous Execution Pipeline with multi-step tool execution loop
    const result = streamText({
      model,
      system: systemPrompt,
      messages,
      tools,
      stopWhen: isStepCount(10),
    });

    return result.toUIMessageStreamResponse();
  } catch (error: any) {
    console.error("[Axes Agent API Error]:", error);
    return new Response(
      JSON.stringify({
        error: error.message || "Failed to process agent request",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
