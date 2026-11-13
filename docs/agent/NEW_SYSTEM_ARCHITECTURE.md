# NEW SYSTEM ARCHITECTURE — AXES AGENT V2

**Target Namespace:** `src/lib/agent/` (clean modular core) + `/api/agent/*` & synchronized `/api/axes-agent/*` adapters  
**Primary Constraints:** Preserve the existing Next.js 16 + Supabase ecommerce engine; zero silent model switches; zero plaintext key leakage; full BYOK multi-provider fidelity; token-economical context architecture; SWE-bench & Commerce Benchmark compatibility.

---

## 1. Architectural Principles

1. **Deterministic Core + Single Coherent Orchestrator:** One typed, persistent ReAct/plan-and-verify loop replacing both `zed/execution-pipeline.ts` and the monolithic `axes-agent/agent-engine.ts`.
2. **Strict Tenant & Permission Enforcement Before Model Exposure:** Tools are RBAC-filtered and store-capability-filtered *before* tool schemas reach the LLM, and re-verified at execution time inside the `ExecutionEngine`.
3. **Exact Model Fidelity:** Honor the merchant's chosen `providerId` and `modelId`. Never silently route to another model or provider without explicit user configuration/opt-in.
4. **Stable-Prefix Context & Lazy Tool Loading:** Static system identity + commerce/coding core rules stay byte-identical at prompt index 0 for provider prefix caching; dynamic store state, retrieved knowledge, and condensed history sit after the cache boundary; tools load progressively (`tool_search` / namespace activation) instead of sending 60–100+ schemas on every turn.
5. **Untrusted Data Isolation:** External web pages, third-party MCP responses, and repository source files are framed as untrusted data and can never override system rules or leak merchant credentials.

---

## 2. The 14 Core Runtime Subsystems (`src/lib/agent/`)

Every module is pure TypeScript with explicit contracts and deterministic unit tests (`node:test` via `tsx`):

| # | Subsystem | Module Path | Responsibilities |
|---|---|---|---|
| 1 | **Agent Orchestrator** | `src/lib/agent/orchestrator.ts` | Coordinates intent classification -> context retrieval -> planning -> loop iterations -> approval pause/resume (re-entering the verification loop!) -> final verification -> persistence. Enforces hard `maxIterations`, wall-clock, and token/cost budgets. |
| 2 | **Model Provider Adapter** | `src/lib/agent/providers/` | Unified interface for `gemini`, `openai`, `anthropic`, and `openai_compatible` (`openrouter`, `custom`). Standardizes auth, message translation, tool calling, SSE token/delta streaming, structured JSON outputs, timeouts, normalized errors, and exact `usage` extraction. Includes explicit **Capability Registry** (`capabilities.ts`). |
| 3 | **Tool Registry** | `src/lib/agent/tools/registry.ts` | Typed `AgentTool` contracts (`name`, `namespace`, `description`, `inputSchema` (Zod), `outputSchema`, `requiredPermissions`, `requiredCapabilities`, `riskLevel`, `idempotent`, `timeoutMs`, `auditPolicy`). Supports **progressive/deferred discovery** (`core` + `meta.discover_tools` + namespace activation). |
| 4 | **Task Planner** | `src/lib/agent/planner.ts` | Complexity-adaptive strategy controller (`simple` = direct execution, `medium` = short plan + verify, `complex` = phased investigation + plan + verify, `critical` = mandatory dry-run/review + approval). Tracks step states (`pending`, `running`, `waiting_approval`, `completed`, `failed`, `skipped`). |
| 5 | **Context Manager** | `src/lib/agent/context/` | Stable-prefix prompt builder, token-budget allocator per model window, **OpenHands-style Context Condenser** (`condenser.ts` preserving recent events & technical invariants while summarizing stale turns), and **Aider-style Repo Map** (`repo-map.ts`) for coding mode. |
| 6 | **Memory Manager** | `src/lib/agent/memory/manager.ts` | Scoped working memory (run-level findings, modified entities, verified facts vs assumptions) + persistent store profile/preferences (stored in `agent_memories` per `store_id`, never cross-tenant). |
| 7 | **Permission Engine** | `src/lib/agent/security/permissions.ts` | Resolves real actor authority (Owner / SuperAdmin managing store / `store_staff` mapped through `store_roles` & `store_role_permissions`), validates catalog keys, checks `requires_manager_approval`, and enforces URL/SSRF/HTML/script policies. |
| 8 | **Execution Engine** | `src/lib/agent/execution/engine.ts` | Executes validated tools with Zod argument validation, `idempotency_keys` / run-step deduplication, per-tool `AbortController` timeouts, output truncation + artifact offloading for oversized terminal/DB payloads, and structured result envelopes. |
| 9 | **Approval Manager** | `src/lib/agent/approval/manager.ts` | Persists `waiting_approval` checkpoints (`agent_approvals` / `agent_runs`) with risk summary, affected entities, expiry, and exact resume token. Resuming executes approved calls *and feeds results back into Orchestrator* to finish remaining steps/verification. |
| 10 | **Event & Streaming Manager** | `src/lib/agent/events/stream.ts` | Typed NDJSON/SSE event bus (`run.started`, `plan.updated`, `status.phase`, `thinking.delta`, `text.delta`, `tool.start`, `tool.result`, `approval.required`, `usage.updated`, `run.completed`, `run.cancelled`, `run.error`). |
| 11 | **Persistent Task Manager** | `src/lib/agent/tasks/manager.ts` | Manages durable runs, checkpoints, background task queues, cancellation signals (`cancelRequested`), and automation triggers (manual, cron, `domain-events.ts` event bridge). |
| 12 | **Trace & Audit Manager** | `src/lib/agent/audit/trace.ts` | Writes redaction-safe execution traces (`agent_run_events`) and dual-writes store-mutating actions to `user_activity_logs` via `logUserActivity()`. Never logs API keys or unmasked customer secrets. |
| 13 | **Recovery & Retry Manager** | `src/lib/agent/recovery/retry.ts` | Classifies failures (`auth_invalid`, `rate_limit`, `transient_network`, `context_overflow`, `validation_error`, `permission_denied`, `tool_timeout`, `conflict`). Performs bounded exponential-backoff jitter *within the user's selected provider/model*, triggers context condensation on `context_overflow`, or fails cleanly with actionable diagnosis. |
| 14 | **Usage & Cost Manager** | `src/lib/agent/usage/ledger.ts` | Records input tokens, cached/cache-read tokens, cache-write tokens, output tokens, reasoning tokens, and estimated USD cost per model call and run (`agent_usage_ledger`). Enforces configurable per-run / per-store / daily spending and token caps. |

---

## 3. Specialized Domain Subsystems (Phases 2–8)

### 3.1 BYOK Encrypted Credential Vault (`src/lib/agent/security/vault.ts`)
- AES-256-GCM authenticated encryption (`iv` + `authTag` + `ciphertext`) using server-only `AXES_VAULT_SECRET` (with deterministic derived key fallback warning if env unset in dev, documented in `.env.example`, never using `NEXT_PUBLIC_*`).
- Stored in dedicated server-protected table `public.agent_provider_credentials` (no `theme_config` storage, no SELECT RLS policy exposing ciphertext to untrusted clients, masked fingerprint `sk-...1234` only in UI responses).
- Live Voice (`Gemini Multimodal Live`) moves to ephemeral token minting (`authTokens` / short-lived server proxy or restricted server-minted session token without exposing long-lived merchant BYOK keys to browser storage/JSON).

### 3.2 Commerce Intelligence & Knowledge System (`src/lib/agent/knowledge/`)
- Typed **Commerce Ontology** covering all 21 business models (B2C, D2C, B2B, Wholesale, Dropshipping, POD, Marketplace, Multi-vendor, Subscription, Recurring, Digital, Downloadable, Services, Booking/Appointments, Rental, Retail/POS, Omnichannel, Cross-border, Pre-orders, Custom/MTO, Hybrid) and 23 operational domains (A–W).
- **Store Business Profile Detector** (`store-profiler.ts`): Inspects real store configuration (`pos_settings`, `b2b_companies`, `markets`, `themes`, `products` types, payment gateways) and caches a compact profile to filter both knowledge retrieval and exposed Commerce Tools.
- **Hybrid RAG Index** (`knowledge-retriever.ts`): Versioned structured markdown/JSON knowledge documents tagged with source origin, date, applicability, and reliability, separating `verified_fact`, `assumption`, `recommendation`, and `jurisdiction_rule`.

### 3.3 Web Research Subsystem (`src/lib/agent/research/`)
- `web_search` (configurable real search provider adapters: Brave/Tavily/Serper/DuckDuckGo HTML fallback where key absent, with clear degradation metadata), `web_fetch` (SSRF-guarded HTTP client + `AbortSignal.timeout`), `web_extract` (readability/HTML-to-clean-markdown + metadata/publication date parser), `research_synthesize`.
- Strict **Prompt-Injection Firewall**: Strips hidden `<script>`/`<style>`/`aria-hidden`/`display:none` payloads and wraps fetched content in boundary tags marked `UNTRUSTED_EXTERNAL_SOURCE`. Blocks forwarding merchant/customer PII in search queries.

### 3.4 Software Engineering Agent Mode & Sandbox (`src/lib/agent/coding/`)
- Workspace isolation via non-privileged Docker/container runner (when Docker socket/runtime available) or strictly bounded temporary git worktree + stripped environment (`env -i` removing all production DB/merchant/provider secrets, CPU/memory/timeout limits via `ulimit`/`child_process` constraints when container daemon is absent in constrained preview hosts—explicitly reported in workspace metadata).
- Coding Tools: `repo_map`, `fs_read_file` (line-ranged), `fs_search_grep`, `fs_search_files`, `fs_edit_patch`, `fs_write_file`, `fs_delete_file`, `git_status_diff`, `git_log`, `shell_exec` (bounded stdout/stderr + tail/head artifact capture).

### 3.5 Evaluation Harnesses (Phases 7 & 8)
- **SWE-bench Adapter (`src/lib/agent/benchmarks/swebench/`):** Loads SWE-bench Lite / Verified JSONL tasks, checks out exact `base_commit` in isolated workspace without leaking `patch`/`test_patch`, runs coding agent, extracts validated unified `model_patch`, emits official `{ instance_id, model_name_or_path, model_patch }` JSONL + human-readable operational trace + reproducibility manifest.
- **Commerce Benchmark (`src/lib/agent/benchmarks/commerce/`):** Synthetic multi-scenario store simulator (20 core workflows × edge variations) verifying actual DB state mutations, RBAC enforcement, approval gates, zero unsupported claims, and token/cost efficiency.

---

## 4. Database Changes (`supabase/migrations/033_agent_runtime_v2.sql`)

Preserves `032_axes_agent_system.sql` tables (`axes_agent_conversations`, `axes_agent_messages`, `axes_agent_customizations`, `axes_agent_automations`, `axes_agent_notifications`) with additive columns/tables:
1. `public.agent_provider_credentials`: Encrypted BYOK keys per `(store_id, provider_id)` with `encrypted_key`, `iv`, `auth_tag`, `key_hint`, `custom_base_url`, `is_revoked`, `last_verified_at`. **Zero client-readable plaintext.**
2. `public.agent_runs`: `id`, `store_id`, `conversation_id`, `user_id`, `provider_id`, `model_id`, `mode`, `reasoning_level`, `status` (`queued|running|waiting_approval|completed|failed|cancelled`), `plan_json`, `checkpoint_json`, `pending_approval_json`, `cancel_requested`, `max_iterations`, `iterations_used`, `cost_limit_usd`, `started_at`, `completed_at`, `error_message`.
3. `public.agent_run_events`: Structured append-only event log (`run_id`, `store_id`, `seq`, `event_type`, `payload_json`, `created_at`).
4. `public.agent_usage_ledger`: Per-call & per-run token accounting (`run_id`, `store_id`, `user_id`, `provider_id`, `model_id`, `input_tokens`, `cached_input_tokens`, `cache_write_tokens`, `output_tokens`, `reasoning_tokens`, `estimated_cost_usd`, `latency_ms`, `created_at`).
5. `public.agent_store_profiles`: Cached business-model ontology profile per `store_id` (`business_models[]`, `enabled_features[]`, `currency`, `jurisdictions[]`, `profile_json`, `updated_at`).
6. `public.agent_memories`: Store-scoped structured long-term facts/preferences (`id`, `store_id`, `scope`, `key`, `value_json`, `source`, `confidence`, `updated_at`).
7. **SQL Helper Fix:** Update `public.get_user_store_id()` (or introduce `public.user_has_store_access(uuid)` used on agent tables) so active `public.store_staff` rows are recognized alongside `public.profiles.store_id`.

---

## 5. API Contracts

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/agent/runs` | `POST` | Start a new run; supports `Accept: text/event-stream` (SSE streaming) or JSON. |
| `/api/agent/runs/[runId]` | `GET` | Poll/hydrate run state, steps, usage, and pending approval. |
| `/api/agent/runs/[runId]/events` | `GET` | Reconnectable SSE stream from `afterSeq`. |
| `/api/agent/runs/[runId]/cancel` | `POST` | Cooperative cancellation flag + abort active controller. |
| `/api/agent/runs/[runId]/approve` | `POST` | Approve/reject checkpoint and *resume orchestrator loop* via SSE or JSON. |
| `/api/agent/credentials` | `GET/PUT/DELETE` | Manage encrypted BYOK keys (returns masked hints + model list only). |
| `/api/agent/models` | `GET/POST` | Live model discovery + capability profile lookup. |
| `/api/agent/usage` | `GET` | Token, cache-hit, latency, and cost metrics per store/run + spend limits. |
| `/api/axes-agent/*` | Compat | Re-wired cleanly to the new `src/lib/agent/` runtime so existing UI routes continue working during phased rollout. |

---

## 6. Dependencies

- **Existing (Reused):** `zod@^4.6.7`, `sanitize-html@^2.18.1`, `@supabase/supabase-js@^2.116.0`, `lucide-react@^1.52.0`, `playwright@^1.63.0` (for UI verification).
- **Avoid Bloat:** Node.js built-in `crypto` (AES-256-GCM), built-in `fetch` / `ReadableStream` (provider SSE parsing), built-in `node:test` + `tsx` (dev runner) — zero unnecessary external agent framework packages (`langchain`, etc.) needed.

---

## 7. Migration & Legacy Retirement Strategy

1. **Zero-Downtime Bridge:** New runtime lives in `src/lib/agent/`. Existing `/api/axes-agent/*` routes delegate to `src/lib/agent/` incrementally starting Phase 1–2.
2. **Credential Scrubbing Migration:** On settings read/save and one-time backfill, migrate any existing plaintext `theme_config.axes_agent_config.apiKey` / `zed_config.apiKey` / `providerKeys` into encrypted `agent_provider_credentials` and purge all secrets + chat/MCP fallbacks from `stores.theme_config`. Immediately sanitize `/api/public/[store]/route.ts`.
3. **Zed Consolidation:** Deprecate `src/lib/zed/execution-pipeline.ts`, `src/lib/zed/provider/adapter.ts`, `src/lib/zed/conversation.ts`, and `src/lib/zed/builder-ai-engine.ts` once `src/lib/agent/` achieves parity and wraps/migrates all 53 command handlers behind the new `AgentTool` contract.
