import { z } from "zod";
import type { AgentToolDefinition, AgentToolExecutionContext, AgentToolResult } from "../../types";
import { screenBridge } from "@/lib/axes-agent/screen-bridge";

const emptySchema = z.object({});

const autofillSchema = z.object({
  fields: z.record(z.string(), z.string()).describe("Key-value pairs of form inputs to set on the active screen."),
});

const saveSchema = z.object({
  status: z.enum(["published", "draft"]).optional().describe("Optionally enforce publication status."),
});

export function buildScreenControlTools(): AgentToolDefinition<any>[] {
  const getActiveScreenContext: AgentToolDefinition<typeof emptySchema> = {
    name: "screen.get_active_context",
    fnName: "screen_get_active_context",
    description: "Inspects the currently active dashboard screen, its route, open entity, and live form state.",
    namespace: "commerce.catalog",
    riskLevel: "low",
    idempotent: true,
    inputSchema: emptySchema,
    requiredPermissions: ["products.view"],
    timeoutMs: 5000,
    auditPolicy: "always",
    keywords: ["screen", "active", "form", "context"],
    handler: async (_args, _ctx: AgentToolExecutionContext): Promise<AgentToolResult> => {
      const live = screenBridge.getCurrentState();
      if (!live) {
        return {
          success: true,
          message: "No specific live screen bridge is mounted (user is on general dashboard).",
          data: { screenId: "general_dashboard", live: false },
        };
      }

      return {
        success: true,
        message: `Currently viewing screen "${live.screenId}" at route "${live.route}".`,
        data: {
          screenId: live.screenId,
          route: live.route,
          entityId: live.entityId,
          dataSnapshot: live.dataSnapshot,
          selectedIds: live.selectedIds,
        },
      };
    },
  };

  const autofillActiveScreen: AgentToolDefinition<typeof autofillSchema> = {
    name: "screen.autofill_form",
    fnName: "screen_autofill_form",
    description: "Autofills fields directly into the live open form on the user's screen in real time (e.g. title, price, compare-at price, description, sizes/variants, images, status).",
    namespace: "commerce.catalog",
    riskLevel: "medium",
    idempotent: false,
    inputSchema: autofillSchema,
    requiredPermissions: ["products.create", "products.edit"],
    timeoutMs: 10000,
    auditPolicy: "mutations_only",
    keywords: ["autofill", "screen", "form", "fill"],
    handler: async (args, _ctx: AgentToolExecutionContext): Promise<AgentToolResult> => {
      const res = await screenBridge.dispatchToScreen("fill_form", args.fields || {});
      return {
        success: res.success,
        message: res.message,
        data: res.data,
        mutated: res.success,
      };
    },
  };

  const submitActiveScreen: AgentToolDefinition<typeof saveSchema> = {
    name: "screen.save_and_publish",
    fnName: "screen_save_and_publish",
    description: "Triggers save and publish on the currently open screen form (e.g. saves the product, discount, or settings).",
    namespace: "commerce.catalog",
    riskLevel: "medium",
    idempotent: false,
    inputSchema: saveSchema,
    requiredPermissions: ["products.create", "products.edit"],
    timeoutMs: 15000,
    auditPolicy: "mutations_only",
    keywords: ["save", "publish", "submit", "screen"],
    handler: async (args, _ctx: AgentToolExecutionContext): Promise<AgentToolResult> => {
      const res = await screenBridge.dispatchToScreen("save_and_publish", args || {});
      return {
        success: res.success,
        message: res.message,
        data: res.data,
        mutated: res.success,
      };
    },
  };

  return [getActiveScreenContext, autofillActiveScreen, submitActiveScreen];
}
