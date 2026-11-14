import type { AgentProviderId, ModelCapabilityProfile } from "../types";

const KNOWN_MODEL_PROFILES: Array<{
  providerId: AgentProviderId;
  match: RegExp;
  profile: Omit<ModelCapabilityProfile, "providerId" | "modelId" | "label">;
}> = [
  // Google Gemini family
  {
    providerId: "gemini",
    match: /^gemini-2\.5-pro/i,
    profile: {
      contextWindow: 1_048_576,
      maxOutputTokens: 65_536,
      supportsToolCalling: true,
      supportsParallelToolCalls: true,
      supportsStructuredOutput: true,
      supportsImageInput: true,
      supportsStreaming: true,
      supportsReasoningConfig: true,
      supportsPromptCaching: true,
      supportsLiveVoice: false,
      inputCostPer1MTokensUsd: 1.25,
      cachedInputCostPer1MTokensUsd: 0.31,
      outputCostPer1MTokensUsd: 10.0,
    },
  },
  {
    providerId: "gemini",
    match: /^gemini-(?:2\.5|3(?:\.[0-9])?)-flash-lite/i,
    profile: {
      contextWindow: 1_048_576,
      maxOutputTokens: 65_536,
      supportsToolCalling: true,
      supportsParallelToolCalls: true,
      supportsStructuredOutput: true,
      supportsImageInput: true,
      supportsStreaming: true,
      supportsReasoningConfig: false,
      supportsPromptCaching: true,
      supportsLiveVoice: false,
      inputCostPer1MTokensUsd: 0.1,
      cachedInputCostPer1MTokensUsd: 0.025,
      outputCostPer1MTokensUsd: 0.4,
    },
  },
  {
    providerId: "gemini",
    match: /native-audio|live/i,
    profile: {
      contextWindow: 128_000,
      maxOutputTokens: 8_192,
      supportsToolCalling: true,
      supportsParallelToolCalls: true,
      supportsStructuredOutput: false,
      supportsImageInput: true,
      supportsStreaming: true,
      supportsReasoningConfig: false,
      supportsPromptCaching: false,
      supportsLiveVoice: true,
      inputCostPer1MTokensUsd: 0.5,
      outputCostPer1MTokensUsd: 2.0,
    },
  },
  {
    providerId: "gemini",
    match: /^gemini-(?:2\.5|3(?:\.[0-9])?)-flash/i,
    profile: {
      contextWindow: 1_048_576,
      maxOutputTokens: 65_536,
      supportsToolCalling: true,
      supportsParallelToolCalls: true,
      supportsStructuredOutput: true,
      supportsImageInput: true,
      supportsStreaming: true,
      supportsReasoningConfig: true,
      supportsPromptCaching: true,
      supportsLiveVoice: false,
      inputCostPer1MTokensUsd: 0.3,
      cachedInputCostPer1MTokensUsd: 0.075,
      outputCostPer1MTokensUsd: 2.5,
    },
  },
  {
    providerId: "gemini",
    match: /^gemini-2\.0-flash/i,
    profile: {
      contextWindow: 1_048_576,
      maxOutputTokens: 8_192,
      supportsToolCalling: true,
      supportsParallelToolCalls: true,
      supportsStructuredOutput: true,
      supportsImageInput: true,
      supportsStreaming: true,
      supportsReasoningConfig: false,
      supportsPromptCaching: true,
      supportsLiveVoice: false,
      inputCostPer1MTokensUsd: 0.1,
      cachedInputCostPer1MTokensUsd: 0.025,
      outputCostPer1MTokensUsd: 0.4,
    },
  },

  // OpenAI family
  {
    providerId: "openai",
    match: /^(?:gpt-5|gpt-4\.1(?!-mini|-nano))/i,
    profile: {
      contextWindow: 1_047_576,
      maxOutputTokens: 32_768,
      supportsToolCalling: true,
      supportsParallelToolCalls: true,
      supportsStructuredOutput: true,
      supportsImageInput: true,
      supportsStreaming: true,
      supportsReasoningConfig: /^gpt-5/i.test("gpt-5"),
      supportsPromptCaching: true,
      supportsLiveVoice: false,
      inputCostPer1MTokensUsd: 2.0,
      cachedInputCostPer1MTokensUsd: 0.5,
      outputCostPer1MTokensUsd: 8.0,
    },
  },
  {
    providerId: "openai",
    match: /^gpt-4\.1-mini/i,
    profile: {
      contextWindow: 1_047_576,
      maxOutputTokens: 32_768,
      supportsToolCalling: true,
      supportsParallelToolCalls: true,
      supportsStructuredOutput: true,
      supportsImageInput: true,
      supportsStreaming: true,
      supportsReasoningConfig: false,
      supportsPromptCaching: true,
      supportsLiveVoice: false,
      inputCostPer1MTokensUsd: 0.4,
      cachedInputCostPer1MTokensUsd: 0.1,
      outputCostPer1MTokensUsd: 1.6,
    },
  },
  {
    providerId: "openai",
    match: /^gpt-4\.1-nano/i,
    profile: {
      contextWindow: 1_047_576,
      maxOutputTokens: 32_768,
      supportsToolCalling: true,
      supportsParallelToolCalls: true,
      supportsStructuredOutput: true,
      supportsImageInput: true,
      supportsStreaming: true,
      supportsReasoningConfig: false,
      supportsPromptCaching: true,
      supportsLiveVoice: false,
      inputCostPer1MTokensUsd: 0.1,
      cachedInputCostPer1MTokensUsd: 0.025,
      outputCostPer1MTokensUsd: 0.4,
    },
  },
  {
    providerId: "openai",
    match: /^(?:o1|o3|o4)(?:-mini|-pro)?/i,
    profile: {
      contextWindow: 200_000,
      maxOutputTokens: 100_000,
      supportsToolCalling: true,
      supportsParallelToolCalls: true,
      supportsStructuredOutput: true,
      supportsImageInput: true,
      supportsStreaming: true,
      supportsReasoningConfig: true,
      supportsPromptCaching: true,
      supportsLiveVoice: false,
      inputCostPer1MTokensUsd: 1.1,
      cachedInputCostPer1MTokensUsd: 0.275,
      outputCostPer1MTokensUsd: 4.4,
    },
  },
  {
    providerId: "openai",
    match: /^gpt-4o-mini/i,
    profile: {
      contextWindow: 128_000,
      maxOutputTokens: 16_384,
      supportsToolCalling: true,
      supportsParallelToolCalls: true,
      supportsStructuredOutput: true,
      supportsImageInput: true,
      supportsStreaming: true,
      supportsReasoningConfig: false,
      supportsPromptCaching: true,
      supportsLiveVoice: false,
      inputCostPer1MTokensUsd: 0.15,
      cachedInputCostPer1MTokensUsd: 0.075,
      outputCostPer1MTokensUsd: 0.6,
    },
  },
  {
    providerId: "openai",
    match: /^gpt-4o/i,
    profile: {
      contextWindow: 128_000,
      maxOutputTokens: 16_384,
      supportsToolCalling: true,
      supportsParallelToolCalls: true,
      supportsStructuredOutput: true,
      supportsImageInput: true,
      supportsStreaming: true,
      supportsReasoningConfig: false,
      supportsPromptCaching: true,
      supportsLiveVoice: false,
      inputCostPer1MTokensUsd: 2.5,
      cachedInputCostPer1MTokensUsd: 1.25,
      outputCostPer1MTokensUsd: 10.0,
    },
  },

  // Anthropic Claude family
  {
    providerId: "anthropic",
    match: /claude-(?:opus-4|4-opus)/i,
    profile: {
      contextWindow: 200_000,
      maxOutputTokens: 32_000,
      supportsToolCalling: true,
      supportsParallelToolCalls: true,
      supportsStructuredOutput: true,
      supportsImageInput: true,
      supportsStreaming: true,
      supportsReasoningConfig: true,
      supportsPromptCaching: true,
      supportsLiveVoice: false,
      inputCostPer1MTokensUsd: 15.0,
      cachedInputCostPer1MTokensUsd: 1.5,
      outputCostPer1MTokensUsd: 75.0,
    },
  },
  {
    providerId: "anthropic",
    match: /claude-(?:sonnet-4|4-sonnet|3-7-sonnet|3\.7-sonnet)/i,
    profile: {
      contextWindow: 200_000,
      maxOutputTokens: 64_000,
      supportsToolCalling: true,
      supportsParallelToolCalls: true,
      supportsStructuredOutput: true,
      supportsImageInput: true,
      supportsStreaming: true,
      supportsReasoningConfig: true,
      supportsPromptCaching: true,
      supportsLiveVoice: false,
      inputCostPer1MTokensUsd: 3.0,
      cachedInputCostPer1MTokensUsd: 0.3,
      outputCostPer1MTokensUsd: 15.0,
    },
  },
  {
    providerId: "anthropic",
    match: /claude-3-5-haiku/i,
    profile: {
      contextWindow: 200_000,
      maxOutputTokens: 8_192,
      supportsToolCalling: true,
      supportsParallelToolCalls: true,
      supportsStructuredOutput: true,
      supportsImageInput: true,
      supportsStreaming: true,
      supportsReasoningConfig: false,
      supportsPromptCaching: true,
      supportsLiveVoice: false,
      inputCostPer1MTokensUsd: 0.8,
      cachedInputCostPer1MTokensUsd: 0.08,
      outputCostPer1MTokensUsd: 4.0,
    },
  },
];

// Models known to lack chat/tool calling (embeddings, image-gen, video-gen, TTS)
const NON_TOOL_MODEL_RE = /(embedding|imagen|veo|tts|whisper|dall-e|moderation|rerank|nano-banana|lyria|aqa)/i;

export function resolveModelCapabilities(
  providerId: AgentProviderId,
  modelId: string,
  label?: string
): ModelCapabilityProfile {
  const cleanId = modelId.trim().replace(/^models\//i, "");
  const nonTool = NON_TOOL_MODEL_RE.test(cleanId);

  for (const entry of KNOWN_MODEL_PROFILES) {
    if (entry.providerId === providerId && entry.match.test(cleanId)) {
      const supportsReasoningConfig =
        providerId === "openai"
          ? /^(?:o[134]|gpt-5)/i.test(cleanId)
          : entry.profile.supportsReasoningConfig;
      return {
        providerId,
        modelId: cleanId,
        label: label || cleanId,
        ...entry.profile,
        supportsReasoningConfig,
      };
    }
  }

  return {
    providerId,
    modelId: cleanId,
    label: label || cleanId,
    contextWindow: providerId === "gemini" ? 1_000_000 : 128_000,
    maxOutputTokens: 8_192,
    supportsToolCalling: !nonTool,
    supportsParallelToolCalls: !nonTool,
    supportsStructuredOutput: !nonTool,
    supportsImageInput: !nonTool && !/deepseek-chat|llama-3\.1-8b|mixtral/i.test(cleanId),
    supportsStreaming: true,
    supportsReasoningConfig: /^(?:o[134]|gpt-5|claude-3-7|claude-(?:sonnet|opus)-4|gemini-(?:2\.5|3)|deepseek-r1)/i.test(
      cleanId
    ),
    supportsPromptCaching: providerId === "openai" || providerId === "anthropic" || providerId === "gemini",
    supportsLiveVoice: providerId === "gemini" && /native-audio|live/i.test(cleanId),
  };
}

export function assertModelSupportsOperation(
  capabilities: ModelCapabilityProfile,
  requirements: {
    requiresToolCalling?: boolean;
    requiresImageInput?: boolean;
    requiresStructuredOutput?: boolean;
    requiresStreaming?: boolean;
  }
): { ok: true } | { ok: false; reason: string } {
  if (requirements.requiresToolCalling && !capabilities.supportsToolCalling) {
    return {
      ok: false,
      reason: `Model "${capabilities.modelId}" (${capabilities.providerId}) does not support function/tool calling.`,
    };
  }
  if (requirements.requiresImageInput && !capabilities.supportsImageInput) {
    return {
      ok: false,
      reason: `Model "${capabilities.modelId}" (${capabilities.providerId}) does not support image attachments.`,
    };
  }
  if (requirements.requiresStructuredOutput && !capabilities.supportsStructuredOutput) {
    return {
      ok: false,
      reason: `Model "${capabilities.modelId}" (${capabilities.providerId}) does not support structured JSON outputs.`,
    };
  }
  if (requirements.requiresStreaming && !capabilities.supportsStreaming) {
    return {
      ok: false,
      reason: `Model "${capabilities.modelId}" (${capabilities.providerId}) does not support streaming.`,
    };
  }
  return { ok: true };
}
