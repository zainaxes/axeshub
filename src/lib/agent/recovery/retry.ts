import { NormalizedProviderError, type ProviderGenerateRequest, type ProviderGenerateResponse } from "../providers/types";

export interface RetryPolicyConfig {
  maxAttempts: number;
  baseDelayMs: number;
  maxDelayMs: number;
  onRetry?: (info: {
    attempt: number;
    error: NormalizedProviderError;
    delayMs: number;
  }) => Promise<void> | void;
  onContextOverflow?: (attempt: number) => Promise<boolean>;
}

function defaultSleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason || new Error("Aborted"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason || new Error("Aborted"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export function normalizeUnknownError(
  err: unknown,
  providerId: ProviderGenerateRequest["modelId"] extends never ? never : any,
  modelId: string
): NormalizedProviderError {
  if (err instanceof NormalizedProviderError) return err;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();

  if (lower.includes("401") || lower.includes("403") || lower.includes("unauthorized") || lower.includes("invalid api key")) {
    return new NormalizedProviderError({
      message: msg,
      kind: "auth_invalid",
      providerId,
      modelId,
      retryable: false,
    });
  }
  if (lower.includes("429") || lower.includes("rate limit") || lower.includes("quota")) {
    return new NormalizedProviderError({
      message: msg,
      kind: "rate_limit",
      providerId,
      modelId,
      statusCode: 429,
      retryable: true,
    });
  }
  if (
    lower.includes("context length") ||
    lower.includes("maximum context") ||
    lower.includes("too many tokens") ||
    lower.includes("token limit")
  ) {
    return new NormalizedProviderError({
      message: msg,
      kind: "context_overflow",
      providerId,
      modelId,
      statusCode: 400,
      retryable: true,
    });
  }
  if (
    lower.includes("timeout") ||
    lower.includes("502") ||
    lower.includes("503") ||
    lower.includes("504") ||
    lower.includes("econnreset") ||
    lower.includes("fetch failed")
  ) {
    return new NormalizedProviderError({
      message: msg,
      kind: "transient_network",
      providerId,
      modelId,
      retryable: true,
    });
  }

  return new NormalizedProviderError({
    message: msg,
    kind: "provider_error",
    providerId,
    modelId,
    retryable: false,
  });
}

/**
 * Recovery & Retry Manager:
 * - Strictly retries ONLY against the user's selected provider & model (ZERO silent failover!)
 * - Supports bounded exponential backoff + jitter on rate_limit / transient_network
 * - Triggers context condensation automatically on context_overflow
 * - Honors AbortSignal immediately on user cancellation
 */
export class AgentRecoveryManager {
  constructor(private sleepFn = defaultSleep) {}

  async executeWithRecovery(
    fn: () => Promise<ProviderGenerateResponse>,
    context: {
      providerId: any;
      modelId: string;
      signal?: AbortSignal;
    },
    policy: RetryPolicyConfig
  ): Promise<ProviderGenerateResponse> {
    const maxAttempts = Math.max(1, policy.maxAttempts);

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      if (context.signal?.aborted) {
        throw context.signal.reason || new Error("Run cancelled.");
      }

      try {
        return await fn();
      } catch (rawErr) {
        if (context.signal?.aborted) {
          throw context.signal.reason || new Error("Run cancelled.");
        }

        const err = normalizeUnknownError(rawErr, context.providerId, context.modelId);

        if (err.kind === "context_overflow" && policy.onContextOverflow && attempt < maxAttempts) {
          const recovered = await policy.onContextOverflow(attempt);
          if (recovered) {
            continue;
          }
        }

        if (!err.retryable || attempt >= maxAttempts) {
          throw err;
        }

        const exp = policy.baseDelayMs * Math.pow(2, attempt - 1);
        const jitter = Math.floor(Math.random() * Math.min(250, exp * 0.25));
        const delayMs = Math.min(
          policy.maxDelayMs,
          err.retryAfterMs ? Math.max(err.retryAfterMs, exp) : exp + jitter
        );

        await policy.onRetry?.({ attempt, error: err, delayMs });
        await this.sleepFn(delayMs, context.signal);
      }
    }

    throw new NormalizedProviderError({
      message: "Exhausted retry budget.",
      kind: "provider_error",
      providerId: context.providerId,
      modelId: context.modelId,
      retryable: false,
    });
  }
}
