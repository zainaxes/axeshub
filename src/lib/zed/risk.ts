import type { ZedCommand, ZedConfirmationRequest, ZedExecutionContext, ZedRiskLevel } from "./types";

export interface RiskEvaluationResult {
  level: ZedRiskLevel;
  requiresConfirmation: boolean;
  confirmationRequest?: ZedConfirmationRequest;
}

/**
 * Classifies command execution risk and builds specific confirmation prompts if required.
 */
export function evaluateRisk(
  command: ZedCommand,
  params: Record<string, any>,
  ctx: ZedExecutionContext,
  resolvedEntities?: Record<string, any>
): RiskEvaluationResult {
  const level = command.riskLevel;

  // Determine if confirmation is needed based on static flag or custom evaluator
  let requiresConfirmation = false;
  if (typeof command.requiresConfirmation === "function") {
    requiresConfirmation = command.requiresConfirmation(params, ctx);
  } else if (typeof command.requiresConfirmation === "boolean") {
    requiresConfirmation = command.requiresConfirmation;
  } else {
    // Default rule: high risk always requires confirmation
    requiresConfirmation = level === "high";
  }

  if (!requiresConfirmation) {
    return { level, requiresConfirmation: false };
  }

  // Generate specific confirmation prompt
  const confirmationPrompt = command.getConfirmationPrompt
    ? command.getConfirmationPrompt(params, resolvedEntities)
    : `Please confirm execution of ${command.name}. This is a ${level}-risk operation. Continue?`;

  const confirmationId = `conf_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

  const impactSummary: ZedConfirmationRequest["impactSummary"] = {
    affectedCount: params.affectedCount || 1,
    financialAmount: params.amount || params.price || params.refundAmount,
    currency: "PKR",
    irreversible: level === "high",
  };

  return {
    level,
    requiresConfirmation: true,
    confirmationRequest: {
      confirmationId,
      commandId: command.id,
      parameters: params,
      prompt: confirmationPrompt,
      impactSummary,
      expiresAt: Date.now() + 5 * 60 * 1000, // 5 minute validity
    },
  };
}
