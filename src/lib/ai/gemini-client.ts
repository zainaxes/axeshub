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
  perRequestTimeoutMs?: number;
  totalBudgetMs?: number;
  buildBody: (candidateModel: string) => Record<string, unknown>;
}

export interface GeminiResponseResult<T = GeminiGenerateContentResponse> {
  data: T;
  usedModel: string;
  usedFallback: boolean;
}

// Ordered by verified live responsiveness and tool-calling stability
const DEFAULT_CHAT_FALLBACKS = [
  "gemini-3-flash-preview",
  "gemini-3.5-flash",
  "gemini-3.6-flash",
  "gemini-3.1-flash-lite-preview",
  "gemini-3.1-flash-lite",
];

// Models that are deprecated (404), non-chat, quota-locked, or known to hang under REST generateContent
const UNSUITABLE_FALLBACK_PATTERNS = [
  "embedding",
  "imagen",
  "veo",
  "tts",
  "aqa",
  "bisect",
  "robotics",
  "-image",
  "nano-banana",
  "lyria",
  "transcribe",
  "deep-research",
  "antigravity",
  "computer-use",
  "native-audio",
  "-live",
  "gemma",
  "gemini-2.0",
  "gemini-2.5",
  "gemini-1.5",
  "gemini-3.7-flash",
];

const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);
const MODEL_SKIP_STATUSES = new Set([400, 404, 429, 500, 502, 503, 504]);

// Process-wide circuit breaker so subsequent turns skip saturated/deprecated models immediately
const unhealthyModelUntil = new Map<string, number>();

export function clearGeminiModelHealthCache(): void {
  unhealthyModelUntil.clear();
}

function normalizeModelId(raw: string): string {
  return String(raw || "")
    .trim()
    .replace(/^models\//i, "");
}

function isSuitableChatFallback(id: string): boolean {
  const lower = id.toLowerCase();
  return !UNSUITABLE_FALLBACK_PATTERNS.some((pat) => lower.includes(pat));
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
  return `Gemini API error (${status}): ${rawBody.slice(0, 280)}`;
}

/**
 * Calls Gemini `generateContent` with tight per-request timeouts, fast transient
 * backoff, circuit-breaking for unhealthy models, and a capped failover cascade.
 */
export async function fetchGeminiWithResilience<T = GeminiGenerateContentResponse>(
  params: GeminiRequestParams
): Promise<GeminiResponseResult<T>> {
  const primary = normalizeModelId(params.modelId);
  if (!primary) {
    throw new Error("No Gemini model ID specified.");
  }

  const now = Date.now();
  const perRequestTimeoutMs = params.perRequestTimeoutMs ?? 8000;
  const totalBudgetMs = params.totalBudgetMs ?? 20000;
  const deadline = now + totalBudgetMs;

  const extraFallbacks = (params.fallbackModels || [])
    .map(normalizeModelId)
    .filter((id) => id && isSuitableChatFallback(id));

  // Strict model selection by default: never silently consume another model's quota unless explicit fallbackModels provided
  const rawUnique = Array.from(new Set([primary, ...extraFallbacks])).slice(0, 4);

  // Move models currently flagged unhealthy to the back (or skip if healthy alternatives exist)
  const healthyCandidates = rawUnique.filter((m) => (unhealthyModelUntil.get(m) ?? 0) <= now);
  const candidates = healthyCandidates.length > 0 ? healthyCandidates : rawUnique;

  // Fail over immediately on 503/429 when fallback models are available instead of waiting on a congested model
  const maxAttempts = Math.max(
    1,
    params.maxRetriesPerModel ?? (candidates.length > 1 ? 1 : 2)
  );
  let lastStatus = 503;
  let lastErrorText = "Gemini service temporarily unavailable.";

  for (let idx = 0; idx < candidates.length; idx++) {
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 800) break;

    const model = candidates[idx];
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(params.apiKey.trim())}`;

    const attemptsForModel = idx === 0 ? maxAttempts : 1;

    for (let attempt = 1; attempt <= attemptsForModel; attempt++) {
      const attemptBudget = Math.min(perRequestTimeoutMs, Math.max(1500, deadline - Date.now()));
      if (attemptBudget <= 500) break;

      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(attemptBudget),
          body: JSON.stringify(params.buildBody(model)),
        });

        if (res.ok) {
          unhealthyModelUntil.delete(model);
          const data = (await res.json()) as T;
          return {
            data,
            usedModel: model,
            usedFallback: model !== primary,
          };
        }

        lastStatus = res.status;
        lastErrorText = await res.text();

        if (res.status === 401 || res.status === 403) {
          throw new Error(parseGeminiErrorMessage(res.status, lastErrorText));
        }

        // Permanent model-level errors (deprecated 404 or unsupported params 400): skip immediately
        if (res.status === 404 || res.status === 400) {
          unhealthyModelUntil.set(model, Date.now() + 10 * 60_000);
          break;
        }

        if (RETRYABLE_STATUSES.has(res.status) && attempt < attemptsForModel) {
          const retryHeader = Number(res.headers.get("retry-after"));
          const backoffMs =
            Number.isFinite(retryHeader) && retryHeader > 0 && retryHeader <= 1.5
              ? retryHeader * 1000
              : 250 + Math.floor(Math.random() * 150);
          if (Date.now() + backoffMs < deadline) {
            await sleep(backoffMs);
            continue;
          }
        }

        if (MODEL_SKIP_STATUSES.has(res.status)) {
          // Flag 503/429 model temporarily unhealthy for 90s so subsequent chat turns respond immediately
          unhealthyModelUntil.set(model, Date.now() + 90_000);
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
        lastStatus = 504;
        lastErrorText = err instanceof Error ? err.message : String(err);
        unhealthyModelUntil.set(model, Date.now() + 90_000);
        if (attempt < attemptsForModel && Date.now() + 300 < deadline) {
          await sleep(200);
          continue;
        }
      }
    }
  }

  const parsed = parseGeminiErrorMessage(lastStatus, lastErrorText);
  if (lastStatus === 503 || lastStatus === 429 || lastStatus === 504) {
    throw new Error(
      `Gemini models are temporarily busy (${parsed}). Please try again in a few seconds.`
    );
  }
  throw new Error(parsed);
}

/**
 * Computes safe `thinkingConfig` for Gemini 2.5/3.x models while omitting it
 * for lite/older models where `thinkingBudget` triggers 400 INVALID_ARGUMENT.
 */
export function buildGeminiGenerationConfig(params: {
  modelId: string;
  reasoningLevel?: "low" | "medium" | "high";
  temperature?: number;
  maxOutputTokens?: number;
  responseMimeType?: string;
  hasTools?: boolean;
}): Record<string, unknown> {
  const {
    modelId,
    reasoningLevel = "medium",
    temperature,
    maxOutputTokens = 16384,
    responseMimeType,
    hasTools = false,
  } = params;

  const config: Record<string, unknown> = {
    temperature: temperature ?? (reasoningLevel === "high" ? 0.5 : 0.7),
    maxOutputTokens,
  };

  if (responseMimeType) {
    config.responseMimeType = responseMimeType;
  }

  const lower = modelId.toLowerCase();
  if (/2\.5|3\./.test(lower) && !lower.includes("lite") && !hasTools) {
    const isPro = lower.includes("pro");
    const thinkingBudget =
      reasoningLevel === "high"
        ? 4096
        : reasoningLevel === "medium"
          ? 512
          : isPro
            ? 128
            : 0;
    config.thinkingConfig = { thinkingBudget };
  } else if (/2\.5|3\./.test(lower)) {
    config.thinkingConfig = { thinkingBudget: 0 };
  }

  return config;
}
