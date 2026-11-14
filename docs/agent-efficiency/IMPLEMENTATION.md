# Axes Agent Token Efficiency & Architecture Implementation Report

## 1. Implemented Subsystems
- **TokenEconomyManager & UsageLedger** (`src/lib/agent/usage/ledger.ts`, `src/lib/agent/coding/efficiency.ts`): Records per-step and per-run `inputTokens`, `cachedInputTokens`, `cacheWriteTokens`, `outputTokens`, `reasoningTokens`, latency, and USD cost with explicit `usageSource` (`"provider_reported"` vs `"estimated"`). Enforces per-run & daily USD spend caps cleanly before downstream calls.
- **Deferred Tool Discovery (`AgentToolRegistry`)**: Exposes only `"core"` tools (`tools_discover`, `knowledge_lookup`, `store_overview`) plus task-routed namespace schemas initially, keeping full 35+ schema payloads out of unrelated turns. Canonical alphabetical schema sorting preserves provider KV cache prefixes.
- **Incremental Multi-Language Repository Indexer & PageRank Map** (`src/lib/agent/coding/repo-map.ts`): Extracts TS/JS/Python/Go/SQL symbols and import graph edges incrementally via SHA-256 + `mtimeMs`, rendering token-budgeted maps with exact paths and `[L#]` line numbers.
- **Workspace Sandbox & Error-Preserving Output Processor** (`src/lib/agent/coding/sandbox.ts`): Jailed file slice reads with SHA-256 `TaskDeduplicationTracker` invalidation, secret env stripping before spawning child processes, and terminal log compression that extracts compiler diagnostics (`TS\d+`), `AssertionError`, and stack frames while saving full logs in execution artifacts.
- **OpenHands-Style Context Condenser** (`src/lib/agent/context/condenser.ts`, `src/lib/agent/context/manager.ts`): Keeps stable prefix immutable (`systemPrompt`, policies, core tools), summarizes stale tool results deterministically, and triggers adaptive condensation before context overflow.
- **Provider Native Cache Adapters** (`src/lib/agent/providers/`): Configures OpenAI `prompt_cache_key`, Anthropic `cache_control: { type: "ephemeral" }` blocks on system/tool prefixes, and Gemini `cachedContentTokenCount` / implicit caching measurement without silently downgrading or switching the selected BYOK model.
- **Optional Selective Prose Compression** (`selectivelyCompressProse` in `src/lib/agent/coding/efficiency.ts`): Strictly skips source code, unified diffs, JSON schemas, and SQL; verifies 100% preservation of technical identifiers before accepting any compressed prose candidate.

## 2. Security Guarantees Under Optimization
- Tenant separation is enforced on every memory lookup, vault read, tool permission check, and SWE-bench workspace clone.
- API keys (`apiKey`) and vault secrets (`axv1:`) never enter subprocess environments, condensed prompts, audit traces, or public storefront APIs (`sanitizePublicThemeConfig`).
- External webpages and MCP outputs are wrapped in `<<<UNTRUSTED_WEB_DATA>>>` / `<<<UNTRUSTED_DATA>>>` isolation fences with hidden-DOM injection detection.
