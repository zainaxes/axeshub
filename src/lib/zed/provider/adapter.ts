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
  directAnswer?: string;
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
      const systemPrompt = `You are Zed Studio, an autonomous AI store assistant for "${ctx.storeName}" (${ctx.storeSlug}).
You have live access to verified store tools:
- Checking stock & inventory
- Looking up customer orders & fulfillments
- Viewing sales, orders, and revenue metrics
- Creating promo codes / discounts
- Checking store and legal policies
Instructions:
1. If the merchant wants to check stock, look up orders, review revenue, create discounts, or query policies, call the appropriate function tool.
2. If the merchant asks general store questions, business suggestions, marketing copy, summaries, explanations, or chats casually, answer directly in clear, concise, well-formatted markdown.`;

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

      // Determine provider from ID or key pattern
      const isGemini = this.providerId === "gemini" || this.apiKey.startsWith("AIza");
      const isOpenAI = this.providerId === "openai" || (!isGemini && this.apiKey.startsWith("sk-") && !this.apiKey.startsWith("sk-ant"));

      if (isGemini) {
        const requestedModel =
          this.defaultModel === "gemini-2.5-flash" ? "gemini-3.8-flash" : this.defaultModel;
        const candidateModels = Array.from(
          new Set([requestedModel, "gemini-3.8-flash", "gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash"])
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
                systemInstruction: { parts: [{ text: systemPrompt }] },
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

        const candidateParts = data.candidates?.[0]?.content?.parts || [];
        const functionCallPart = candidateParts.find((p: any) => p.functionCall);

        if (functionCallPart?.functionCall?.name) {
          const originalCmdId = functionCallPart.functionCall.name.replace(/_/g, ".");
          const cmd = zedRegistry.getCommand(originalCmdId);
          if (cmd) {
            return {
              success: true,
              parseResult: {
                status: "matched",
                command: cmd,
                parameters: functionCallPart.functionCall.args || {},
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

        // Check if text was returned
        const textParts = candidateParts.map((p: any) => p.text).filter(Boolean);
        if (textParts.length > 0) {
          return {
            success: true,
            directAnswer: textParts.join("\n").trim(),
            usage: {
              promptTokens: data.usageMetadata?.promptTokenCount || 0,
              completionTokens: data.usageMetadata?.candidatesTokenCount || 0,
              totalTokens: data.usageMetadata?.totalTokenCount || 0,
            },
          };
        }
      } else if (isOpenAI) {
        const model = this.defaultModel.startsWith("gpt") ? this.defaultModel : "gpt-4o-mini";
        const response = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${this.apiKey}`,
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: input },
            ],
            tools: toolDefinitions.map((t) => ({
              type: "function",
              function: t,
            })),
          }),
        });

        if (!response.ok) {
          const errText = await response.text();
          throw new Error(`OpenAI API error: ${errText}`);
        }

        const data = await response.json();
        const message = data.choices?.[0]?.message;

        if (message?.tool_calls?.length > 0) {
          const call = message.tool_calls[0].function;
          const originalCmdId = call.name.replace(/_/g, ".");
          const cmd = zedRegistry.getCommand(originalCmdId);
          if (cmd) {
            let parsedArgs = {};
            try {
              parsedArgs = JSON.parse(call.arguments || "{}");
            } catch {}
            return {
              success: true,
              parseResult: {
                status: "matched",
                command: cmd,
                parameters: parsedArgs,
                confidence: 0.98,
              },
              usage: {
                promptTokens: data.usage?.prompt_tokens || 0,
                completionTokens: data.usage?.completion_tokens || 0,
                totalTokens: data.usage?.total_tokens || 0,
              },
            };
          }
        }

        if (message?.content) {
          return {
            success: true,
            directAnswer: message.content.trim(),
            usage: {
              promptTokens: data.usage?.prompt_tokens || 0,
              completionTokens: data.usage?.completion_tokens || 0,
              totalTokens: data.usage?.total_tokens || 0,
            },
          };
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
      const detectedProvider = clientOrConfig.providerId || (
        clientOrConfig.apiKey.startsWith("sk-ant") ? "anthropic" :
        clientOrConfig.apiKey.startsWith("sk-") ? "openai" : "gemini"
      );
      return new CloudAIProviderAdapter(
        detectedProvider,
        clientOrConfig.modelId || (detectedProvider === "openai" ? "gpt-4o-mini" : "gemini-3.8-flash"),
        clientOrConfig.apiKey
      );
    }

    // If a Supabase client is passed, lookup saved store configuration
    if (clientOrConfig && typeof clientOrConfig.from === "function") {
      try {
        const { data: store } = await clientOrConfig
          .from("stores")
          .select("theme_config, metafields_config")
          .eq("id", storeId)
          .maybeSingle();

        const rawTheme = store?.theme_config;
        const rawMeta = store?.metafields_config;
        const zedConf = (typeof rawTheme === "object" && rawTheme !== null && !Array.isArray(rawTheme) && rawTheme.zed_config)
          ? rawTheme.zed_config
          : (typeof rawMeta === "object" && rawMeta !== null && !Array.isArray(rawMeta) && rawMeta.zed_config)
          ? rawMeta.zed_config
          : null;

        if (zedConf && (zedConf.mode === "mode_b_byok" || zedConf.apiKey) && zedConf.apiKey) {
          const detectedProvider = zedConf.providerId || (
            zedConf.apiKey.startsWith("sk-ant") ? "anthropic" :
            zedConf.apiKey.startsWith("sk-") ? "openai" : "gemini"
          );
          return new CloudAIProviderAdapter(
            detectedProvider,
            zedConf.modelId || (detectedProvider === "openai" ? "gpt-4o-mini" : "gemini-3.8-flash"),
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
