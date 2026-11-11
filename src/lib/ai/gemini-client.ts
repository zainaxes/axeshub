export interface GeminiGenerateContentResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
        functionCall?: { name: string; args?: Record<string, unknown> };
      }>;
    };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
}

export interface GeminiRequestParams {
  apiKey: string;
  modelId: string;
  fallbackModels?: string[];
  maxRetriesPerModel?: number;
  buildBody: (candidateModel: string) => Record<string, unknown>;
}

export interface GeminiResponseResult<T = GeminiGenerateContentResponse> {
  data: T;
  usedModel: string;
  usedFallback: boolean;
}

const DEFAULT_CHAT_FALLBACKS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite",
];

const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);
const MODEL_SKIP_STATUSES = new Set([400, 404, 429, 500, 502, 503, 504]);

function normalizeModelId(raw: string): string {
  return String(raw || "")
    .trim()
    .replace(/^models\//i, "");
}

function isSuitableChatFallback(id: string): boolean {
  const lower = id.toLowerCase();
  return !(
    lower.includes("embedding") ||
    lower.includes("imagen") ||
    lower.includes("veo") ||
    lower.includes("tts") ||
    lower.includes("aqa") ||
    lower.includes("bisect") ||
    lower.includes("robotics") ||
    lower.includes("-image")
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseGeminiErrorMessage(status: number, rawBody: string): string {
  try {
    const parsed = JSON.parse(rawBody) as {
      error?: { message?: string; status?: string };
    };
    const msg = parsed?.error?.message;
    if (msg) {
      return `Gemini API (${status}): ${msg}`;
    }
  } catch {
    // Non-JSON response body
  }
  return `Gemini API error (${status}): ${rawBody.slice(0, 300)}`;
}

/**
 * Calls Gemini `generateContent` with automatic exponential-backoff retries on
 * transient overload (429/500/502/503/504) and automatic cascade to healthy fallback
 * Gemini models when a specific model is experiencing demand spikes.
 */
export async function fetchGeminiWithResilience<T = GeminiGenerateContentResponse>(
  params: GeminiRequestParams
): Promise<GeminiResponseResult<T>> {
  const primary = normalizeModelId(params.modelId);
  if (!primary) {
    throw new Error("No Gemini model ID specified.");
  }

  const extraFallbacks = (params.fallbackModels || [])
    .map(normalizeModelId)
    .filter((id) => id && isSuitableChatFallback(id));

  const candidates = Array.from(
    new Set([primary, ...DEFAULT_CHAT_FALLBACKS, ...extraFallbacks])
  );

  const maxAttempts = Math.max(1, params.maxRetriesPerModel ?? 3);
  let lastStatus = 503;
  let lastErrorText = "Gemini service temporarily unavailable.";

  for (let idx = 0; idx < candidates.length; idx++) {
    const model = candidates[idx];
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(params.apiKey.trim())}`;

    // Primary model gets full retries; fallback models get 1 retry so total latency stays crisp
    const attemptsForModel = idx === 0 ? maxAttempts : Math.min(2, maxAttempts);

    for (let attempt = 1; attempt <= attemptsForModel; attempt++) {
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(params.buildBody(model)),
        });

        if (res.ok) {
          const data = (await res.json()) as T;
          return {
            data,
            usedModel: model,
            usedFallback: model !== primary,
          };
        }

        lastStatus = res.status;
        lastErrorText = await res.text();

        // Auth / billing failures will fail identically across every model
        if (res.status === 401 || res.status === 403) {
          throw new Error(parseGeminiErrorMessage(res.status, lastErrorText));
        }

        if (RETRYABLE_STATUSES.has(res.status) && attempt < attemptsForModel) {
          const retryHeader = Number(res.headers.get("retry-after"));
          const backoffMs =
            Number.isFinite(retryHeader) && retryHeader > 0 && retryHeader <= 3
              ? retryHeader * 1000
              : Math.min(2000, 450 * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 250));
          await sleep(backoffMs);
          continue;
        }

        if (MODEL_SKIP_STATUSES.has(res.status)) {
          break;
        }

        throw new Error(parseGeminiErrorMessage(res.status, lastErrorText));
      } catch (err) {
        if (
          err instanceof Error &&
          (err.message.includes("Gemini API (401)") || err.message.includes("Gemini API (403)"))
        ) {
          throw err;
        }
        lastErrorText = err instanceof Error ? err.message : String(err);
        if (attempt < attemptsForModel) {
          await sleep(400 * attempt);
          continue;
        }
      }
    }
  }

  const parsed = parseGeminiErrorMessage(lastStatus, lastErrorText);
  if (lastStatus === 503 || lastStatus === 429) {
    throw new Error(
      `Gemini models are temporarily congested right now (${parsed}). Tried ${candidates
        .slice(0, 4)
        .join(", ")}. Please resend in a few seconds or switch provider/model in Settings > Axes Agent.`
    );
  }
  throw new Error(parsed);
}

/**
 * Computes safe `thinkingConfig` for Gemini 2.5/3.x models while omitting it
 * for older models (e.g. 2.0-flash) and avoiding unsupported `0` budget on `2.5-pro`.
 */
export function buildGeminiGenerationConfig(params: {
  modelId: string;
  reasoningLevel?: "low" | "medium" | "high";
  temperature?: number;
  maxOutputTokens?: number;
  responseMimeType?: string;
}): Record<string, unknown> {
  const {
    modelId,
    reasoningLevel = "medium",
    temperature,
    maxOutputTokens = 16384,
    responseMimeType,
  } = params;

  const config: Record<string, unknown> = {
    temperature: temperature ?? (reasoningLevel === "high" ? 0.5 : 0.7),
    maxOutputTokens,
  };

  if (responseMimeType) {
    config.responseMimeType = responseMimeType;
  }

  const lower = modelId.toLowerCase();
  if (/2\.5|3\./.test(lower)) {
    const isPro = lower.includes("pro");
    const thinkingBudget =
      reasoningLevel === "high"
        ? 8192
        : reasoningLevel === "medium"
          ? 2048
          : isPro
            ? 128
            : 0;
    config.thinkingConfig = { thinkingBudget };
  }

  return config;
}
