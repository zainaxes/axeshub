import crypto from "crypto";
import type {
  AgentExecutionMode,
  AgentToolDefinition,
  AgentToolExecutionContext,
  PendingApprovalCheckpoint,
  PlannedToolCall,
} from "../types";

export interface ApprovalPolicyInput {
  mode: AgentExecutionMode;
  requireHighRiskConfirmation: boolean;
  calls: Array<{
    id: string;
    tool: AgentToolDefinition;
    args: Record<string, unknown>;
    requiresManagerOverride?: boolean;
  }>;
  ctx: AgentToolExecutionContext;
}

export class AgentApprovalManager {
  evaluateBatch(input: ApprovalPolicyInput): {
    needsApproval: boolean;
    checkpoint?: PendingApprovalCheckpoint;
  } {
    const gated: PlannedToolCall[] = [];
    let requiresManagerOverride = false;

    for (const item of input.calls) {
      const isDynamicConfirm = item.tool.requiresApproval
        ? item.tool.requiresApproval(item.args, input.ctx)
        : false;
      const isMutating = item.tool.riskLevel !== "low" || !item.tool.idempotent;
      const managerGate = Boolean(item.requiresManagerOverride);

      if (managerGate) {
        requiresManagerOverride = true;
        gated.push({
          id: item.id,
          toolName: item.tool.name,
          fnName: item.tool.fnName,
          args: item.args,
          riskLevel: item.tool.riskLevel,
        });
        continue;
      }

      if (input.mode === "review" && (isMutating || isDynamicConfirm)) {
        gated.push({
          id: item.id,
          toolName: item.tool.name,
          fnName: item.tool.fnName,
          args: item.args,
          riskLevel: item.tool.riskLevel,
        });
        continue;
      }

      if (
        input.mode !== "turbo" &&
        ((item.tool.riskLevel === "high" && input.requireHighRiskConfirmation) || isDynamicConfirm)
      ) {
        gated.push({
          id: item.id,
          toolName: item.tool.name,
          fnName: item.tool.fnName,
          args: item.args,
          riskLevel: item.tool.riskLevel,
        });
        continue;
      }

      // Even in turbo mode, hard explicit critical confirmation triggers (e.g. destructive delete/refund)
      // still pause if requireHighRiskConfirmation AND tool dynamically mandates explicit review.
      if (input.mode === "turbo" && input.requireHighRiskConfirmation && isDynamicConfirm) {
        gated.push({
          id: item.id,
          toolName: item.tool.name,
          fnName: item.tool.fnName,
          args: item.args,
          riskLevel: item.tool.riskLevel,
        });
      }
    }

    if (gated.length === 0) {
      return { needsApproval: false };
    }

    const highestRisk = gated.some((c) => c.riskLevel === "high")
      ? "high"
      : gated.some((c) => c.riskLevel === "medium")
        ? "medium"
        : "low";

    return {
      needsApproval: true,
      checkpoint: {
        approvalId: crypto.randomUUID(),
        runId: input.ctx.runId,
        actionTitle:
          gated.length === 1
            ? `Approve ${gated[0].toolName}`
            : `Approve ${gated.length} planned actions`,
        summary: gated.map((c) => c.toolName).join(", "),
        riskLevel: highestRisk,
        requiresManagerOverride,
        calls: gated,
        expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
      },
    };
  }

  isCheckpointExpired(checkpoint: PendingApprovalCheckpoint, now = Date.now()): boolean {
    return now > new Date(checkpoint.expiresAt).getTime();
  }
}
