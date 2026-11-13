import type { AgentPersistenceRepository } from "../persistence/repository";
import type {
  AgentProviderId,
  ModelCapabilityProfile,
  NormalizedTokenUsage,
  RunSpendLimits,
} from "../types";

export function estimateUsageCostUsd(params: {
  capabilities?: ModelCapabilityProfile;
  inputTokens: number;
  cachedInputTokens?: number;
  outputTokens: number;
}): number {
  const cap = params.capabilities;
  const inPrice = cap?.inputCostPer1MTokensUsd ?? 0.5;
  const cachedPrice = cap?.cachedInputCostPer1MTokensUsd ?? inPrice * 0.25;
  const outPrice = cap?.outputCostPer1MTokensUsd ?? 2.0;

  const uncachedIn = Math.max(0, params.inputTokens - (params.cachedInputTokens ?? 0));
  const cost =
    (uncachedIn / 1_000_000) * inPrice +
    ((params.cachedInputTokens ?? 0) / 1_000_000) * cachedPrice +
    (params.outputTokens / 1_000_000) * outPrice;

  return Number(cost.toFixed(6));
}

export class UsageAndCostManager {
  constructor(private repo: AgentPersistenceRepository) {}

  async assertWithinBudget(params: {
    storeId: string;
    currentRunTokens: number;
    currentRunCostUsd: number;
    limits: RunSpendLimits;
  }): Promise<{ ok: true } | { ok: false; reason: string }> {
    if (params.currentRunTokens >= params.limits.maxTokensPerRun) {
      return {
        ok: false,
        reason: `Run token budget reached (${params.currentRunTokens} / ${params.limits.maxTokensPerRun} tokens).`,
      };
    }

    if (params.currentRunCostUsd >= params.limits.maxCostUsdPerRun) {
      return {
        ok: false,
        reason: `Run spending limit reached ($${params.currentRunCostUsd.toFixed(4)} / $${params.limits.maxCostUsdPerRun.toFixed(2)}).`,
      };
    }

    if (params.limits.dailyStoreCostLimitUsd && params.limits.dailyStoreCostLimitUsd > 0) {
      const startOfDay = new Date();
      startOfDay.setUTCHours(0, 0, 0, 0);
      const daily = await this.repo.getStoreDailyUsageCost(
        params.storeId,
        startOfDay.toISOString()
      );
      if (daily.totalCostUsd >= params.limits.dailyStoreCostLimitUsd) {
        return {
          ok: false,
          reason: `Daily store AI spend limit reached ($${daily.totalCostUsd.toFixed(4)} / $${params.limits.dailyStoreCostLimitUsd.toFixed(2)}).`,
        };
      }
    }

    return { ok: true };
  }

  async recordTurnUsage(params: {
    runId: string;
    storeId: string;
    userId: string;
    providerId: AgentProviderId;
    modelId: string;
    usage: NormalizedTokenUsage;
  }): Promise<void> {
    await this.repo.recordUsage({
      runId: params.runId,
      storeId: params.storeId,
      userId: params.userId,
      usage: params.usage,
    });
  }
}
