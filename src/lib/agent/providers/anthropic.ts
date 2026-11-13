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

function mapAnthropicMessages(messages: CanonicalMessage[]) {
  const out: Array<{ role: "user" | "assistant"; content: any[] }> = [];

  for (const msg of messages) {
    if (msg.role === "user") {
      const content: any[] = [];
      for (const p of msg.parts) {
        if (p.type === "text" && p.text) {
          content.push({ type: "text", text: p.text });
        } else if (p.type === "image" && p.base64Data) {
          content.push({
            type: "image",
            source: {
              type: "base64",
              media_type: p.mimeType || "image/png",
              data: p.base64Data,
            },
          });
        }
      }
      if (content.length > 0) out.push({ role: "user", content });
    } else if (msg.role === "assistant") {
      const content: any[] = [];
      for (const p of msg.parts) {
        if (p.type === "text" && p.text) {
          content.push({ type: "text", text: p.text });
        } else if (p.type === "tool_call" && p.toolName) {
          content.push({
            type: "tool_use",
            id: p.toolCallId || `toolu_${crypto.randomUUID().slice(0, 10)}`,
            name: p.toolName,
            input: p.toolArgs || {},
          });
        }
      }
      if (content.length > 0) out.push({ role: "assistant", content });
    } else if (msg.role === "tool") {
      const content = msg.parts
        .filter((p) => p.type === "tool_result")
        .map((p) => ({
          type: "tool_result",
          tool_use_id: p.toolCallId || "unknown_tool",
          is_error: p.toolResult?.success === false,
          content: JSON.stringify(p.toolResult || {}),
        }));
      if (content.length > 0) out.push({ role: "user", content });
    }
  }

  return out;
}

export class AnthropicProviderAdapter implements ModelProviderAdapter {
  readonly providerId = "anthropic" as const;

  getDefaultCapabilities(modelId: string): ModelCapabilityProfile {
    return resolveModelCapabilities("anthropic", modelId);
  }

  async validateCredentials(params: {
    apiKey: string;
    signal?: AbortSignal;
  }): Promise<{ valid: boolean; latencyMs: number; models?: ModelCapabilityProfile[]; error?: string }> {
    const start = Date.now();
    const { signal, cleanup } = mergeAbortSignals(params.signal, 15_000);
    try {
      const res = await fetch("https://api.anthropic.com/v1/models?limit=100", {
        headers: {
          "x-api-key": params.apiKey.trim(),
          "anthropic-version": "2023-06-01",
        },
        signal,
        cache: "no-store",
      });
      const latencyMs = Date.now() - start;
      if (!res.ok) {
        const err = mapHttpErrorToNormalized({
          providerId: "anthropic",
          modelId: "models",
          status: res.status,
          rawBody: await res.text(),
          retryAfterHeader: res.headers.get("retry-after"),
        });
        return { valid: false, latencyMs, error: err.message };
      }
      const data = (await res.json()) as {
        data?: Array<{ id: string; display_name?: string }>;
      };
      const models = (data.data || []).map((m) =>
        resolveModelCapabilities("anthropic", m.id, m.display_name)
      );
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
    });
    if (!capCheck.ok) {
      throw new NormalizedProviderError({
        message: capCheck.reason,
        kind: "invalid_request",
        providerId: "anthropic",
        modelId,
        retryable: false,
      });
    }

    const useStream = Boolean(request.onDelta && capabilities.supportsStreaming);
    const maxTokens = Math.min(
      capabilities.maxOutputTokens,
      request.maxOutputTokens ?? 8192
    );

    const systemBlocks: any[] = [
      {
        type: "text",
        text: request.staticSystemPrompt,
        ...(capabilities.supportsPromptCaching
          ? { cache_control: { type: "ephemeral" } }
          : {}),
      },
    ];
    if (request.stableDomainContext?.trim()) {
      systemBlocks.push({
        type: "text",
        text: request.stableDomainContext.trim(),
        ...(capabilities.supportsPromptCaching
          ? { cache_control: { type: "ephemeral" } }
          : {}),
      });
    }

    const body: Record<string, unknown> = {
      model: modelId,
      max_tokens: maxTokens,
      system: systemBlocks,
      messages: mapAnthropicMessages(request.messages),
      stream: useStream,
    };

    const enableThinking =
      capabilities.supportsReasoningConfig &&
      request.reasoningLevel !== "low" &&
      maxTokens >= 2048;

    if (enableThinking) {
      body.thinking = {
        type: "enabled",
        budget_tokens: request.reasoningLevel === "high" ? Math.min(4096, maxTokens - 1024) : 1024,
      };
    } else {
      body.temperature = request.temperature ?? 0.5;
    }

    if (request.tools.length > 0) {
      body.tools = request.tools.map((t, idx) => ({
        name: t.name,
        description: t.description,
        input_schema: t.jsonSchema,
        ...(capabilities.supportsPromptCaching && idx === request.tools.length - 1
          ? { cache_control: { type: "ephemeral" } }
          : {}),
      }));
    }

    const { signal, cleanup } = mergeAbortSignals(
      request.signal,
      request.timeoutMs ?? 60_000
    );

    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": request.apiKey.trim(),
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify(body),
        signal,
      });

      if (!res.ok) {
        throw mapHttpErrorToNormalized({
          providerId: "anthropic",
          modelId,
          status: res.status,
          rawBody: await res.text(),
          retryAfterHeader: res.headers.get("retry-after"),
        });
      }

      let fullText = "";
      let fullThinking = "";
      let stopReason = "end_turn";
      let inputTokens = 0;
      let cachedInputTokens = 0;
      let cacheWriteTokens = 0;
      let outputTokens = 0;
      let hasUsage = false;
      let rawResponse: unknown;

      const activeToolBlocks = new Map<
        number,
        { id: string; name: string; inputJson: string }
      >();

      if (useStream && res.body) {
        await consumeSseStream(res.body, (evt) => {
          if (!evt.data || evt.data === "[DONE]") return;
          try {
            const payload = JSON.parse(evt.data);
            rawResponse = payload;
            if (payload.type === "message_start" && payload.message?.usage) {
              hasUsage = true;
              inputTokens += Number(payload.message.usage.input_tokens ?? 0);
              cachedInputTokens += Number(payload.message.usage.cache_read_input_tokens ?? 0);
              cacheWriteTokens += Number(payload.message.usage.cache_creation_input_tokens ?? 0);
            } else if (
              payload.type === "content_block_start" &&
              payload.content_block?.type === "tool_use"
            ) {
              activeToolBlocks.set(Number(payload.index ?? 0), {
                id: payload.content_block.id || `toolu_${crypto.randomUUID().slice(0, 8)}`,
                name: payload.content_block.name || "",
                inputJson: "",
              });
            } else if (payload.type === "content_block_delta") {
              const d = payload.delta;
              if (d?.type === "text_delta" && typeof d.text === "string") {
                fullText += d.text;
                request.onDelta?.({ text: d.text });
              } else if (d?.type === "thinking_delta" && typeof d.thinking === "string") {
                fullThinking += d.thinking;
                request.onDelta?.({ thinking: d.thinking });
              } else if (d?.type === "input_json_delta" && typeof d.partial_json === "string") {
                const block = activeToolBlocks.get(Number(payload.index ?? 0));
                if (block) block.inputJson += d.partial_json;
              }
            } else if (payload.type === "message_delta") {
              if (payload.delta?.stop_reason) stopReason = payload.delta.stop_reason;
              if (payload.usage?.output_tokens !== undefined) {
                hasUsage = true;
                outputTokens = Number(payload.usage.output_tokens);
              }
            }
          } catch {
            // ignore non-json SSE line
          }
        });
      } else {
        const data = await res.json();
        rawResponse = data;
        stopReason = data.stop_reason || "end_turn";
        if (data.usage) {
          hasUsage = true;
          inputTokens = Number(data.usage.input_tokens ?? 0);
          cachedInputTokens = Number(data.usage.cache_read_input_tokens ?? 0);
          cacheWriteTokens = Number(data.usage.cache_creation_input_tokens ?? 0);
          outputTokens = Number(data.usage.output_tokens ?? 0);
        }
        for (const [idx, block] of (data.content || []).entries()) {
          if (block.type === "text") {
            fullText += block.text || "";
          } else if (block.type === "thinking") {
            fullThinking += block.thinking || "";
          } else if (block.type === "tool_use") {
            activeToolBlocks.set(idx, {
              id: block.id || `toolu_${idx}`,
              name: block.name || "",
              inputJson: JSON.stringify(block.input || {}),
            });
          }
        }
      }

      const toolCalls = Array.from(activeToolBlocks.entries())
        .sort(([a], [b]) => a - b)
        .map(([, block]) => {
          let parsedArgs: Record<string, unknown> = {};
          try {
            parsedArgs = block.inputJson ? JSON.parse(block.inputJson) : {};
          } catch {
            parsedArgs = {};
          }
          return {
            id: block.id,
            fnName: block.name,
            args: parsedArgs,
          };
        });

      const latencyMs = Date.now() - start;
      const totalInput = inputTokens + cachedInputTokens + cacheWriteTokens;
      const usage: NormalizedTokenUsage = hasUsage
        ? {
            providerId: "anthropic",
            modelId,
            inputTokens: totalInput,
            cachedInputTokens,
            cacheWriteTokens,
            outputTokens,
            reasoningTokens: 0,
            totalTokens: totalInput + outputTokens,
            estimatedCostUsd: estimateUsageCostUsd({
              capabilities,
              inputTokens: totalInput,
              cachedInputTokens,
              outputTokens,
            }),
            latencyMs,
            usageSource: "provider_reported",
          }
        : buildEstimatedUsage({
            providerId: "anthropic",
            modelId,
            capabilities,
            systemPrompt: [request.staticSystemPrompt, request.stableDomainContext]
              .filter(Boolean)
              .join("\n\n"),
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
          toolCalls.length > 0 || stopReason === "tool_use"
            ? "tool_calls"
            : stopReason === "max_tokens"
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
        providerId: "anthropic",
        modelId,
      });
    } finally {
      cleanup();
    }
  }
}
