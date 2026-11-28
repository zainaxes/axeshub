export type SidekickProviderId =
  | "google"
  | "openai"
  | "anthropic"
  | "groq"
  | "custom";

export interface SidekickByokConfig {
  provider: SidekickProviderId;
  apiKey: string;
  model: string;
  baseUrl?: string;
}

export interface SidekickProviderMeta {
  id: SidekickProviderId;
  label: string;
  defaultModel: string;
  suggestedModels: string[];
  keyPlaceholder: string;
  requiresBaseUrl?: boolean;
}

export const SIDEKICK_PROVIDERS: Record<SidekickProviderId, SidekickProviderMeta> = {
  google: {
    id: "google",
    label: "Google Gemini",
    defaultModel: "gemini-3-flash-preview",
    suggestedModels: [
      "gemini-3-flash-preview",
      "gemini-3.8-flash",
      "gemini-3.5-flash",
      "gemini-flash-latest",
      "gemini-3.1-pro-preview",
    ],
    keyPlaceholder: "AIza...",
  },
  openai: {
    id: "openai",
    label: "OpenAI",
    defaultModel: "gpt-4o-mini",
    suggestedModels: ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini"],
    keyPlaceholder: "sk-...",
  },
  anthropic: {
    id: "anthropic",
    label: "Anthropic",
    defaultModel: "claude-3-5-sonnet-latest",
    suggestedModels: ["claude-3-5-sonnet-latest", "claude-3-5-haiku-latest"],
    keyPlaceholder: "sk-ant-...",
  },
  groq: {
    id: "groq",
    label: "Groq",
    defaultModel: "llama-3.3-70b-versatile",
    suggestedModels: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"],
    keyPlaceholder: "gsk_...",
  },
  custom: {
    id: "custom",
    label: "Custom OpenAI-Compatible",
    defaultModel: "gpt-4o-mini",
    suggestedModels: ["gpt-4o-mini", "llama3.1", "qwen2.5-coder"],
    keyPlaceholder: "sk-... (optional for local)",
    requiresBaseUrl: true,
  },
};

export const BYOK_STORAGE_KEY = "axeshub_sidekick_byok_v1";

export const DEFAULT_BYOK_CONFIG: SidekickByokConfig = {
  provider: "google",
  apiKey: "",
  model: "gemini-3-flash-preview",
  baseUrl: "",
};

export function loadByokConfig(): SidekickByokConfig {
  if (typeof window === "undefined") return DEFAULT_BYOK_CONFIG;
  try {
    const raw = window.localStorage.getItem(BYOK_STORAGE_KEY);
    if (!raw) return DEFAULT_BYOK_CONFIG;
    const parsed = JSON.parse(raw) as Partial<SidekickByokConfig>;
    const provider: SidekickProviderId =
      parsed.provider && parsed.provider in SIDEKICK_PROVIDERS
        ? parsed.provider
        : "google";
    let model =
      typeof parsed.model === "string" && parsed.model.trim()
        ? parsed.model.trim()
        : SIDEKICK_PROVIDERS[provider].defaultModel;
    if (
      provider === "google" &&
      (model === "gemini-2.5-flash" || model === "gemini-3.0-flash")
    ) {
      model = "gemini-3-flash-preview";
    }
    return {
      provider,
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
      model,
      baseUrl: typeof parsed.baseUrl === "string" ? parsed.baseUrl : "",
    };
  } catch {
    return DEFAULT_BYOK_CONFIG;
  }
}

export function saveByokConfig(config: SidekickByokConfig): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify(config));
}

export function buildByokHeaders(config: SidekickByokConfig): Record<string, string> {
  const headers: Record<string, string> = {
    "x-ai-provider": config.provider,
    "x-ai-model": config.model || SIDEKICK_PROVIDERS[config.provider].defaultModel,
  };
  if (config.apiKey.trim()) {
    headers["x-ai-key"] = config.apiKey.trim();
  }
  if (config.baseUrl?.trim()) {
    headers["x-ai-base-url"] = config.baseUrl.trim();
  }
  return headers;
}
