import type { ZedExecutionContext, ZedToolResult } from "@/lib/zed/types";
import { getAxesAgentCommandByToolName } from "./registry-bridge";

export interface BatchStep {
  ref?: string;
  op: string;
  args: Record<string, any>;
}

export interface BatchExecutionResult {
  ok: boolean;
  executedCount: number;
  totalSteps: number;
  logs: string[];
  receipt: string;
  context: Record<string, any>;
  error?: string;
}

/**
 * Replaces "$refKey.property" (e.g. "$c1.id" or "$c1") with actual output
 * from previous steps saved in context.
 */
export function resolveRefs(args: any, context: Record<string, any>): any {
  if (typeof args === "string" && args.startsWith("$")) {
    const withoutPrefix = args.slice(1);
    const [refKey, prop] = withoutPrefix.split(".");
    const refData = context[refKey];

    if (refData !== undefined) {
      if (prop) {
        return refData && typeof refData === "object" ? refData[prop] : undefined;
      }
      // If no prop specified, check if refData has an 'id' or return refData directly
      return (refData && typeof refData === "object" && "id" in refData) ? refData.id : refData;
    }
    return args;
  }

  if (Array.isArray(args)) {
    return args.map((item) => resolveRefs(item, context));
  }

  if (args && typeof args === "object") {
    const resolved: Record<string, any> = {};
    for (const [k, v] of Object.entries(args)) {
      resolved[k] = resolveRefs(v, context);
    }
    return resolved;
  }

  return args;
}

export async function executeBatchPlan(
  steps: BatchStep[],
  ctx: ZedExecutionContext
): Promise<BatchExecutionResult> {
  const resultsContext: Record<string, any> = {};
  const executionLogs: string[] = [];

  for (let idx = 0; idx < steps.length; idx++) {
    const step = steps[idx];
    const opName = step.op.trim();
    const command = getAxesAgentCommandByToolName(opName);

    if (!command) {
      const err = `Unknown operation: "${opName}" at step ${idx + 1}.`;
      executionLogs.push(`${opName}:FAILED(${err})`);
      return {
        ok: false,
        executedCount: idx,
        totalSteps: steps.length,
        logs: executionLogs,
        receipt: executionLogs.join(" | "),
        context: resultsContext,
        error: err,
      };
    }

    const resolvedArgs = resolveRefs(step.args || {}, resultsContext);

    try {
      const toolRes: ZedToolResult = await command.handler(ctx, resolvedArgs);

      if (!toolRes.success) {
        const err = toolRes.error || toolRes.message || "Operation failed";
        executionLogs.push(`${step.ref ? step.ref + ":" : ""}${opName}:FAILED(${err})`);
        return {
          ok: false,
          executedCount: idx,
          totalSteps: steps.length,
          logs: executionLogs,
          receipt: executionLogs.join(" | "),
          context: resultsContext,
          error: err,
        };
      }

      // Save output in results context under ref if designated
      if (step.ref) {
        resultsContext[step.ref] = toolRes.data || { ok: true, message: toolRes.message };
      }

      const summaryNote = toolRes.affectedEntity?.name || toolRes.affectedEntity?.id || "OK";
      executionLogs.push(`${step.ref ? step.ref + ":" : ""}${opName}:OK(${summaryNote})`);
    } catch (err: any) {
      const msg = err?.message || "Execution exception";
      executionLogs.push(`${step.ref ? step.ref + ":" : ""}${opName}:ERR(${msg})`);
      return {
        ok: false,
        executedCount: idx,
        totalSteps: steps.length,
        logs: executionLogs,
        receipt: executionLogs.join(" | "),
        context: resultsContext,
        error: msg,
      };
    }
  }

  return {
    ok: true,
    executedCount: steps.length,
    totalSteps: steps.length,
    logs: executionLogs,
    receipt: `Done (${steps.length} ops): ${executionLogs.join(" | ")}`,
    context: resultsContext,
  };
}
