import { logUserActivity } from "@/lib/settings/rbac";
import type { ZedCommand, ZedExecutionContext, ZedRiskLevel, ZedToolResult } from "./types";

export interface LogZedMutationParams {
  command: ZedCommand;
  ctx: ZedExecutionContext;
  params: Record<string, any>;
  result: ZedToolResult;
  riskLevel: ZedRiskLevel;
  confirmationId?: string;
  providerMode?: "local" | "byok" | "zed_ai";
}

/**
 * Persists an immutable audit log entry for every state-mutating command executed via Zed.
 */
export async function logZedMutation(args: LogZedMutationParams): Promise<void> {
  const { command, ctx, params, result, riskLevel, confirmationId, providerMode = "local" } = args;

  // We only audit mutating operations or high-risk checks (not read-only searches)
  if (riskLevel === "low" && !result.affectedEntity) {
    return;
  }

  const description = result.success
    ? `[Zed Agent] Successfully executed "${command.name}": ${result.message}`
    : `[Zed Agent] Failed executing "${command.name}": ${result.error || result.message}`;

  await logUserActivity({
    storeId: ctx.storeId,
    actorId: ctx.userId,
    actorName: ctx.userEmail.split("@")[0] || "Store Operator",
    actorEmail: ctx.userEmail,
    eventType: `zed.${command.id}`,
    description,
    scope: "Zed Orchestrator",
    metadata: {
      commandId: command.id,
      category: command.category,
      riskLevel,
      parameters: sanitizeParamsForAudit(params),
      resultStatus: result.success ? "SUCCESS" : "FAILED",
      affectedEntity: result.affectedEntity || null,
      confirmationId: confirmationId || null,
      providerMode,
      conversationId: ctx.conversationId,
      timestamp: new Date().toISOString(),
    },
  });
}

function sanitizeParamsForAudit(params: Record<string, any>): Record<string, any> {
  const safe = { ...params };
  const sensitiveKeys = ["password", "secret", "token", "apiKey", "cardNumber", "cvv"];
  for (const k of Object.keys(safe)) {
    if (sensitiveKeys.some((s) => k.toLowerCase().includes(s))) {
      safe[k] = "[REDACTED]";
    }
  }
  return safe;
}
