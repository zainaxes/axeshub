# Token Accounting & Usage Ledger Schema

Every model turn persists a normalized record into `agent_usage_ledger` (migration `033_agent_runtime_v2.sql`).

## `NormalizedTokenUsage` Contract

| Field | Type | Source Classification | Description |
|---|---|---|---|
| `providerId` | `AgentProviderId` | Exact | Provider executing the turn (`gemini`, `openai`, `anthropic`, `openrouter`, `custom`) |
| `modelId` | `string` | Exact | Exact normalized model identifier |
| `inputTokens` | `number` | `provider_reported` \| `estimated` | Total input tokens (including cached/cache-write where split by Anthropic) |
| `cachedInputTokens` | `number` | `provider_reported` | Provider-reported cache-hit input tokens (`cachedContentTokenCount`, `prompt_tokens_details.cached_tokens`, `cache_read_input_tokens`) |
| `cacheWriteTokens` | `number` | `provider_reported` | Cache creation tokens (`cache_creation_input_tokens` on Anthropic) |
| `outputTokens` | `number` | `provider_reported` \| `estimated` | Generated completion tokens |
| `reasoningTokens` | `number` | `provider_reported` | Separate reasoning/thinking token usage (`thoughtsTokenCount`, `completion_tokens_details.reasoning_tokens`) |
| `totalTokens` | `number` | `provider_reported` \| `estimated` | Total tokens consumed on turn |
| `estimatedCostUsd` | `number` | Computed from capability table | Input (discounted cached rate) + Output cost in USD |
| `latencyMs` | `number` | Measured wall clock | End-to-end provider call latency in milliseconds |
| `usageSource` | `"provider_reported" \| "estimated"` | Exact | Distinguishes real provider telemetry from local estimator fallback when a gateway omits usage |

## Security Guarantees

- No API keys, vault ciphertexts, bearer tokens, or merchant PII are ever written into `agent_usage_ledger`.
- `UsageAndCostManager` enforces `maxTokensPerRun`, `maxCostUsdPerRun`, and `dailyStoreCostLimitUsd` strictly scoped by `store_id`.
