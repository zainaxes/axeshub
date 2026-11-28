export type SidekickProviderId =
  | "google"
  | "openai"
  | "anthropic"
  | "groq"
  | "custom";

export type ThinkingEffort = "minimal" | "low" | "medium" | "high" | "maximum";

export type ExecutionMode = "default" | "auto" | "turbo";

export interface ModelCapabilitySpec {
  id: string;
  label: string;
  provider: SidekickProviderId;
  contextWindow: string;
  supportsTools: boolean;
  supportsVision: boolean;
  thinkingLevels: ThinkingEffort[];
  defaultThinking?: ThinkingEffort;
  description: string;
}

export const MODEL_CATALOG: Record<SidekickProviderId, ModelCapabilitySpec[]> = {
  google: [
    {
      id: "gemini-3-flash-preview",
      label: "Gemini 3 Flash",
      provider: "google",
      contextWindow: "1M",
      supportsTools: true,
      supportsVision: true,
      thinkingLevels: ["minimal", "low", "medium", "high"],
      defaultThinking: "medium",
      description: "Fast multimodal reasoning and tool execution",
    },
    {
      id: "gemini-3.8-flash",
      label: "Gemini 3.8 Flash",
      provider: "google",
      contextWindow: "1M",
      supportsTools: true,
      supportsVision: true,
      thinkingLevels: ["minimal", "low", "medium", "high"],
      defaultThinking: "medium",
      description: "Next-gen speed and structured tool accuracy",
    },
    {
      id: "gemini-3.1-pro-preview",
      label: "Gemini 3.1 Pro",
      provider: "google",
      contextWindow: "1M",
      supportsTools: true,
      supportsVision: true,
      thinkingLevels: ["low", "medium", "high"],
      defaultThinking: "medium",
      description: "Deep analytical planning and complex workflows",
    },
  ],
  openai: [
    {
      id: "gpt-4o-mini",
      label: "GPT-4o Mini",
      provider: "openai",
      contextWindow: "128K",
      supportsTools: true,
      supportsVision: true,
      thinkingLevels: [],
      description: "Fast, cost-efficient tool calling",
    },
    {
      id: "gpt-4o",
      label: "GPT-4o",
      provider: "openai",
      contextWindow: "128K",
      supportsTools: true,
      supportsVision: true,
      thinkingLevels: [],
      description: "High-reliability general flagship model",
    },
    {
      id: "o3-mini",
      label: "o3-mini",
      provider: "openai",
      contextWindow: "200K",
      supportsTools: true,
      supportsVision: false,
      thinkingLevels: ["low", "medium", "high"],
      defaultThinking: "medium",
      description: "Dedicated reasoning model with configurable effort",
    },
  ],
  anthropic: [
    {
      id: "claude-3-5-sonnet-latest",
      label: "Claude 3.5 Sonnet",
      provider: "anthropic",
      contextWindow: "200K",
      supportsTools: true,
      supportsVision: true,
      thinkingLevels: [],
      description: "Balanced precision for store operations",
    },
    {
      id: "claude-3-7-sonnet-latest",
      label: "Claude 3.7 Sonnet",
      provider: "anthropic",
      contextWindow: "200K",
      supportsTools: true,
      supportsVision: true,
      thinkingLevels: ["low", "medium", "high", "maximum"],
      defaultThinking: "medium",
      description: "Extended thinking support for complex tasks",
    },
  ],
  groq: [
    {
      id: "llama-3.3-70b-versatile",
      label: "Llama 3.3 70B",
      provider: "groq",
      contextWindow: "128K",
      supportsTools: true,
      supportsVision: false,
      thinkingLevels: [],
      description: "Ultra-low latency open-weights inference",
    },
    {
      id: "deepseek-r1-distill-llama-70b",
      label: "DeepSeek R1 70B",
      provider: "groq",
      contextWindow: "128K",
      supportsTools: true,
      supportsVision: false,
      thinkingLevels: ["low", "medium", "high"],
      defaultThinking: "medium",
      description: "Reasoning-distilled model on Groq",
    },
  ],
  custom: [
    {
      id: "gpt-4o-mini",
      label: "Custom Model",
      provider: "custom",
      contextWindow: "Custom",
      supportsTools: true,
      supportsVision: false,
      thinkingLevels: [],
      description: "OpenAI-compatible custom endpoint",
    },
  ],
};

export function getModelSpec(
  provider: SidekickProviderId,
  modelId: string
): ModelCapabilitySpec {
  const list = MODEL_CATALOG[provider] || MODEL_CATALOG.google;
  return (
    list.find((m) => m.id === modelId) || {
      id: modelId || list[0].id,
      label: modelId || list[0].label,
      provider,
      contextWindow: "Unknown",
      supportsTools: true,
      supportsVision: false,
      thinkingLevels: [],
      description: "Custom configured model",
    }
  );
}

export function resolveThinkingEffortForModel(
  provider: SidekickProviderId,
  modelId: string,
  requested?: string | null
): ThinkingEffort | null {
  const spec = getModelSpec(provider, modelId);
  if (spec.thinkingLevels.length === 0) return null;
  if (requested && spec.thinkingLevels.includes(requested as ThinkingEffort)) {
    return requested as ThinkingEffort;
  }
  return spec.defaultThinking || spec.thinkingLevels[0];
}

export const THINKING_LABELS: Record<ThinkingEffort, string> = {
  minimal: "Minimal",
  low: "Low",
  medium: "Medium",
  high: "High",
  maximum: "Maximum",
};

export const EXECUTION_MODE_META: Record<
  ExecutionMode,
  { label: string; shortDesc: string; policyDesc: string }
> = {
  default: {
    label: "Default",
    shortDesc: "Step-by-step approval",
    policyDesc: "Requests your approval before every tool operation.",
  },
  auto: {
    label: "Auto",
    shortDesc: "Supervised autonomy",
    policyDesc: "Runs routine reads and safe edits automatically; asks before destructive actions.",
  },
  turbo: {
    label: "Turbo",
    shortDesc: "Full workflow speed",
    policyDesc: "Executes multi-step authorized workflows end-to-end with minimal interruptions.",
  },
};
