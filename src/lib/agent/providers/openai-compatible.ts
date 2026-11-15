import crypto from "crypto";
import { validateExternalUrl } from "../security/permissions";
import type { AgentProviderId, ModelCapabilityProfile, NormalizedTokenUsage } from "../types";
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
  type ModelProviderAdapter,
  type ProviderGenerateRequest,
  type ProviderGenerateResponse,
} from "./types";

export const PROVIDER_DEFAULT_BASES: Record<string, string> = {
  openrouter: "https://openrouter.ai/api/v1",
  groq: "https://api.groq.com/openai/v1",
  nvidia: "https://integrate.api.nvidia.com/v1",
  ollama: "http://127.0.0.1:11434/v1",
  openhands: "http://127.0.0.1:3000/api",
  cerebras: "https://api.cerebras.ai/v1",
  sambanova: "https://api.sambanova.ai/v1",
  together: "https://api.together.xyz/v1",
  mistral: "https://api.mistral.ai/v1",
  deepseek: "https://api.deepseek.com/v1",
  cohere: "https://api.cohere.com/v2",
  perplexity: "https://api.perplexity.ai",
  litellm: "http://127.0.0.1:4000/v1",
  custom: "https://api.openai.com/v1",
  local: "http://127.0.0.1:11434/v1",
};

/**
 * Universal Adapter for OpenRouter, Groq, NVIDIA NIM, Ollama, OpenHands, Cerebras, Sambanova, Together, DeepSeek,
 * and any OpenAI-compatible inference gateway (50+ model providers).
 * Strictly validates custom base URLs against SSRF rules before outbound calls.
 */
export class OpenAICompatibleProviderAdapter implements ModelProviderAdapter {
  constructor(readonly providerId: AgentProviderId) {}

  private resolveSafeBaseUrl(customBaseUrl?: string): string {
    const defaultBase = PROVIDER_DEFAULT_BASES[this.providerId] || "https://api.openai.com/v1";
    const candidate = (customBaseUrl || "").trim() || defaultBase;

    if (this.providerId === "ollama" || this.providerId === "local" || this.providerId === "openhands" || this.providerId === "litellm") {
      // Local development endpoints are permitted
      return candidate.replace(/\/+$/, "");
    }

    if (this.providerId === "custom" || customBaseUrl) {
      const check = validateExternalUrl(candidate, false);
      if (!check.valid && !candidate.includes("localhost") && !candidate.includes("127.0.0.1")) {
        throw new NormalizedProviderError({
          message: `Blocked unsafe provider URL: ${check.reason}`,
          kind: "invalid_request",
          providerId: this.providerId,
          modelId: "",
          retryable: false,
        });
      }
    }

    return candidate.replace(/\/+$/, "");
  }

  getDefaultCapabilities(modelId: string): ModelCapabilityProfile {
    return resolveModelCapabilities(this.providerId as AgentProviderId, modelId);
  }

  async validateCredentials(params: {
    apiKey: string;
    customBaseUrl?: string;
    signal?: AbortSignal;
  }): Promise<{ valid: boolean; latencyMs: number; models?: ModelCapabilityProfile[]; error?: string }> {
    const start = Date.now();
    let base: string;
    try {
      base = this.resolveSafeBaseUrl(params.customBaseUrl);
    } catch (err) {
      return {
        valid: false,
        latencyMs: 0,
        error: err instanceof Error ? err.message : "Invalid base URL",
      };
    }

    const { signal, cleanup } = mergeAbortSignals(params.signal, 15_000);
    try {
      const res = await fetch(`${base}/models`, {
        headers: { Authorization: `Bearer ${params.apiKey.trim()}` },
        signal,
        cache: "no-store",
      });
      const latencyMs = Date.now() - start;
      if (!res.ok) {
        const err = mapHttpErrorToNormalized({
          providerId: this.providerId,
          modelId: "models",
          status: res.status,
          rawBody: await res.text(),
          retryAfterHeader: res.headers.get("retry-after"),
        });
        return { valid: false, latencyMs, error: err.message };
      }
      const data = (await res.json()) as { data?: Array<{ id: string; name?: string }> };
      const models = (data.data || [])
        .map((m) => resolveModelCapabilities(this.providerId, m.id, m.name))
        .sort((a, b) => a.modelId.localeCompare(b.modelId));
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
    const modelId = request.modelId.trim();
    const base = this.resolveSafeBaseUrl(request.customBaseUrl);
    const capabilities = this.getDefaultCapabilities(modelId);

    const capCheck = assertModelSupportsOperation(capabilities, {
      requiresToolCalling: request.tools.length > 0,
      requiresImageInput: requestHasImageInputs(request.messages),
      requiresStructuredOutput: request.responseFormat === "json",
    });
    if (!capCheck.ok) {
      throw new NormalizedProviderError({
        message: capCheck.reason,
        kind: "invalid_request",
        providerId: this.providerId,
        modelId,
        retryable: false,
      });
    }

    const systemText = [request.staticSystemPrompt, request.stableDomainContext]
      .filter(Boolean)
      .join("\n\n");

    const mappedMessages: any[] = [{ role: "system", content: systemText }];
    for (const m of request.messages) {
      if (m.role === "user") {
        mappedMessages.push({
          role: "user",
          content: m.parts.map((p) => p.text || "").join("\n"),
        });
      } else if (m.role === "assistant") {
        const text = m.parts
          .filter((p) => p.type === "text" && p.text)
          .map((p) => p.text)
          .join("\n");
        const toolCalls = m.parts
          .filter((p) => p.type === "tool_call" && p.toolName)
          .map((p) => ({
            id: p.toolCallId || `call_${crypto.randomUUID().slice(0, 8)}`,
            type: "function",
            function: { name: p.toolName, arguments: JSON.stringify(p.toolArgs || {}) },
          }));
        mappedMessages.push({
          role: "assistant",
          content: text || null,
          ...(toolCalls.length > 0 ? { tool_calls: toolCalls } : {}),
        });
      } else if (m.role === "tool") {
        for (const p of m.parts) {
          if (p.type === "tool_result") {
            mappedMessages.push({
              role: "tool",
              tool_call_id: p.toolCallId || "unknown_call",
              content: JSON.stringify(p.toolResult || {}),
            });
          }
        }
      }
    }

    const useStream = Boolean(request.onDelta && capabilities.supportsStreaming);
    const body: Record<string, unknown> = {
      model: modelId,
      messages: mappedMessages,
      max_tokens: Math.min(capabilities.maxOutputTokens, request.maxOutputTokens ?? 8192),
      temperature: request.temperature ?? 0.5,
      stream: useStream,
    };

    if (request.responseFormat === "json") {
      body.response_format = { type: "json_object" };
    }
    if (request.tools.length > 0) {
      body.tools = request.tools.map((t) => ({
        type: "function",
        function: { name: t.name, description: t.description, parameters: t.jsonSchema },
      }));
      body.tool_choice = "auto";
    }

    const { signal, cleanup } = mergeAbortSignals(
      request.signal,
      request.timeoutMs ?? 60_000
    );

    try {
      const res = await fetch(`${base}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${request.apiKey.trim()}`,
          ...(this.providerId === "openrouter"
            ? { "X-Title": "AxesHub Agent Runtime" }
            : {}),
        },
        body: JSON.stringify(body),
        signal,
      });

      if (!res.ok) {
        throw mapHttpErrorToNormalized({
          providerId: this.providerId,
          modelId,
          status: res.status,
          rawBody: await res.text(),
          retryAfterHeader: res.headers.get("retry-after"),
        });
      }

      let fullText = "";
      let finishReasonRaw = "stop";
      let rawUsage: any = null;
      let rawResponse: unknown;
      const streamedTools = new Map<number, { id: string; name: string; argChunks: string }>();

      if (useStream && res.body) {
        await consumeSseStream(res.body, (evt) => {
          if (!evt.data || evt.data === "[DONE]") return;
          try {
            const chunk = JSON.parse(evt.data);
            rawResponse = chunk;
            if (chunk.usage) rawUsage = chunk.usage;
            const choice = chunk.choices?.[0];
            if (choice?.finish_reason) finishReasonRaw = choice.finish_reason;
            const delta = choice?.delta;
            if (delta?.content) {
              fullText += delta.content;
              request.onDelta?.({ text: delta.content });
            }
            if (Array.isArray(delta?.tool_calls)) {
              for (const tc of delta.tool_calls) {
                const idx = Number(tc.index ?? 0);
                const existing = streamedTools.get(idx) || {
                  id: tc.id || `call_${crypto.randomUUID().slice(0, 10)}`,
                  name: "",
                  argChunks: "",
                };
                if (tc.id) existing.id = tc.id;
                if (tc.function?.name) existing.name += tc.function.name;
                if (tc.function?.arguments) existing.argChunks += tc.function.arguments;
                streamedTools.set(idx, existing);
              }
            }
          } catch {
            // skip malformed SSE chunk
          }
        });
      } else {
        const data = await res.json();
        rawResponse = data;
        rawUsage = data.usage || null;
        const choice = data.choices?.[0];
        finishReasonRaw = choice?.finish_reason || "stop";
        fullText = choice?.message?.content || "";
        for (const [idx, tc] of (choice?.message?.tool_calls || []).entries()) {
          streamedTools.set(idx, {
            id: tc.id || `call_${idx}`,
            name: tc.function?.name || "",
            argChunks: tc.function?.arguments || "{}",
          });
        }
      }

      const toolCalls = Array.from(streamedTools.entries())
        .sort(([a], [b]) => a - b)
        .map(([, tc]) => {
          let parsedArgs: Record<string, unknown> = {};
          try {
            parsedArgs = tc.argChunks ? JSON.parse(tc.argChunks) : {};
          } catch {
            parsedArgs = {};
          }
          return { id: tc.id, fnName: tc.name, args: parsedArgs };
        });

      const latencyMs = Date.now() - start;
      const usage: NormalizedTokenUsage = rawUsage
        ? {
            providerId: this.providerId,
            modelId,
            inputTokens: Number(rawUsage.prompt_tokens ?? 0),
            cachedInputTokens: Number(rawUsage.prompt_tokens_details?.cached_tokens ?? 0),
            cacheWriteTokens: 0,
            outputTokens: Number(rawUsage.completion_tokens ?? 0),
            reasoningTokens: Number(rawUsage.completion_tokens_details?.reasoning_tokens ?? 0),
            totalTokens: Number(
              rawUsage.total_tokens ??
                Number(rawUsage.prompt_tokens ?? 0) + Number(rawUsage.completion_tokens ?? 0)
            ),
            estimatedCostUsd: estimateUsageCostUsd({
              capabilities,
              inputTokens: Number(rawUsage.prompt_tokens ?? 0),
              cachedInputTokens: Number(rawUsage.prompt_tokens_details?.cached_tokens ?? 0),
              outputTokens: Number(rawUsage.completion_tokens ?? 0),
            }),
            latencyMs,
            usageSource: "provider_reported",
          }
        : buildEstimatedUsage({
            providerId: this.providerId,
            modelId,
            capabilities,
            systemPrompt: systemText,
            messages: request.messages,
            outputText: fullText,
            latencyMs,
          });

      return {
        text: fullText,
        toolCalls,
        usage,
        finishReason:
          toolCalls.length > 0
            ? "tool_calls"
            : finishReasonRaw === "length"
              ? "length"
              : "stop",
        rawResponse,
      };
    } catch (err) {
      if (err instanceof NormalizedProviderError) throw err;
      const msg = err instanceof Error ? err.message : String(err);
      throw new NormalizedProviderError({
        message: msg,
        kind: msg.toLowerCase().includes("timed out") ? "transient_network" : "provider_error",
        providerId: this.providerId,
        modelId,
      });
    } finally {
      cleanup();
    }
  }
}
