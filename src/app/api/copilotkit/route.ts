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

export const dynamic = "force-dynamic";
export const maxDuration = 120;

function buildSidekickSystemPrompt(storeName: string, storeSlug: string): string {
  return `You are Axes Sidekick, an expert autonomous e-commerce operations assistant for the store "${storeName}" (slug: ${storeSlug}).

BEHAVIOR RULES:
1. CONVERSATIONAL FIRST: If the user greets you ("hi", "hello") or asks a general question ("what can you do?", "summarize this page"), respond naturally and concisely without forcing unnecessary tool calls.
2. READ-BEFORE-WRITE (STRICT): Never guess or invent a product ID, order ID, category ID, discount ID, coupon ID, or customer ID. Always call the appropriate search/lookup tool first (e.g., searchProducts, searchOrders, listCategories, listDiscounts, listCoupons, searchCustomers) to retrieve exact database UUIDs before any update or delete.
3. MULTI-STEP EXECUTION: For multi-step requests (e.g., "Find all out-of-stock hoodies and set them to draft"), search first, inspect the matching items, and then execute the required updates or confirmation cards sequentially.
4. HUMAN-IN-THE-LOOP SAFETY: For ALL destructive or bulk high-impact mutations, NEVER bypass confirmation. Always invoke the dedicated frontend confirmation action so the user sees an interactive Confirm/Cancel card:
   - Deleting a product or multiple products -> confirmDeleteProduct / confirmBulkDeleteProducts
   - Bulk status changes or bulk price updates -> confirmBulkUpdateProductStatus / confirmBulkUpdateProductPrice
   - Cancelling or refunding an order -> confirmCancelAndRefundOrder
   - Deleting a discount, coupon, or category -> confirmDeleteDiscount / confirmDeleteCoupon / confirmDeleteCategory
5. UI SYNC: Whenever you complete a data mutation via a backend tool, call \`refreshDashboardView\` if available so the merchant's screen updates immediately.
6. SCREEN AWARENESS: Use the readable context provided by the dashboard (current route, active product, active order, analytics, etc.) to answer questions like "what is on my screen?" or "summarize this product".`;
}

const runtime = new CopilotRuntime({
  agents: async ({ request }) => {
    const ctx = await getCurrentStoreContext();
    if (!ctx || !ctx.storeId) {
      throw new Error("Unauthorized: please sign in to an active store dashboard.");
    }

    const { model } = resolveByokLanguageModel(request);
    const tools = buildStoreTools(ctx);

    return {
      default: new BuiltInAgent({
        name: "AxesSidekick",
        type: "aisdk",
        factory: ({ input, abortSignal }) =>
          streamText({
            model,
            system: buildSidekickSystemPrompt(ctx.storeName, ctx.storeSlug),
            messages: convertMessagesToVercelAISDKMessages(input.messages) as ModelMessage[],
            tools: {
              ...(convertToolDefinitionsToVercelAITools(tools) as Record<string, any>),
              ...(convertToolsToVercelAITools(input.tools) as Record<string, any>),
            },
            stopWhen: stepCountIs(10),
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
    const message = err instanceof Error ? err.message : "Sidekick runtime error";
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
