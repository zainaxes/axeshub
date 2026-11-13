import { createDefaultProviderRegistry } from "@/lib/agent/providers";
import type { AxesAgentProviderId, AxesModelOption } from "./types";

export interface ProviderDiscoveryResult {
  success: boolean;
  latencyMs: number;
  message: string;
  models: AxesModelOption[];
}

export async function discoverProviderModels(params: {
  providerId: AxesAgentProviderId;
  apiKey: string;
  customBaseUrl?: string;
}): Promise<ProviderDiscoveryResult> {
  const { providerId, apiKey, customBaseUrl } = params;
  const trimmedKey = apiKey.trim();

  if (!trimmedKey || trimmedKey.length < 8) {
    return {
      success: false,
      latencyMs: 0,
      message: "Invalid API key.",
      models: [],
    };
  }

  const registry = createDefaultProviderRegistry();
  const adapter = registry.get(providerId);
  if (!adapter || !adapter.validateCredentials) {
    return {
      success: false,
      latencyMs: 0,
      message: `Unsupported provider "${providerId}".`,
      models: [],
    };
  }

  const res = await adapter.validateCredentials({
    apiKey: trimmedKey,
    customBaseUrl,
  });

  if (!res.valid) {
    return {
      success: false,
      latencyMs: res.latencyMs,
      message: res.error || "Failed to validate credentials.",
      models: [],
    };
  }

  const models: AxesModelOption[] = (res.models || []).map((m) => ({
    id: m.modelId,
    label: m.label,
    providerId: m.providerId,
    supportsReasoning: m.supportsReasoningConfig,
    supportsLiveVoice: m.supportsLiveVoice,
  }));

  return {
    success: true,
    latencyMs: res.latencyMs,
    message: `Connected (${res.latencyMs}ms). Loaded ${models.length} models.`,
    models,
  };
}
