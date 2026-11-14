# EXISTING ARCHITECTURE AUDIT — AXES AGENT & ZED SUBSYSTEM

**Audit Branch:** `ai-studio-development`  
**Audit Scope:** Existing Axes Agent (`src/lib/axes-agent/`, `src/app/api/axes-agent/`, `src/components/axes-agent/`) and legacy Zed (`src/lib/zed/`, `src/app/api/admin/zed/`, `src/app/dashboard/zed/`, `src/app/dashboard/settings/zed/`), plus platform security and integration points.

---

## 1. Real Current Architecture

### 1.1 Platform Foundation (To Be Preserved Intact)
- **Framework:** Next.js 16.4.6 (App Router), React 19.2.8, TypeScript 5, Tailwind CSS 4.3.3.
- **Database & Auth:** Supabase PostgreSQL + `@supabase/ssr` / `@supabase/supabase-js` (`src/lib/supabase/{server,client,admin,mock}.ts`) across 32 SQL migrations (`supabase/migrations/001`..`032`).
- **Tenant Resolution:** `getCurrentStoreContext()` & `getStoreAndClient()` in `src/lib/current-store.ts`. Resolves `profiles.store_id` for authenticated owners, or `axeshub_managed_store_id` cookie + `createAdminClient()` for SuperAdmin.
- **Storefront & Builder Engines:**
  - `src/lib/axes-builder/` (canonical `AxesPageDocument` schema v1, `sanitize-html`, `sanitize-css`, `pages-repository.ts` persisting to `public.builder_pages` with `theme_config.axes_builder_pages` fallback).
  - `src/lib/theme-engine/` (VFS themes, compiler, customizer protocol).
  - `src/lib/commerce/` (`CheckoutEngine` wrapping PostgreSQL ACID RPCs `rpc_acquire_checkout_inventory_hold` & `rpc_commit_checkout_order`, currency formatting, webhooks) and `src/lib/events/domain-events.ts` (`dispatchDomainEvent()`).
  - `src/lib/settings/` (`PERMISSION_GROUPS` catalog with 46 granular permission keys across 9 groups, `authorizePermission()` / `enforcePermission()` RBAC evaluator, `logUserActivity()` audit logger).

### 1.2 Existing Agent Topology (Dual Legacy + Half-Migrated Stack)
The codebase currently runs **two overlapping agent stacks**:
1. **Legacy Zed Pipeline (`src/lib/zed/`):**
   - Deterministic slot parser (`parser.ts`), singleton `ZedCommandRegistry` (`registry.ts` registering **36** commands across 14 files in `src/lib/zed/tools/`), `ZedExecutionPipeline` (`execution-pipeline.ts`), `ZedProviderManager` (`provider/adapter.ts`), in-memory conversation Map (`conversation.ts`), `idempotency.ts`, `risk.ts`, `permissions.ts`, `audit.ts`.
   - Separate single-shot Builder Copilot (`builder-ai-engine.ts` + `POST /api/admin/zed/builder-ai`).
   - Legacy dashboard routes (`/dashboard/zed/page.tsx` already swapped to render `AxesAgentWorkspace`, `/dashboard/settings/zed/page.tsx` still using legacy `zed_config` server actions).
2. **Axes Agent Wrapper (`src/lib/axes-agent/`):**
   - `agent-engine.ts` (1,166-line monolith): `runAxesAgent()` orchestrates live snapshot pre-fetch, Mode A local parser fallback (`zedParser.parse`), or a synchronous BYOK multi-turn loop (`maxIterations` = 5 default, 8 turbo) over Gemini REST (`fetchGeminiWithResilience`), Anthropic Messages API, and OpenAI/OpenRouter/Custom `/chat/completions`.
   - `registry-bridge.ts`: Merges `zedRegistry` (36 commands) + `EXTENDED_AXES_COMMANDS` (**17** commands in `tools-extended.ts`) = **53** canonical commands, plus dynamic `mcp_*` tools and `builder_apply_canvas_edit` (up to **54+** tools sent on every turn).
   - `store-sync.ts` (1,141 lines): Persists `axes_agent_config` (plus synced legacy `zed_config` with plaintext `apiKey` & `providerKeys`) inside `stores.theme_config`. Persists conversations, messages, customizations (`skill`/`mcp`/`rule`), automations, and notifications in `032_axes_agent_system.sql` tables — with automatic fallback writes directly into `stores.theme_config.*_fallback` when tables are missing.
   - `live-client.ts` + `GET/POST /api/axes-agent/live`: Browser WebSocket client connecting directly to Gemini `BidiGenerateContent` using `ScriptProcessorNode` and hardcoded `models/gemini-2.0-flash-exp`.
   - UI Surface (`src/components/axes-agent/`): `AxesAgentWorkspace.tsx` (1,478 lines), `AxesAgentFloatingWidget.tsx`, `AxesAgentSettingsPanel.tsx`, `AxesAgentSubViews.tsx`, `AxesAgentTopNotifications.tsx`, mounted in `src/app/dashboard/layout.tsx`, `src/app/dashboard/zed/page.tsx`, `src/components/navigation.tsx`, and `src/components/admin/page-builder/GrapesStudio.tsx`.

---

## 2. Verified Implementation Weaknesses (Critical -> Medium)

### 2.1 Security & Secrets Exposure (CRITICAL)
1. **Public Leak of Plaintext BYOK API Keys & Private Chat Data (`src/app/api/public/[store]/route.ts` + `store-sync.ts`):**
   - `saveAxesAgentSettings()` writes `axes_agent_config.apiKey`, `axes_agent_config.providerKeys`, and `zed_config.apiKey` into `stores.theme_config` (`store-sync.ts:256-306`).
   - Fallback paths also write `axes_agent_conversations_fallback`, `axes_agent_customizations_fallback` (containing MCP `authHeader`), and `axes_agent_notifications_fallback` into `stores.theme_config`.
   - `GET /api/public/[store]/route.ts:20-49` selects `theme_config` and returns it **unfiltered** with `Access-Control-Allow-Origin: *`, publicly exposing merchant BYOK keys and internal data.
2. **Gemini API Key Exposed to Browser (`src/app/api/axes-agent/live/route.ts:40-52`):**
   - `GET /api/axes-agent/live` returns `apiKey: creds.apiKey` directly in JSON to the browser for `wss://.../BidiGenerateContent?key=...`.
3. **Authorization & Audit Bypass (`src/lib/axes-agent/agent-engine.ts:204-321`):**
   - `builder_apply_canvas_edit` and `mcp_*` execute before `checkCommandPermissions()` and never call `logZedMutation()`.
4. **Unvalidated SSRF & Timeout-less External Calls (`agent-engine.ts:280-303`):**
   - `mcp_*` only checks `endpoint.startsWith("http")`, allowing `http://169.254.169.254`, `127.0.0.1`, RFC1918 internal network targets, and lacks `AbortSignal.timeout`.
5. **Broken RBAC Permission Catalog Mapping (`src/lib/zed/tools/*`, `tools-extended.ts` vs `src/lib/settings/permissions-catalog.ts`):**
   - Agent tools require non-existent permission keys (`analytics.view`, `products.edit`, `products.manage`, `products.delete`, `products.view`, `inventory.view`, `inventory.manage`, `settings.view`, `settings.edit`, `customers.view`, `customers.edit`, `orders.edit`, `orders.view_all_locations`, `discounts.view`, `discounts.edit`).
   - Real catalog keys are e.g. `analytics.view_device_location`, `inventory.manage_transfers`, `customers.view_details`, `orders.manage_all_locations`, `discounts.custom`. Non-owner staff roles fail closed on almost every tool.
6. **Tool Schema Exposure Before RBAC Filtering (`agent-engine.ts:788-810`):**
   - All tools are advertised to the LLM regardless of the active user's permissions.
7. **Raw Unsanitized HTML/Script Injection (`tools-extended.ts:1039-1118`, `agent-engine.ts:145-146`):**
   - `builder.save_or_publish_page` and `builder_apply_canvas_edit` bypass `axes-builder` Zod/HTML/CSS sanitization (`docs/axes-builder/SECURITY_MODEL.md`) and instruct the model to inject inline `<script type="module">` and arbitrary `axes_store_libraries` URLs directly into published storefront HTML.
8. **RLS `store_staff` Gap (`supabase/migrations/001_initial_schema.sql:8-16`):**
   - `public.get_user_store_id()` only queries `public.profiles WHERE user_id = auth.uid()`. Staff users in `store_staff` cannot pass RLS policies relying on `get_user_store_id()`. Also `getCurrentStoreContext()` in `src/lib/current-store.ts` returns `null` for `store_staff` without a matching `profiles.store_id`.

### 2.2 Provider & Model Fidelity Defects
1. **Silent Model/Provider Failover (`src/lib/ai/gemini-client.ts:34-40, 128-136`):**
   - `fetchGeminiWithResilience()` silently cascades from the user's selected model across `DEFAULT_CHAT_FALLBACKS` (`gemini-3-flash-preview`, `gemini-3.5-flash`, `gemini-3.6-flash`, etc.) and `availableModels` on 400/404/429/500/502/503/504 without user consent.
2. **Hardcoded Stale Live Model & Deprecated Audio API (`live/route.ts:44`, `live-client.ts:197`):**
   - Hardcodes `models/gemini-2.0-flash-exp` and uses deprecated `ScriptProcessorNode`.
3. **Non-Standardized Provider Behavior (`agent-engine.ts:386-599`):**
   - Hardcoded 25s timeout for OpenAI/Anthropic vs 20s budget for Gemini vs 40s client `AbortSignal` (`AxesAgentWorkspace.tsx:356`).
   - OpenAI/Anthropic/Custom providers have zero retry, zero structured capability profiles, zero token usage persistence, and no streaming.

### 2.3 Orchestration, State & Token Economy Weaknesses
1. **No Streaming or Cancellable Run Lifecycle:**
   - `POST /api/axes-agent/chat` is a blocking request-response call (`maxDuration = 120`, client timeout `40s`). Long tasks time out in the UI while server continues or aborts without a resumable run record.
2. **Broken Approval Resume Loop (`agent-engine.ts:645-684`):**
   - Resuming with `approvedToolBatch` executes those tools and immediately returns without re-entering the model loop to verify results or execute follow-up steps.
3. **Unbounded Tool Bloat & Cache-Busting System Prompt:**
   - Sends all **54+** JSON tool schemas on every request, even for trivial queries.
   - Pre-runs `store.overview_snapshot` (7 parallel Supabase queries) on every turn and injects the live changing counts directly into `systemPrompt` (`agent-engine.ts:138-140`), invalidating provider prompt-prefix caches on every request.
4. **Lossy History Truncation & Zero Token Accounting:**
   - `history.slice(-14)` discards earlier context without summarization/condensation and drops intermediate `tool_calls`/tool results completely between turns (`agent-engine.ts:1035`).
   - Provider `usage` / `usageMetadata` is never extracted or logged in `agent-engine.ts`.
5. **Non-Functional Automations & In-Memory Legacy State:**
   - `axes_agent_automations` supports `schedule` and `event` triggers in SQL/UI (`032_axes_agent_system.sql`), but no cron scheduler or `domain-events.ts` bridge triggers them; `run/route.ts` only supports manual `POST` execution.
   - Legacy `zed/conversation.ts` stores pending confirmations in volatile process memory (`Map`).
6. **Missing Capabilities for Full Target Scope:**
   - Zero Web Research engine/tools (search, fetch, extraction, prompt-injection firewall).
   - Zero Coding Agent / sandboxed workspace / Git / filesystem / test-runner tools.
   - Zero SWE-bench adapter (dataset loader, isolated container runner, `predictions.jsonl` exporter).
   - Zero Commerce Ontology / RAG / store business profile knowledge layer.
   - Commerce Tool Registry covers ~53 commands but lacks depth across ~78 database tables (inventory transfers/warehouses, B2B catalogs/companies, markets/internationalization, subscriptions, vendor payouts, purchase orders, product variants/SKUs/images/attributes, customer groups/privacy requests, draft orders, financial ledger/COGS margin exports).
   - Zero automated test suite (`0` test files currently in repository) and ~4,038 unrelated ESLint errors largely from unignored `vendor/axes-builder-upstream/`.
