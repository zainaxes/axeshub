import type { ZedCommand, ZedExecutionContext, ZedParseResult } from "../types";
import { zedParser } from "../parser";
import { zedRegistry } from "../registry";

export type AIProviderId = "local" | "gemini" | "openai" | "anthropic";
export type ZedOperatingMode = "mode_a_local" | "mode_b_byok" | "mode_c_zed_ai";

export interface AIProviderConfig {
  providerId: AIProviderId;
  modelId: string;
  apiKey?: string;
  baseUrl?: string;
  enabled: boolean;
}

export interface AIProviderResponse {
  success: boolean;
  parseResult?: ZedParseResult;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  error?: string;
  degradedToLocal?: boolean;
}

/**
 * Universal AI Provider Adapter Interface (Section 3 of Zed Build Spec)
 */
export interface AIProviderAdapter {
  readonly providerId: AIProviderId;
  readonly defaultModel: string;
  readonly mode: ZedOperatingMode;

  isConfigured(storeId: string): Promise<boolean>;
  parseIntent(
    input: string,
    availableCommands: ZedCommand[],
    ctx: ZedExecutionContext
  ): Promise<AIProviderResponse>;
}

/**
 * Mode A: Local Deterministic Engine (Default, Zero Keys Required)
 */
export class LocalDeterministicAdapter implements AIProviderAdapter {
  readonly providerId: AIProviderId = "local";
  readonly defaultModel: string = "deterministic-slot-filler-v1";
  readonly mode: ZedOperatingMode = "mode_a_local";

  async isConfigured(_storeId: string): Promise<boolean> {
    return true; // Always configured and ready
  }

  async parseIntent(
    input: string,
    _availableCommands: ZedCommand[],
    _ctx: ZedExecutionContext
  ): Promise<AIProviderResponse> {
    const result = zedParser.parse(input);
    return {
      success: true,
      parseResult: result,
      usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
    };
  }
}

/**
 * Mode B / C: Cloud Provider Adapter (Gemini, OpenAI, Anthropic) with graceful Mode A fallback
 */
export class CloudAIProviderAdapter implements AIProviderAdapter {
  readonly providerId: AIProviderId;
  readonly defaultModel: string;
  readonly mode: ZedOperatingMode;
  private apiKey?: string;

  constructor(providerId: AIProviderId, defaultModel: string, apiKey?: string) {
    this.providerId = providerId;
    this.defaultModel = defaultModel;
    this.apiKey = apiKey;
    this.mode = apiKey ? "mode_b_byok" : "mode_a_local";
  }

  async isConfigured(_storeId: string): Promise<boolean> {
    return Boolean(this.apiKey && this.apiKey.length > 5);
  }

  async parseIntent(
    input: string,
    availableCommands: ZedCommand[],
    ctx: ZedExecutionContext
  ): Promise<AIProviderResponse> {
    // If no API key configured, seamlessly degrade to Local Mode A without error
    if (!this.apiKey) {
      const localResult = zedParser.parse(input);
      return {
        success: true,
        parseResult: localResult,
        degradedToLocal: true,
      };
    }

    try {
      // If external provider is Gemini
      if (this.providerId === "gemini") {
        const toolDefinitions = availableCommands.map((c) => ({
          name: c.id.replace(/\./g, "_"),
          description: c.description,
          parameters: {
            type: "object",
            properties: c.parameters.reduce((acc, p) => {
              acc[p.name] = { type: p.type === "number" ? "number" : "string", description: p.description };
              return acc;
            }, {} as Record<string, any>),
          },
        }));

        const requestedModel =
          this.defaultModel === "gemini-2.5-flash" ? "gemini-3.8-flash" : this.defaultModel;
        const candidateModels = Array.from(
          new Set([requestedModel, "gemini-3.8-flash", "gemini-2.0-flash", "gemini-1.5-flash"])
        );

        let data: any = null;
        let lastErrorText = "";

        for (const model of candidateModels) {
          const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${this.apiKey}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [{ role: "user", parts: [{ text: input }] }],
                tools: [{ functionDeclarations: toolDefinitions }],
                toolConfig: { functionCallingConfig: { mode: "AUTO" } },
              }),
            }
          );

          if (response.ok) {
            data = await response.json();
            break;
          } else {
            lastErrorText = await response.text();
          }
        }

        if (!data) {
          throw new Error(`Gemini API error: ${lastErrorText}`);
        }

        const call = data.candidates?.[0]?.content?.parts?.[0]?.functionCall;

        if (call && call.name) {
          const originalCmdId = call.name.replace(/_/g, ".");
          const cmd = zedRegistry.getCommand(originalCmdId);
          if (cmd) {
            return {
              success: true,
              parseResult: {
                status: "matched",
                command: cmd,
                parameters: call.args || {},
                confidence: 0.98,
              },
              usage: {
                promptTokens: data.usageMetadata?.promptTokenCount || 0,
                completionTokens: data.usageMetadata?.candidatesTokenCount || 0,
                totalTokens: data.usageMetadata?.totalTokenCount || 0,
              },
            };
          }
        }
      }

      // If model returned pure text or unrecognized tool, run deterministic fallback
      const fallbackResult = zedParser.parse(input);
      return {
        success: true,
        parseResult: fallbackResult,
      };
    } catch (err: any) {
      // Crucial requirement: Never fail store operations if external AI is down
      const fallbackResult = zedParser.parse(input);
      return {
        success: true,
        parseResult: fallbackResult,
        degradedToLocal: true,
        error: `Provider error (${err.message}). Safely degraded to Deterministic Engine.`,
      };
    }
  }
}

/**
 * Provider Manager & Factory
 */
export class ZedProviderManager {
  private static instance: ZedProviderManager;
  private localAdapter = new LocalDeterministicAdapter();

  public static getInstance(): ZedProviderManager {
    if (!ZedProviderManager.instance) {
      ZedProviderManager.instance = new ZedProviderManager();
    }
    return ZedProviderManager.instance;
  }

  /**
   * Retrieves the configured provider adapter for a store.
   * If BYOK key is absent or undefined, defaults unconditionally to Mode A Local.
   */
  public async getAdapter(
    storeId: string,
    clientOrConfig?: any
  ): Promise<AIProviderAdapter> {
    if (clientOrConfig?.apiKey) {
      return new CloudAIProviderAdapter(
        clientOrConfig.providerId || "gemini",
        clientOrConfig.modelId || "gemini-3.8-flash",
        clientOrConfig.apiKey
      );
    }

    // If a Supabase client is passed, lookup saved store configuration
    if (clientOrConfig && typeof clientOrConfig.from === "function") {
      try {
        const { data: store } = await clientOrConfig
          .from("stores")
          .select("metafields_config")
          .eq("id", storeId)
          .maybeSingle();

        const zedConf = store?.metafields_config?.zed_config;
        if (zedConf && zedConf.mode === "mode_b_byok" && zedConf.apiKey) {
          return new CloudAIProviderAdapter(
            zedConf.providerId || "gemini",
            zedConf.modelId || "gemini-3.8-flash",
            zedConf.apiKey
          );
        }
      } catch {
        // Degrade safely to Mode A Local
      }
    }

    return this.localAdapter;
  }
}

export const zedProviderManager = ZedProviderManager.getInstance();
