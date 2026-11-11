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
  const start = Date.now();

  if (!trimmedKey || trimmedKey.length < 8) {
    return {
      success: false,
      latencyMs: 0,
      message: "Invalid API key.",
      models: [],
    };
  }

  try {
    if (providerId === "gemini") {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=${encodeURIComponent(
          trimmedKey
        )}`,
        { cache: "no-store" }
      );
      const latencyMs = Date.now() - start;
      if (!res.ok) {
        const errText = await res.text();
        return {
          success: false,
          latencyMs,
          message: `Provider error (${res.status}): ${errText.slice(0, 260)}`,
          models: [],
        };
      }

      const data = (await res.json()) as {
        models?: Array<{
          name?: string;
          displayName?: string;
          supportedGenerationMethods?: string[];
        }>;
      };

      const models: AxesModelOption[] = (data.models || [])
        .filter((m) => {
          const methods = m.supportedGenerationMethods || [];
          return (
            methods.includes("generateContent") ||
            methods.includes("bidiGenerateContent")
          );
        })
        .map((m) => {
          const id = String(m.name || "").replace(/^models\//, "");
          const methods = m.supportedGenerationMethods || [];
          return {
            id,
            label: m.displayName ? `${m.displayName} (${id})` : id,
            providerId: "gemini",
            supportsReasoning: /2\.5|3\.|thinking/i.test(id),
            supportsLiveVoice: methods.includes("bidiGenerateContent"),
          };
        });

      return {
        success: true,
        latencyMs,
        message: `Connected (${latencyMs}ms). Loaded ${models.length} models.`,
        models,
      };
    }

    if (providerId === "anthropic") {
      const res = await fetch("https://api.anthropic.com/v1/models?limit=100", {
        headers: {
          "x-api-key": trimmedKey,
          "anthropic-version": "2023-06-01",
        },
        cache: "no-store",
      });
      const latencyMs = Date.now() - start;
      if (!res.ok) {
        const errText = await res.text();
        return {
          success: false,
          latencyMs,
          message: `Provider error (${res.status}): ${errText.slice(0, 260)}`,
          models: [],
        };
      }
      const data = (await res.json()) as {
        data?: Array<{ id: string; display_name?: string }>;
      };
      const models: AxesModelOption[] = (data.data || []).map((m) => ({
        id: m.id,
        label: m.display_name ? `${m.display_name} (${m.id})` : m.id,
        providerId: "anthropic",
        supportsReasoning: /3-7|sonnet-4|opus-4|4-/i.test(m.id),
        supportsLiveVoice: false,
      }));
      return {
        success: true,
        latencyMs,
        message: `Connected (${latencyMs}ms). Loaded ${models.length} models.`,
        models,
      };
    }

    // OpenAI / OpenRouter / Custom OpenAI-compatible
    const base =
      providerId === "openrouter"
        ? "https://openrouter.ai/api/v1"
        : providerId === "custom" && customBaseUrl
          ? customBaseUrl.replace(/\/+$/, "")
          : "https://api.openai.com/v1";

    const res = await fetch(`${base}/models`, {
      headers: { Authorization: `Bearer ${trimmedKey}` },
      cache: "no-store",
    });
    const latencyMs = Date.now() - start;
    if (!res.ok) {
      const errText = await res.text();
      return {
        success: false,
        latencyMs,
        message: `Provider error (${res.status}): ${errText.slice(0, 260)}`,
        models: [],
      };
    }

    const data = (await res.json()) as {
      data?: Array<{ id: string; name?: string }>;
    };
    const models: AxesModelOption[] = (data.data || [])
      .map((m) => ({
        id: m.id,
        label: m.name && m.name !== m.id ? `${m.name} (${m.id})` : m.id,
        providerId,
        supportsReasoning: /^o[134]|reasoning|thinking|claude-3\.7|gemini-2\.5|gemini-3/i.test(
          m.id
        ),
        supportsLiveVoice: false,
      }))
      .sort((a, b) => a.id.localeCompare(b.id));

    return {
      success: true,
      latencyMs,
      message: `Connected (${latencyMs}ms). Loaded ${models.length} models.`,
      models,
    };
  } catch (err) {
    return {
      success: false,
      latencyMs: Date.now() - start,
      message: `Network error: ${err instanceof Error ? err.message : "Failed"}`,
      models: [],
    };
  }
}
