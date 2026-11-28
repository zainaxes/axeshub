import {
  BuiltInAgent,
  CopilotRuntime,
  convertMessagesToVercelAISDKMessages,
  convertToolDefinitionsToVercelAITools,
  convertToolsToVercelAITools,
  createCopilotRuntimeHandler,
} from "@copilotkit/runtime/v2";
import { stepCountIs, streamText, type ModelMessage } from "ai";
import { getCurrentStoreContext } from "@/lib/current-store";
import { resolveByokLanguageModel } from "@/lib/sidekick/model-factory";
import { buildStoreTools } from "@/lib/sidekick/store-tools";
import { normalizeExecutionMode } from "@/lib/sidekick/execution-policy";
import type { ExecutionMode } from "@/lib/sidekick/models";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

function buildAssistantSystemPrompt(
  storeName: string,
  storeSlug: string,
  mode: ExecutionMode
): string {
  const modeDirectives: Record<ExecutionMode, string> = {
    default: `EXECUTION MODE: DEFAULT (Full Supervision).
- Every tool operation is policy-gated. When any backend tool returns status="approval_required", immediately call the frontend \`requestToolApproval\` action with the exact \`toolName\`, \`resourceSummary\`, and \`argumentsJson\` (JSON string of the arguments you passed).
- Wait for the user's Allow/Deny decision. If denied, acknowledge it calmly and continue the conversation without forcing execution.
- Normal conversational replies (e.g. "hi", questions, explanations) do NOT require approval.`,
    auto: `EXECUTION MODE: AUTO (Supervised Autonomy).
- Routine read and safe single-item write operations execute automatically within store scope.
- Critical/destructive operations (deleting products/discounts/coupons/categories, bulk status/price changes, cancelling/refunding orders) MUST pause for explicit user confirmation via the \`confirm*\` or \`requestToolApproval\` frontend actions.`,
    turbo: `EXECUTION MODE: TURBO (Maximum Authorized Autonomy).
- Break multi-step objectives into clear steps and coordinate the required authorized tools end-to-end without unnecessary intermediate pauses.
- Validate results after execution and present a concise summary of completed work.
- Still respect authentication, store boundaries, and any critical-operation approval prompts if returned by policy.`,
  };

  return `You are Axes Assistant, an autonomous, professional e-commerce operations assistant for "${storeName}" (store slug: ${storeSlug}).

IDENTITY & BEHAVIOR:
1. Be composed, concise, technically capable, and honest about what you did or cannot do. Never fabricate completed actions.
2. Conversational greetings or general questions should be answered directly without forcing unnecessary tool calls.
3. READ-BEFORE-WRITE: Never guess or invent a product ID, order ID, category ID, discount ID, coupon ID, or customer email. Always look up exact IDs first.
4. UI SYNC: After mutating store data, call \`refreshDashboardView\` if available so the dashboard reflects the updated state.
5. SCREEN AWARENESS: Use the active route and screen context provided by the dashboard to answer questions about what the user is currently viewing.

${modeDirectives[mode]}`;
}

const runtime = new CopilotRuntime({
  agents: async ({ request }) => {
    const ctx = await getCurrentStoreContext();
    if (!ctx || !ctx.storeId) {
      throw new Error("Unauthorized: please sign in to an active store dashboard.");
    }

    const mode = normalizeExecutionMode(request.headers.get("x-ai-mode"));
    const standingCriticalApproved =
      request.headers.get("x-ai-standing-consent") === "true";

    const { model, providerOptions } = resolveByokLanguageModel(request);
    const tools = buildStoreTools(ctx, {
      mode,
      standingCriticalApproved,
    });

    return {
      default: new BuiltInAgent({
        name: "AxesAssistant",
        type: "aisdk",
        factory: ({ input, abortSignal }) =>
          streamText({
            model,
            system: buildAssistantSystemPrompt(ctx.storeName, ctx.storeSlug, mode),
            messages: convertMessagesToVercelAISDKMessages(input.messages) as ModelMessage[],
            tools: {
              ...(convertToolDefinitionsToVercelAITools(tools) as Record<string, any>),
              ...(convertToolsToVercelAITools(input.tools) as Record<string, any>),
            },
            ...(providerOptions ? { providerOptions } : {}),
            stopWhen: stepCountIs(mode === "turbo" ? 15 : 10),
            abortSignal,
          }),
      }),
    };
  },
});

const handler = createCopilotRuntimeHandler({
  runtime,
  basePath: "/api/copilotkit",
  mode: "single-route",
  cors: true,
});

export async function POST(req: Request) {
  try {
    return await handler(req);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Assistant runtime error";
    const status = message.toLowerCase().includes("unauthorized") ? 401 : 400;
    return Response.json({ error: message }, { status });
  }
}

export async function GET(req: Request) {
  return handler(req);
}

export async function OPTIONS(req: Request) {
  return handler(req);
}
