import type { AgentRoleMode } from "@/lib/agent/types";

export interface CircuitBreakerConfig {
  maxStepsPerTurn: number;
  maxDuplicateCalls: number;
  maxTokensBudget: number;
  maxCostUsd: number;
}

export function getDefaultCircuitBreakerConfig(roleMode: AgentRoleMode): CircuitBreakerConfig {
  return {
    maxStepsPerTurn: roleMode === "FOUNDER_OWNER" ? 20 : 8,
    maxDuplicateCalls: 2,
    maxTokensBudget: roleMode === "FOUNDER_OWNER" ? 120_000 : 60_000,
    maxCostUsd: roleMode === "FOUNDER_OWNER" ? 5.0 : 1.5,
  };
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => stableStringify(v)).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(",")}}`;
}

export interface CircuitTripResult {
  tripped: boolean;
  reason?: string;
  code?: "MAX_STEPS" | "DUPLICATE_LOOP" | "TOKEN_BUDGET" | "COST_BUDGET";
}

export class CircuitBreaker {
  private stepsUsed = 0;
  private callCounts = new Map<string, number>();
  private tokensUsed = 0;
  private costUsedUsd = 0;
  readonly config: CircuitBreakerConfig;

  constructor(roleMode: AgentRoleMode, overrides: Partial<CircuitBreakerConfig> = {}) {
    this.config = { ...getDefaultCircuitBreakerConfig(roleMode), ...overrides };
  }

  recordStepAndCheck(): CircuitTripResult {
    this.stepsUsed += 1;
    if (this.stepsUsed > this.config.maxStepsPerTurn) {
      return {
        tripped: true,
        code: "MAX_STEPS",
        reason: `Reached maxStepsPerTurn limit (${this.config.maxStepsPerTurn}). Halting turn safely.`,
      };
    }
    return { tripped: false };
  }

  recordToolCallAndCheck(toolName: string, args: unknown): CircuitTripResult {
    const fingerprint = `${toolName}::${stableStringify(args || {})}`;
    const count = (this.callCounts.get(fingerprint) || 0) + 1;
    this.callCounts.set(fingerprint, count);

    if (count >= this.config.maxDuplicateCalls) {
      return {
        tripped: true,
        code: "DUPLICATE_LOOP",
        reason: `Duplicate tool loop detected: "${toolName}" invoked ${count} times with identical arguments.`,
      };
    }
    return { tripped: false };
  }

  recordUsageAndCheck(tokensDelta: number, costDeltaUsd: number): CircuitTripResult {
    this.tokensUsed += Math.max(0, tokensDelta);
    this.costUsedUsd += Math.max(0, costDeltaUsd);

    if (this.tokensUsed > this.config.maxTokensBudget) {
      return {
        tripped: true,
        code: "TOKEN_BUDGET",
        reason: `Token budget exceeded (${this.tokensUsed}/${this.config.maxTokensBudget}).`,
      };
    }
    if (this.costUsedUsd > this.config.maxCostUsd) {
      return {
        tripped: true,
        code: "COST_BUDGET",
        reason: `Cost budget exceeded ($${this.costUsedUsd.toFixed(4)}/$${this.config.maxCostUsd.toFixed(2)}).`,
      };
    }
    return { tripped: false };
  }

  getState() {
    return {
      stepsUsed: this.stepsUsed,
      maxStepsPerTurn: this.config.maxStepsPerTurn,
      tokensUsed: this.tokensUsed,
      costUsedUsd: Math.round(this.costUsedUsd * 1_000_000) / 1_000_000,
    };
  }
}
