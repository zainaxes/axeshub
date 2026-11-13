# Multi-Provider BYOK Compatibility & Capability Matrix

All provider integrations in `src/lib/agent/providers/` obey the strict no-silent-failover policy: requests execute strictly against the merchant's chosen `providerId` and `modelId`.

## Supported Provider Adapters

| Provider | Adapter Class | Transport | Prompt Caching | Reasoning Control | Live Voice |
|---|---|---|---|---|---|
| Google Gemini | `GeminiProviderAdapter` | `generateContent` / `streamGenerateContent?alt=sse` | Implicit + `cachedContentTokenCount` tracking | `thinkingConfig.thinkingBudget` (2.5 / 3.x non-lite) | Ephemeral token (`v1alpha/auth_tokens`) + `BidiGenerateContentConstrained` |
| OpenAI | `OpenAIProviderAdapter` | `/v1/chat/completions` (`stream: true`, `include_usage: true`) | `prompt_cache_key` + `cached_tokens` tracking | `reasoning_effort` (`o1`, `o3`, `o4`, `gpt-5`) | — |
| Anthropic Claude | `AnthropicProviderAdapter` | `/v1/messages` (`anthropic-version: 2023-06-01`, SSE) | Native `cache_control: { type: "ephemeral" }` on static prefix & tail tool | `thinking: { type: "enabled", budget_tokens }` | — |
| OpenRouter | `OpenAICompatibleProviderAdapter("openrouter")` | OpenRouter `/chat/completions` | Provider-reported if returned | Pass-through | — |
| Custom OpenAI-Compatible | `OpenAICompatibleProviderAdapter("custom")` | HTTPS gateway (SSRF-validated via `validateExternalUrl`) | Provider-reported if returned | Model-dependent | — |

## Capability Guardrails

Before dispatching a request, `assertModelSupportsOperation()` checks `resolveModelCapabilities(providerId, modelId)`:
- Rejects embedding/image-generation/audio models cleanly when tool calling is required (`invalid_request`, non-retryable).
- Rejects multimodal image inputs cleanly on text-only models.
- Never silently downgrades `modelId` or switches providers.

## Normalized Error Taxonomy

All provider adapters map HTTP and transport failures to `NormalizedProviderError`:
- `auth_invalid` (401/403): Immediate failure, zero retries.
- `rate_limit` (429): Exponential backoff honoring `Retry-After` strictly within the same model.
- `context_overflow` (400 context limit messages): Triggers deterministic context condensation and retries.
- `model_unavailable` (404): Immediate failure surfacing model incompatibility.
- `transient_network` (408/5xx/timeouts): Bounded retry within run deadline.
