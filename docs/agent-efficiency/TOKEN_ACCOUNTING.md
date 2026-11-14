# TOKEN ACCOUNTING & USAGE TELEMETRY SPECIFICATION

---

## 1. Normalized Usage Schema (`NormalizedTokenUsage`)

Every `ModelProviderAdapter` MUST extract real provider-reported usage metrics from every response (both non-streaming JSON and streaming SSE final usage chunks) and normalize them into:

```ts
export interface NormalizedTokenUsage {
  providerId: string;
  modelId: string;
  inputTokens: number;
  cachedInputTokens: number;   // cache_read_input_tokens / cachedContentTokenCount / prompt_tokens_details.cached_tokens
  cacheWriteTokens: number;    // Anthropic cache_creation_input_tokens
  outputTokens: number;
  reasoningTokens: number;     // Gemini thoughtsTokenCount / OpenAI completion_tokens_details.reasoning_tokens
  totalTokens: number;
  estimatedCostUsd: number;
  usageSource: "provider_reported" | "estimated";
}
```

### Provider Field Mappings
- **Google Gemini:**
  - `usageMetadata.promptTokenCount` -> `inputTokens`
  - `usageMetadata.cachedContentTokenCount` -> `cachedInputTokens`
  - `usageMetadata.candidatesTokenCount` -> `outputTokens`
  - `usageMetadata.thoughtsTokenCount` -> `reasoningTokens`
  - `usageMetadata.totalTokenCount` -> `totalTokens`
- **Anthropic Claude:**
  - `usage.input_tokens + cache_read_input_tokens + cache_creation_input_tokens` -> total prompt footprint (tracked distinctly so cache savings are visible!)
  - `usage.cache_read_input_tokens` -> `cachedInputTokens`
  - `usage.cache_creation_input_tokens` -> `cacheWriteTokens`
  - `usage.output_tokens` -> `outputTokens`
- **OpenAI / OpenRouter / OpenAI-Compatible:**
  - `usage.prompt_tokens` -> `inputTokens`
  - `usage.prompt_tokens_details?.cached_tokens` -> `cachedInputTokens`
  - `usage.completion_tokens` -> `outputTokens`
  - `usage.completion_tokens_details?.reasoning_tokens` -> `reasoningTokens`
  - Includes `"stream_options": { "include_usage": true }` when streaming OpenAI-compatible endpoints.

---

## 2. Estimation & Budget Enforcement (`UsageAndCostManager`)

- **Pre-Call Estimator:** Deterministic BPE-approximating token counter (`ceil(chars / 3.6)` with JSON schema weighting) checks if `estimatedInputTokens + reservedOutputTokens > model.contextWindow`. If exceeded, triggers deterministic condensation *before* wasting an API call.
- **Configurable Spending & Token Limits:**
  - `maxTokensPerRun` (default configurable per mode/store)
  - `maxCostUsdPerRun` & `dailyCostLimitUsd` per store
  - Hard check before each orchestrator iteration: stops gracefully with partial verified progress rather than burning unlimited credits.
- **Persistence:** Every turn writes an immutable row to `public.agent_usage_ledger` (linked to `run_id`, `store_id`, `user_id`), aggregated by `/api/agent/usage` and shown cleanly in benchmark reports.
