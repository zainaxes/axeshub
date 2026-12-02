import type { ModelTier, ProviderId } from "@/lib/agent/types";
import { normalizeProviderId } from "@/lib/agent/security/vault";

export interface ProviderModelEntry {
  id: string;
  label: string;
  provider: ProviderId;
  tier: Exclude<ModelTier, "tier0">;
  contextWindowTokens: number;
  supportsTools: boolean;
  supportsVision: boolean;
  inputCostPer1M: number;
  cachedInputCostPer1M: number;
  outputCostPer1M: number;
}

export const AGENT_MODEL_CATALOG: ProviderModelEntry[] = [
  // Google Gemini
  {
    id: "gemini-3-flash-preview",
    label: "Gemini 3 Flash",
    provider: "google",
    tier: "tier1",
    contextWindowTokens: 1_000_000,
    supportsTools: true,
    supportsVision: true,
    inputCostPer1M: 0.15,
    cachedInputCostPer1M: 0.0375,
    outputCostPer1M: 0.6,
  },
  {
    id: "gemini-3.8-flash",
    label: "Gemini 3.8 Flash",
    provider: "google",
    tier: "tier1",
    contextWindowTokens: 1_000_000,
    supportsTools: true,
    supportsVision: true,
    inputCostPer1M: 0.2,
    cachedInputCostPer1M: 0.05,
    outputCostPer1M: 0.8,
  },
  {
    id: "gemini-3.1-pro-preview",
    label: "Gemini 3.1 Pro",
    provider: "google",
    tier: "tier2",
    contextWindowTokens: 1_000_000,
    supportsTools: true,
    supportsVision: true,
    inputCostPer1M: 1.25,
    cachedInputCostPer1M: 0.31,
    outputCostPer1M: 5.0,
  },
  {
    id: "gemini-4-hydrogen",
    label: "Gemini 4 Hydrogen",
    provider: "google",
    tier: "tier2",
    contextWindowTokens: 1_000_000,
    supportsTools: true,
    supportsVision: true,
    inputCostPer1M: 1.5,
    cachedInputCostPer1M: 0.375,
    outputCostPer1M: 6.0,
  },
  // OpenAI
  {
    id: "gpt-4o-mini",
    label: "GPT-4o Mini",
    provider: "openai",
    tier: "tier1",
    contextWindowTokens: 128_000,
    supportsTools: true,
    supportsVision: true,
    inputCostPer1M: 0.15,
    cachedInputCostPer1M: 0.075,
    outputCostPer1M: 0.6,
  },
  {
    id: "gpt-4o",
    label: "GPT-4o",
    provider: "openai",
    tier: "tier2",
    contextWindowTokens: 128_000,
    supportsTools: true,
    supportsVision: true,
    inputCostPer1M: 2.5,
    cachedInputCostPer1M: 1.25,
    outputCostPer1M: 10.0,
  },
  {
    id: "o3-mini",
    label: "o3-mini",
    provider: "openai",
    tier: "tier2",
    contextWindowTokens: 200_000,
    supportsTools: true,
    supportsVision: false,
    inputCostPer1M: 1.1,
    cachedInputCostPer1M: 0.55,
    outputCostPer1M: 4.4,
  },
  // Anthropic
  {
    id: "claude-3-5-haiku-latest",
    label: "Claude 3.5 Haiku",
    provider: "anthropic",
    tier: "tier1",
    contextWindowTokens: 200_000,
    supportsTools: true,
    supportsVision: true,
    inputCostPer1M: 0.8,
    cachedInputCostPer1M: 0.08,
    outputCostPer1M: 4.0,
  },
  {
    id: "claude-3-7-sonnet-latest",
    label: "Claude 3.7 Sonnet",
    provider: "anthropic",
    tier: "tier2",
    contextWindowTokens: 200_000,
    supportsTools: true,
    supportsVision: true,
    inputCostPer1M: 3.0,
    cachedInputCostPer1M: 0.3,
    outputCostPer1M: 15.0,
  },
  // Groq
  {
    id: "llama-3.3-70b-versatile",
    label: "Llama 3.3 70B",
    provider: "groq",
    tier: "tier1",
    contextWindowTokens: 128_000,
    supportsTools: true,
    supportsVision: false,
    inputCostPer1M: 0.59,
    cachedInputCostPer1M: 0.59,
    outputCostPer1M: 0.79,
  },
  {
    id: "deepseek-r1-distill-llama-70b",
    label: "DeepSeek R1 70B",
    provider: "groq",
    tier: "tier2",
    contextWindowTokens: 128_000,
    supportsTools: true,
    supportsVision: false,
    inputCostPer1M: 0.75,
    cachedInputCostPer1M: 0.75,
    outputCostPer1M: 0.99,
  },
];

export function resolveModelForTier(
  providerRaw: ProviderId,
  tier: Exclude<ModelTier, "tier0">,
  preferredModelId?: string | null
): ProviderModelEntry {
  const provider = normalizeProviderId(providerRaw);

  if (preferredModelId?.trim()) {
    const exact = AGENT_MODEL_CATALOG.find(
      (m) => m.id === preferredModelId.trim() && m.provider === provider
    );
    if (exact) {
      // Only honor explicit override if user picked Tier 2 or explicit custom model;
      // if routing decided Tier 1 for speed/cost and user left default, allow fast model selection.
      if (exact.tier === tier || tier === "tier2") {
        return exact;
      }
    }
  }

  const tierMatch = AGENT_MODEL_CATALOG.find(
    (m) => m.provider === provider && m.tier === tier
  );
  if (tierMatch) return tierMatch;

  const anyProviderMatch = AGENT_MODEL_CATALOG.find((m) => m.provider === provider);
  if (anyProviderMatch) return anyProviderMatch;

  return {
    id: preferredModelId?.trim() || "gpt-4o-mini",
    label: preferredModelId?.trim() || "Custom Model",
    provider,
    tier,
    contextWindowTokens: 128_000,
    supportsTools: true,
    supportsVision: false,
    inputCostPer1M: 0.5,
    cachedInputCostPer1M: 0.25,
    outputCostPer1M: 1.5,
  };
}

export function estimateUsageCostUsd(params: {
  model: ProviderModelEntry;
  inputTokens: number;
  cachedTokens: number;
  outputTokens: number;
}): number {
  const uncachedInput = Math.max(0, params.inputTokens - params.cachedTokens);
  const cost =
    (uncachedInput / 1_000_000) * params.model.inputCostPer1M +
    (params.cachedTokens / 1_000_000) * params.model.cachedInputCostPer1M +
    (params.outputTokens / 1_000_000) * params.model.outputCostPer1M;
  return Math.round(cost * 1_000_000) / 1_000_000;
}
