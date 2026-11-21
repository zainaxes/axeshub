import crypto from "crypto";
import type { CanonicalMessage, ModelCapabilityProfile, NormalizedTokenUsage } from "../types";
import { estimateUsageCostUsd } from "../usage/ledger";
import { assertModelSupportsOperation, resolveModelCapabilities } from "./capabilities";
import {
  buildEstimatedUsage,
  consumeSseStream,
  mapHttpErrorToNormalized,
  mergeAbortSignals,
  requestHasImageInputs,
} from "./http-helpers";
import {
  NormalizedProviderError,
  sanitizeGeminiSchema,
  type ModelProviderAdapter,
  type ProviderGenerateRequest,
  type ProviderGenerateResponse,
} from "./types";

function mapGeminiMessages(messages: CanonicalMessage[]) {
  const contents: Array<{ role: "user" | "model"; parts: any[] }> = [];

  for (const msg of messages) {
    if (msg.role === "user") {
      const parts: any[] = [];
      for (const p of msg.parts) {
        if (p.type === "text" && p.text) {
          parts.push({ text: p.text });
        } else if (p.type === "image" && p.base64Data) {
          parts.push({
            inlineData: {
              mimeType: p.mimeType || "image/png",
              data: p.base64Data,
            },
          });
        }
      }
      if (parts.length > 0) contents.push({ role: "user", parts });
    } else if (msg.role === "assistant") {
      const parts: any[] = [];
      for (const p of msg.parts) {
        if (p.type === "text" && p.text) {
          parts.push({ text: p.text });
        } else if (p.type === "tool_call" && p.toolName) {
          const fcPart: any = {
            functionCall: {
              name: p.toolName,
              args: p.toolArgs || {},
            },
          };
          if (p.thoughtSignature) {
            fcPart.thoughtSignature = p.thoughtSignature;
          }
          parts.push(fcPart);
        }
      }
      if (parts.length > 0) contents.push({ role: "model", parts });
    } else if (msg.role === "tool") {
      const parts = msg.parts
        .filter((p) => p.type === "tool_result" && p.toolName)
        .map((p) => ({
          functionResponse: {
            name: p.toolName,
            response: p.toolResult || { success: false, message: "No result" },
          },
        }));
      if (parts.length > 0) contents.push({ role: "user", parts });
    }
  }

  return contents;
}

export class GeminiProviderAdapter implements ModelProviderAdapter {
  readonly providerId = "gemini" as const;

  getDefaultCapabilities(modelId: string): ModelCapabilityProfile {
    return resolveModelCapabilities("gemini", modelId);
  }

  async validateCredentials(params: {
    apiKey: string;
    signal?: AbortSignal;
  }): Promise<{ valid: boolean; latencyMs: number; models?: ModelCapabilityProfile[]; error?: string }> {
    const start = Date.now();
    const { signal, cleanup } = mergeAbortSignals(params.signal, 15_000);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=${encodeURIComponent(
          params.apiKey.trim()
        )}`,
        { signal, cache: "no-store" }
      );
      const latencyMs = Date.now() - start;
      if (!res.ok) {
        const raw = await res.text();
        const err = mapHttpErrorToNormalized({
          providerId: "gemini",
          modelId: "models",
          status: res.status,
          rawBody: raw,
          retryAfterHeader: res.headers.get("retry-after"),
        });
        return { valid: false, latencyMs, error: err.message };
      }
      const data = (await res.json()) as {
        models?: Array<{
          name?: string;
          displayName?: string;
          inputTokenLimit?: number;
          outputTokenLimit?: number;
          supportedGenerationMethods?: string[];
        }>;
      };
      const models = (data.models || [])
        .filter((m) => {
          const methods = m.supportedGenerationMethods || [];
          return methods.includes("generateContent") || methods.includes("bidiGenerateContent");
        })
        .map((m) => {
          const id = String(m.name || "").replace(/^models\//i, "");
          const cap = resolveModelCapabilities("gemini", id, m.displayName);
          if (m.inputTokenLimit) cap.contextWindow = m.inputTokenLimit;
          if (m.outputTokenLimit) cap.maxOutputTokens = m.outputTokenLimit;
          if ((m.supportedGenerationMethods || []).includes("bidiGenerateContent")) {
            cap.supportsLiveVoice = true;
          }
          return cap;
        });

      return { valid: true, latencyMs, models };
    } catch (err) {
      return {
        valid: false,
        latencyMs: Date.now() - start,
        error: err instanceof Error ? err.message : "Network error",
      };
    } finally {
      cleanup();
    }
  }

  async generate(request: ProviderGenerateRequest): Promise<ProviderGenerateResponse> {
    const start = Date.now();
    const cleanModelId = request.modelId.trim().replace(/^models\//i, "");
    const capabilities = this.getDefaultCapabilities(cleanModelId);

    const capCheck = assertModelSupportsOperation(capabilities, {
      requiresToolCalling: request.tools.length > 0,
      requiresImageInput: requestHasImageInputs(request.messages),
      requiresStructuredOutput: request.responseFormat === "json",
    });
    if (!capCheck.ok) {
      throw new NormalizedProviderError({
        message: capCheck.reason,
        kind: "invalid_request",
        providerId: "gemini",
        modelId: cleanModelId,
        retryable: false,
      });
    }

    const fullSystem = [request.staticSystemPrompt, request.stableDomainContext]
      .filter(Boolean)
      .join("\n\n");

    const generationConfig: Record<string, unknown> = {
      temperature:
        request.temperature ?? (request.reasoningLevel === "high" ? 0.4 : 0.7),
      maxOutputTokens: Math.min(
        capabilities.maxOutputTokens,
        request.maxOutputTokens ?? 8192
      ),
    };

    if (request.responseFormat === "json") {
      generationConfig.responseMimeType = "application/json";
    }

    if (capabilities.supportsReasoningConfig) {
      generationConfig.thinkingConfig = {
        thinkingBudget:
          request.tools.length > 0
            ? 0
            : request.reasoningLevel === "high"
              ? 4096
              : request.reasoningLevel === "medium"
                ? 512
                : 0,
      };
    }

    const body: Record<string, unknown> = {
      systemInstruction: { parts: [{ text: fullSystem }] },
      contents: mapGeminiMessages(request.messages),
      generationConfig,
    };

    if (request.tools.length > 0) {
      body.tools = [
        {
          functionDeclarations: request.tools.map((t) => ({
            name: t.name,
            description: t.description,
            parameters: sanitizeGeminiSchema(t.jsonSchema),
          })),
        },
      ];
      body.toolConfig = { functionCallingConfig: { mode: "AUTO" } };
    }

    const useStream = Boolean(request.onDelta && capabilities.supportsStreaming);
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      cleanModelId
    )}:${useStream ? "streamGenerateContent?alt=sse&" : "generateContent?"}key=${encodeURIComponent(
      request.apiKey.trim()
    )}`;

    const { signal, cleanup } = mergeAbortSignals(
      request.signal,
      request.timeoutMs ?? 60_000
    );

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal,
      });

      if (!res.ok) {
        const raw = await res.text();
        throw mapHttpErrorToNormalized({
          providerId: "gemini",
          modelId: cleanModelId,
          status: res.status,
          rawBody: raw,
          retryAfterHeader: res.headers.get("retry-after"),
        });
      }

      let fullText = "";
      let fullThinking = "";
      const toolCalls: ProviderGenerateResponse["toolCalls"] = [];
      let rawUsage: any = null;
      let finishReasonRaw = "STOP";
      let lastChunk: unknown;

      const processPayload = (payload: any) => {
        lastChunk = payload;
        const candidate = payload?.candidates?.[0];
        if (candidate?.finishReason) finishReasonRaw = candidate.finishReason;
        if (payload?.usageMetadata) rawUsage = payload.usageMetadata;

        for (const part of candidate?.content?.parts || []) {
          if (part.thought && typeof part.text === "string") {
            fullThinking += part.text;
            request.onDelta?.({ thinking: part.text });
          } else if (typeof part.text === "string") {
            fullText += part.text;
            request.onDelta?.({ text: part.text });
          } else if (part.functionCall?.name) {
            const sig =
              part.thoughtSignature ||
              part.functionCall.thoughtSignature ||
              part.thought_signature ||
              part.functionCall.thought_signature;
            toolCalls.push({
              id: `gem_${crypto.randomUUID().slice(0, 12)}`,
              fnName: part.functionCall.name,
              args: part.functionCall.args || {},
              thoughtSignature: typeof sig === "string" ? sig : undefined,
            });
          }
        }
      };

      if (useStream && res.body) {
        await consumeSseStream(res.body, (evt) => {
          if (!evt.data || evt.data === "[DONE]") return;
          try {
            processPayload(JSON.parse(evt.data));
          } catch {
            // ignore partial frame
          }
        });
      } else {
        const data = await res.json();
        processPayload(data);
      }

      const latencyMs = Date.now() - start;
      const usage: NormalizedTokenUsage = rawUsage
        ? {
            providerId: "gemini",
            modelId: cleanModelId,
            inputTokens: Number(rawUsage.promptTokenCount ?? 0),
            cachedInputTokens: Number(rawUsage.cachedContentTokenCount ?? 0),
            cacheWriteTokens: 0,
            outputTokens: Number(rawUsage.candidatesTokenCount ?? 0),
            reasoningTokens: Number(rawUsage.thoughtsTokenCount ?? 0),
            totalTokens: Number(
              rawUsage.totalTokenCount ??
                Number(rawUsage.promptTokenCount ?? 0) + Number(rawUsage.candidatesTokenCount ?? 0)
            ),
            estimatedCostUsd: estimateUsageCostUsd({
              capabilities,
              inputTokens: Number(rawUsage.promptTokenCount ?? 0),
              cachedInputTokens: Number(rawUsage.cachedContentTokenCount ?? 0),
              outputTokens:
                Number(rawUsage.candidatesTokenCount ?? 0) + Number(rawUsage.thoughtsTokenCount ?? 0),
            }),
            latencyMs,
            usageSource: "provider_reported",
          }
        : buildEstimatedUsage({
            providerId: "gemini",
            modelId: cleanModelId,
            capabilities,
            systemPrompt: fullSystem,
            messages: request.messages,
            outputText: fullText + fullThinking,
            latencyMs,
          });

      return {
        text: fullText,
        thinking: fullThinking || undefined,
        toolCalls,
        usage,
        finishReason:
          toolCalls.length > 0
            ? "tool_calls"
            : finishReasonRaw === "MAX_TOKENS"
              ? "length"
              : finishReasonRaw === "SAFETY"
                ? "content_filter"
                : "stop",
        rawResponse: lastChunk,
      };
    } catch (err) {
      if (err instanceof NormalizedProviderError) throw err;
      const msg = err instanceof Error ? err.message : String(err);
      throw new NormalizedProviderError({
        message: msg,
        kind: msg.toLowerCase().includes("timed out") ? "transient_network" : "provider_error",
        providerId: "gemini",
        modelId: cleanModelId,
      });
    } finally {
      cleanup();
    }
  }
}
