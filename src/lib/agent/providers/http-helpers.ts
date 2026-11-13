import { estimateTextTokens } from "../context/condenser";
import { redactSecrets } from "../audit/trace";
import { estimateUsageCostUsd } from "../usage/ledger";
import type { AgentProviderId, CanonicalMessage, ModelCapabilityProfile, NormalizedTokenUsage } from "../types";
import { NormalizedProviderError, type ProviderErrorKind } from "./types";

export function mergeAbortSignals(
  parent?: AbortSignal,
  timeoutMs = 60_000
): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new Error(`Provider request timed out after ${timeoutMs}ms`));
  }, timeoutMs);

  const onParentAbort = () => {
    controller.abort(parent?.reason || new Error("Request aborted"));
  };
  parent?.addEventListener("abort", onParentAbort, { once: true });

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      parent?.removeEventListener("abort", onParentAbort);
    },
  };
}

export function mapHttpErrorToNormalized(params: {
  providerId: AgentProviderId;
  modelId: string;
  status: number;
  rawBody: string;
  retryAfterHeader?: string | null;
}): NormalizedProviderError {
  const safeBody = redactSecrets(params.rawBody).slice(0, 400);
  const lower = safeBody.toLowerCase();

  let message = `${params.providerId} API (${params.status}): ${safeBody}`;
  try {
    const parsed = JSON.parse(params.rawBody) as {
      error?: { message?: string } | string;
      message?: string;
    };
    const extracted =
      typeof parsed?.error === "string"
        ? parsed.error
        : parsed?.error?.message || parsed?.message;
    if (extracted) {
      message = `${params.providerId} API (${params.status}): ${redactSecrets(extracted)}`;
    }
  } catch {
    // non-JSON response
  }

  let kind: ProviderErrorKind = "provider_error";
  if (params.status === 401 || params.status === 403) {
    kind = "auth_invalid";
  } else if (params.status === 429) {
    kind = "rate_limit";
  } else if (params.status === 404) {
    kind = "model_unavailable";
  } else if (
    params.status === 400 &&
    (lower.includes("context length") ||
      lower.includes("maximum context") ||
      lower.includes("too many tokens") ||
      lower.includes("token count exceeds") ||
      lower.includes("prompt is too long"))
  ) {
    kind = "context_overflow";
  } else if (params.status === 400 || params.status === 422) {
    kind = "invalid_request";
  } else if (params.status === 408 || params.status >= 500) {
    kind = "transient_network";
  }

  let retryAfterMs: number | undefined;
  if (params.retryAfterHeader) {
    const sec = Number(params.retryAfterHeader);
    if (Number.isFinite(sec) && sec > 0) {
      retryAfterMs = Math.min(30_000, Math.round(sec * 1000));
    }
  }

  return new NormalizedProviderError({
    message,
    kind,
    providerId: params.providerId,
    modelId: params.modelId,
    statusCode: params.status,
    retryAfterMs,
  });
}

export async function consumeSseStream(
  body: ReadableStream<Uint8Array>,
  onEvent: (event: { event?: string; data: string }) => void
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let currentEvent: string | undefined;
  let dataLines: string[] = [];

  const flush = () => {
    if (dataLines.length === 0) {
      currentEvent = undefined;
      return;
    }
    onEvent({ event: currentEvent, data: dataLines.join("\n") });
    currentEvent = undefined;
    dataLines = [];
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let nlIdx: number;
    while ((nlIdx = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, nlIdx).replace(/\r$/, "");
      buffer = buffer.slice(nlIdx + 1);

      if (line === "") {
        flush();
      } else if (line.startsWith("event:")) {
        currentEvent = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
  }

  if (buffer.trim()) {
    const line = buffer.replace(/\r$/, "");
    if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trimStart());
    }
  }
  flush();
}

export function buildEstimatedUsage(params: {
  providerId: AgentProviderId;
  modelId: string;
  capabilities?: ModelCapabilityProfile;
  systemPrompt: string;
  messages: CanonicalMessage[];
  outputText: string;
  latencyMs: number;
}): NormalizedTokenUsage {
  const serializedInput =
    params.systemPrompt + "\n" + JSON.stringify(params.messages.map((m) => m.parts));
  const inputTokens = estimateTextTokens(serializedInput);
  const outputTokens = estimateTextTokens(params.outputText);

  return {
    providerId: params.providerId,
    modelId: params.modelId,
    inputTokens,
    cachedInputTokens: 0,
    cacheWriteTokens: 0,
    outputTokens,
    reasoningTokens: 0,
    totalTokens: inputTokens + outputTokens,
    estimatedCostUsd: estimateUsageCostUsd({
      capabilities: params.capabilities,
      inputTokens,
      cachedInputTokens: 0,
      outputTokens,
    }),
    latencyMs: params.latencyMs,
    usageSource: "estimated",
  };
}

export function requestHasImageInputs(messages: CanonicalMessage[]): boolean {
  return messages.some((m) => m.parts.some((p) => p.type === "image"));
}
