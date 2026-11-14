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
  type ModelProviderAdapter,
  type ProviderGenerateRequest,
  type ProviderGenerateResponse,
} from "./types";

function mapOpenAIMessages(
  systemPrompt: string,
  stableDomainContext: string | undefined,
  messages: CanonicalMessage[],
  isReasoningModel: boolean
) {
  const out: any[] = [];
  const fullSystem = [systemPrompt, stableDomainContext].filter(Boolean).join("\n\n");
  out.push({
    role: isReasoningModel ? "developer" : "system",
    content: fullSystem,
  });

  for (const msg of messages) {
    if (msg.role === "user") {
      const hasImg = msg.parts.some((p) => p.type === "image");
      if (!hasImg) {
        out.push({
          role: "user",
          content: msg.parts.map((p) => p.text || "").join("\n"),
        });
      } else {
        out.push({
          role: "user",
          content: msg.parts
            .filter((p) => (p.type === "text" && p.text) || (p.type === "image" && (p.base64Data || p.imageUrl)))
            .map((p) =>
              p.type === "image"
                ? {
                    type: "image_url",
                    image_url: {
                      url: p.imageUrl || `data:${p.mimeType || "image/png"};base64,${p.base64Data}`,
                    },
                  }
                : { type: "text", text: p.text }
            ),
        });
      }
    } else if (msg.role === "assistant") {
      const text = msg.parts
        .filter((p) => p.type === "text" && p.text)
        .map((p) => p.text)
        .join("\n");
      const toolCalls = msg.parts
        .filter((p) => p.type === "tool_call" && p.toolName)
        .map((p) => ({
          id: p.toolCallId || `call_${crypto.randomUUID().slice(0, 8)}`,
          type: "function",
          function: {
            name: p.toolName,
            arguments: JSON.stringify(p.toolArgs || {}),
          },
        }));

      out.push({
        role: "assistant",
        content: text || null,
        ...(toolCalls.length > 0 ? { tool_calls: toolCalls } : {}),
      });
    } else if (msg.role === "tool") {
      for (const p of msg.parts) {
        if (p.type === "tool_result") {
          out.push({
            role: "tool",
            tool_call_id: p.toolCallId || "unknown_call",
            content: JSON.stringify(p.toolResult || {}),
          });
        }
      }
    }
  }

  return out;
}

export class OpenAIProviderAdapter implements ModelProviderAdapter {
  readonly providerId = "openai" as const;

  getDefaultCapabilities(modelId: string): ModelCapabilityProfile {
    return resolveModelCapabilities("openai", modelId);
  }

  async validateCredentials(params: {
    apiKey: string;
    customBaseUrl?: string;
    signal?: AbortSignal;
  }): Promise<{ valid: boolean; latencyMs: number; models?: ModelCapabilityProfile[]; error?: string }> {
    const start = Date.now();
    const base = (params.customBaseUrl || "https://api.openai.com/v1").replace(/\/+$/, "");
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
          providerId: "openai",
          modelId: "models",
          status: res.status,
          rawBody: await res.text(),
          retryAfterHeader: res.headers.get("retry-after"),
        });
        return { valid: false, latencyMs, error: err.message };
      }
      const data = (await res.json()) as { data?: Array<{ id: string }> };
      const models = (data.data || [])
        .map((m) => resolveModelCapabilities("openai", m.id))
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
        providerId: "openai",
        modelId,
        retryable: false,
      });
    }

    const isReasoningModel = /^(?:o[134]|gpt-5)/i.test(modelId);
    const messages = mapOpenAIMessages(
      request.staticSystemPrompt,
      request.stableDomainContext,
      request.messages,
      isReasoningModel
    );

    const useStream = Boolean(request.onDelta && capabilities.supportsStreaming);
    const maxTokens = Math.min(
      capabilities.maxOutputTokens,
      request.maxOutputTokens ?? 8192
    );

    const body: Record<string, unknown> = {
      model: modelId,
      messages,
      stream: useStream,
    };

    if (isReasoningModel) {
      body.max_completion_tokens = maxTokens;
      if (capabilities.supportsReasoningConfig) {
        body.reasoning_effort = request.reasoningLevel;
      }
    } else {
      body.max_tokens = maxTokens;
      body.temperature =
        request.temperature ?? (request.reasoningLevel === "high" ? 0.3 : 0.7);
    }

    if (useStream) {
      body.stream_options = { include_usage: true };
    }

    if (capabilities.supportsPromptCaching) {
      const prefixHash = crypto
        .createHash("sha256")
        .update(`${modelId}:${request.staticSystemPrompt}`)
        .digest("hex")
        .slice(0, 16);
      body.prompt_cache_key = `axes_${prefixHash}`;
    }

    if (request.responseFormat === "json") {
      body.response_format = { type: "json_object" };
    }

    if (request.tools.length > 0) {
      body.tools = request.tools.map((t) => ({
        type: "function",
        function: {
          name: t.name,
          description: t.description,
          parameters: t.jsonSchema,
        },
      }));
      body.tool_choice = "auto";
    }

    const base = (request.customBaseUrl || "https://api.openai.com/v1").replace(/\/+$/, "");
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
        },
        body: JSON.stringify(body),
        signal,
      });

      if (!res.ok) {
        throw mapHttpErrorToNormalized({
          providerId: "openai",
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
            // ignore incomplete delta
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
          return {
            id: tc.id,
            fnName: tc.name,
            args: parsedArgs,
          };
        });

      const latencyMs = Date.now() - start;
      const usage: NormalizedTokenUsage = rawUsage
        ? {
            providerId: "openai",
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
            providerId: "openai",
            modelId,
            capabilities,
            systemPrompt: [request.staticSystemPrompt, request.stableDomainContext]
              .filter(Boolean)
              .join("\n\n"),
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
              : finishReasonRaw === "content_filter"
                ? "content_filter"
                : "stop",
        rawResponse,
      };
    } catch (err) {
      if (err instanceof NormalizedProviderError) throw err;
      const msg = err instanceof Error ? err.message : String(err);
      throw new NormalizedProviderError({
        message: msg,
        kind: msg.toLowerCase().includes("timed out") ? "transient_network" : "provider_error",
        providerId: "openai",
        modelId,
      });
    } finally {
      cleanup();
    }
  }
}
