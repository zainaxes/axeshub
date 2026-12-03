# Axes Agent V2 — Build Progress & Architecture State Machine

> **Morning Summary (Completed Phases 0–7):**
> - **Branch:** `feat/axes-agent-v2` pushed to `origin` (`https://github.com/zainaxes/axeshub.git`).
> - **Completed Commits (Phases 0–6):**
>   - Phase 0 (Audit & Plan): `02043f3`
>   - Phase 1 (Security, DB Schema & Tool Registry): `a1f25a3`
>   - Phase 2 (3-Tier Orchestrator, Cache Prefix & Compaction): `737032e`
>   - Phase 3 (Typed SSE Streaming, Reconnect & HITL State Machine): `5fbbd7a`
>   - Phase 4 (SaaS Chat UI, Launchers & Generative Components): `98125fc`
>   - Phase 5 (Founder "Another Me" Suite, Memory & Background Jobs): `2005c46`
>   - Phase 6 (Adversarial Hardening, Dead CopilotKit Removal & E2E): `537cb33`
>   - Phase 7 (Web Cloudflare Preview + Mobile/Android Sync & Push): _Head commit on `feat/axes-agent-v2`_
> - **Web Deploy Status (Safe Staged Preview Live):**
>   - Built via `npx opennextjs-cloudflare build` (`24896.50 KiB` total / `4801.59 KiB` gzipped, startup `12 ms`).
>   - Uploaded to Cloudflare Workers as staged preview Version `38036a50-b7ea-42c8-9ba4-f3bbf0e80c14` at `https://38036a50-axes-hub.help-zyd.workers.dev` (verified HTTP `200` on `/login`, fail-closed `401` on `/api/agent/runs`).
>   - **Production Cutover Held Safely:** Live `axeshub.zainaxes.com` was intentionally left undisturbed until `supabase/migrations/065_axes_agent_v2.sql` is applied on Supabase (since `SUPABASE_ACCESS_TOKEN` / `DATABASE_URL` is absent locally, and probing `qdfresnjlausbeqsjyez.supabase.co` showed `404 PGRST205` for `agent_threads`, `agent_approvals`, `agent_audit_logs`, `agent_jobs`).
> - **Android App & Mobile Remote Sync Status:**
>   - Synced `mobile/src/api/client.ts`, `mobile/src/app/agent.tsx`, `mobile/src/app/clair.tsx`, `mobile/src/app/(tabs)/index.tsx`, `mobile/src/app/(tabs)/more.tsx` to Axes Agent V2 contracts (HITL Approve/Reject, 1-tap Undo, telemetry, zero Sparkles/indigo).
>   - Verified `(cd mobile && npm run typecheck && npm test)` (`4/4` pass), `npm run mobile:sync` (`cap sync android`), `(cd android && ./gradlew assembleDebug)` (`6.3M` APK), `npm run mobile:apk` (`5.0M` release APK check), and `(cd mobile/android && ./gradlew assembleDebug)` (`99M` APK, `590` tasks succeeded).
>   - Did NOT run `npm run deploy:ota` (R2 `updates/mobile-config.json` bump) or `eas update` (`EXPO_PUBLIC_EAS_PROJECT_ID` unset) so live mobile OTA stays aligned until production web + SQL migration promote together.
> - **Exact Manual Cutover Steps (Run in Order):**
>   1. Apply `supabase/migrations/065_axes_agent_v2.sql` in the Supabase SQL Editor (or run `supabase db push` with your access token).
>   2. Promote live Cloudflare production (`axeshub.zainaxes.com`): `npx wrangler versions deploy 38036a50-b7ea-42c8-9ba4-f3bbf0e80c14` (or `npm run deploy:cf`).
>   3. Optional Android R2 OTA rollout (only after building fresh release APK on main): `npm run mobile:apk && npm run deploy:ota`.
>   4. Merge `feat/axes-agent-v2` into `main` cleanly after verifying `/dashboard/agent` and `/dashboard/clair` live.

---

## Current Phase Status

| Phase | Title | Status | Commit | Verification |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 0** | Codebase Audit & Implementation Plan | **DONE** | `02043f3` | `npx tsc --noEmit` (0), mobile checks (4/4), `npm run build` (0), `wrangler whoami` (ok) |
| **Phase 1** | Security, DB Schema & Typed Tool Registry | **DONE** | `a1f25a3` | `tsc` (0), `eslint src/lib/agent` (0), `phase1-security-registry.test.ts` (5/5), `npm run build` (0) |
| **Phase 2** | Token-Efficient Orchestrator, Router & Compaction | **DONE** | `737032e` | `tsc` (0), `eslint src/lib/agent` (0), Phase 1+2 tests (10/10), `npm run build` (0) |
| **Phase 3** | Typed SSE Streaming, Resumability & HITL State Machine | **DONE** | `5fbbd7a` | `tsc` (0), `eslint` (0 errors, 0 warnings), Phase 1+2+3 tests (15/15), `npm run build` (0) |
| **Phase 4** | Billion-Dollar SaaS Chat UI & Generative Components | **DONE** | `98125fc` | `tsc` (0), `eslint` (0 errors on agent/nav/pages), Phase 1–4 tests (16/16), `npm run build` (0) |
| **Phase 5** | Founder "Another Me" Executive Suite, Memory & Background Jobs | **DONE** | `2005c46` | `tsc` (0), `eslint` (0 errors, 0 warnings), Phase 1–5 tests (19/19), `npm run build` (0) |
| **Phase 6** | Adversarial Hardening & Full Spec Audit | **DONE** | `537cb33` | `tsc` (0), `eslint` (0 errors, 0 warnings), 8 test suites (29/29), `npm run build` (0), Playwright E2E (10/10 + Chromium 0 errors) |
| **Phase 7** | Web App & Android Remote Sync + Push | **DONE** | _Phase 7 commit_ | `tsc` (0), `mobile` TS + tests (4/4), 8 web/agent test suites (29/29), `opennextjs-cloudflare build`, CF Preview `200`, Capacitor + Expo Android builds |

---

## Phase 0: Comprehensive Codebase Audit

### 1. Stack & Runtime Architecture
- **Web Framework:** Next.js `16.4.6` (App Router, Turbopack, `output: "standalone"`), React `19.2.8`, TypeScript `5.9.3`, Tailwind CSS `v4` (`src/app/globals.css` + `src/components/shopify-core-upgrade/tokens.css`).
- **Edge Deployment Target:** Cloudflare Workers via `@opennextjs/cloudflare` (`1.20.16`) and `wrangler` (`4.160.1`) configured in `wrangler.jsonc` (`compatibility_flags: ["nodejs_compat", "global_fetch_strictly_public"]`, custom domain `axeshub.zainaxes.com`, `upload_source_maps: false` to stay under the 60 MiB Worker limit).
- **Database & Auth:** Supabase (`@supabase/supabase-js` `2.116.0`, `@supabase/ssr` `0.12.7`). Server auth via cookies (`src/lib/supabase/server.ts`, `src/proxy.ts`) and Bearer JWT (`src/lib/mobile/auth.ts`). Admin bypass client (`createAdminClient()` in `src/lib/supabase/admin.ts`) falls back to `createMockSupabaseClient()` only in `NODE_ENV=test`.
- **AI SDKs Installed:** `ai` (`7.0.176`), `@ai-sdk/google`, `@ai-sdk/openai`, `@ai-sdk/anthropic`, `@ai-sdk/groq`, `@google/genai` (`3.6.1`), `zod` (`4.6.7`), `fast-json-patch` (`3.1.1`), `sanitize-html` (`2.18.1`).
- **Legacy Agent Infrastructure to Replace / Consolidate:**
  1. **CopilotKit Sidekick (`src/app/api/copilotkit/route.ts`, `src/components/sidekick/*`, `src/lib/sidekick/*`):** Uses `@copilotkit/react-core` / `@copilotkit/react-ui` / `@copilotkit/runtime`. Sends all 29 tools upfront, logs CopilotKit telemetry/403 thread warnings during build, lacks JIT tool discovery, lacks prompt-cache prefix stability, lacks context compaction/tool-result clearing, lacks durable `AWAITING_APPROVAL` DB state + replayable SSE + before/after rollback snapshots, and relies on browser `localStorage` (`axeshub_sidekick_byok_v1`) + `x-ai-key` headers for BYOK keys.
  2. **Clair Founder Assistant (`src/app/api/clair/*`, `src/lib/clair/*`, `src/components/clair/ClairChat.tsx`, `src/app/dashboard/clair/page.tsx`):** Separate non-streaming endpoint using `ai.interactions.create` + `GEMINI_MODEL`. Contains explicit AI-slop styling violating Section 6.1 (indigo/violet/fuchsia neon gradients, `Sparkles` icons in `ClairChat.tsx`, `navigation.tsx`, `ByokSettingsPanel.tsx`, `mobile/src/app/agent.tsx`, `mobile/src/app/clair.tsx`). Also `src/app/dashboard/layout.tsx` omitted passing `userEmail` to `<Sidebar>` and `<MobileNav>`, hiding the Founder link in web nav.
  3. **Missing Mobile Agent Endpoint:** `mobile/src/api/client.ts` calls `/api/mobile/v1/agent`, which currently does not exist on the server (`src/app/api/mobile/v1/` has analytics, apps, categories, context, customers, marketing, operations, orders, products, settings — no `agent`).
  4. **Storefront Architecture:** Public storefronts consume `/api/public/[store]/*` and `/api/storefront/*` (using `zd_customer_session` cookie or Bearer token via `src/lib/customer-accounts/service.ts`), with `sanitizePublicThemeConfig` in `src/lib/security/public-sanitizer.ts` stripping private agent/key blobs from `stores.theme_config`.

### 2. Security, RBAC & Schema Conflicts Found
1. **Credential Vault Schema Drift (CRITICAL FIX NEEDED IN PHASE 1):**
   - `supabase/migrations/033_agent_runtime_v2.sql` created `public.agent_provider_credentials` with columns `encrypted_key`, `iv`, `auth_tag`, `is_revoked`, and `provider_id CHECK (provider_id IN ('gemini', 'openai', 'anthropic', 'openrouter', 'custom'))`.
   - `src/lib/security/vault.ts` writes `encrypted_api_key`, `revoked_at`, and uses provider IDs `google`, `groq`, etc.
   - **Resolution:** Migration `065_axes_agent_v2.sql` will reconcile `agent_provider_credentials` columns (`encrypted_api_key`, `revoked_at`, nullable legacy `encrypted_key`/`iv`/`auth_tag`, expanded `provider_id` check for `google`, `gemini`, `openai`, `anthropic`, `groq`, `openrouter`, `custom`), and `src/lib/agent/security/vault.ts` will be the single source of truth for encrypted BYOK storage (AES-256-GCM using `AXES_VAULT_SECRET`, never returned to browser).
2. **Client-Side BYOK Key Storage:**
   - Currently `src/lib/sidekick/byok.ts` persists API keys in `localStorage` and sends `x-ai-key` on every request.
   - **Resolution:** Phase 1 moves BYOK keys into `AgentCredentialVault` via `/api/agent/credentials` (`PUT`/`GET`/`DELETE`), returning only masked hints (`keyHint`, `hasKeyConfigured`), and decrypting keys strictly inside the server-side execution worker. Any legacy browser key is migrated once to the vault on settings save and scrubbed from `localStorage`.
3. **Dual-Mode Role Gate:**
   - `src/lib/current-store.ts` (`isSuperAdminEmail` checking `SUPERADMIN_EMAILS`) and `src/lib/clair/auth.ts` (`CLAIR_OWNER_EMAIL`) use separate allowlists.
   - **Resolution:** Unify server-side role resolution in `src/lib/agent/auth/rbac.ts` supporting:
     - `PUBLIC_SHOPPER`: anonymous or customer-authenticated (`zd_customer_session` / Bearer) scoped strictly to resolved `storeId` from slug.
     - `PUBLIC_MERCHANT`: authenticated merchant owner or active `store_staff` via `authorizePermission()` (`src/lib/settings/rbac.ts`), strictly scoped to `session.storeId`.
     - `FOUNDER_OWNER`: verified server-side email against combined `FOUNDER_OWNER_EMAILS` / `CLAIR_OWNER_EMAIL` / `SUPERADMIN_EMAILS` + optional MFA/AAL/signed founder token assertion; Founder tools are never registered or discoverable for non-founder sessions.
4. **Database Tables Required by Spec vs Existing Migrations:**
   - Existing (`032`, `033`, `035`, `038`): `axes_agent_conversations`, `axes_agent_messages`, `axes_agent_customizations`, `axes_agent_automations`, `axes_agent_notifications`, `axes_agent_message_queue`, `agent_provider_credentials`, `agent_runs`, `agent_run_events`, `agent_usage_ledger`, `agent_store_profiles`, `agent_memories`.
   - Missing / Need Upgrade in `065_axes_agent_v2.sql`: `agent_threads`, `agent_messages`, `agent_approvals`, `agent_audit_logs`, `agent_jobs`, plus `agent_runs` columns (`thread_id`, `role_mode`, `model_tier`, `state_snapshot`, `compaction_state`, `circuit_breaker_state`, `token_usage`, `AWAITING_APPROVAL` status) and `agent_memories` nullable `store_id` + `founder`/`playbook` scopes.
5. **No Paid Cloudflare KV/Redis Binding:**
   - `open-next.config.ts` intentionally avoids paid KV bindings. Transport resumability (`runId` + `afterSeq`) will therefore use persistent `agent_run_events` in Supabase + an in-memory per-isolate hot ring buffer (plus optional KV/Redis adapter if configured).

### 3. Android, Mobile & CI/CD Audit
- **Dual Mobile Surfaces in Repo:**
  1. **Capacitor Android Wrapper (`capacitor.config.ts`, `android/`):** Points `server.url` to `https://axeshub.zainaxes.com/dashboard` with `public/mobile-shell/offline.html`, Firebase SDKs (`google-services.json` absent locally), `android/keystore.properties` present, `npm run mobile:sync` (`cap sync android`), `scripts/deploy-ota.js` (uploads APK + `updates/mobile-config.json` to Cloudflare R2 `zainaxes-media`).
  2. **Expo / React Native Native App (`mobile/`):** Expo 58 + Expo Router (`mobile/src/app/agent.tsx`, `mobile/src/app/clair.tsx`, `mobile/src/api/client.ts`, `mobile/src/config/updates.ts`, `mobile/eas.json`, `mobile/android/keystore.properties` present, `EXPO_PUBLIC_EAS_PROJECT_ID` unset).
- **CI/CD & Auth Tooling Status:**
  - `.github/workflows/build-apps.yml` runs `npm run build` + `cap sync android` + `./gradlew assembleDebug`.
  - `wrangler` CLI is authenticated (`Help.zyd@gmail.com's Account`), `R2_*` and `CLOUDFLARE_*` env vars are present in `.env*`.
  - `SUPABASE_ACCESS_TOKEN` / `DATABASE_URL` is **not** in env (flagging: SQL migration `065_axes_agent_v2.sql` must be applied in Supabase SQL Editor if automated DB push credentials aren't present; runtime will also gracefully handle/report migration requirements).
  - `npx tsc --noEmit` passes (`0` errors). `npm run build` passes (`0` errors). `mobile` `typecheck` & `test` pass (`4/4`).
  - **Lint Baseline Note:** Root `npm run lint` (`eslint` with no path filter) currently exits `1` due to 1,287 pre-existing errors in `android/app/build/**`, `public/6a87100...`, `companion/**`, and legacy `src/` files (`@typescript-eslint/no-explicit-any`). Therefore, every phase gate will enforce **0 errors / 0 warnings** via `npx eslint` on ALL newly created and modified files (and clean targeted checks), without weakening repo rules.

---

## File-by-File Implementation Plan (Phases 1–7)

### Phase 1: Security, DB Schema & Typed Tool Registry
- `supabase/migrations/065_axes_agent_v2.sql` — Create `agent_threads`, `agent_messages`, `agent_approvals`, `agent_audit_logs`, `agent_jobs`; upgrade `agent_runs`, `agent_memories`, `agent_provider_credentials` with strict RLS & indexes.
- `src/lib/agent/types.ts` — Core types (`AgentRoleMode`, `RiskTier`, `ModelTier`, `ToolContext`, `AgentToolDefinition`, `RunStatus`, `TypedStreamEvent`, `DryRunDiff`, `RollbackSnapshot`).
- `src/lib/agent/auth/rbac.ts` — Server-side Dual-Mode RBAC (`resolveAgentIdentity`: `PUBLIC_SHOPPER`, `PUBLIC_MERCHANT`, `FOUNDER_OWNER`), `assertStoreIsolation`, `authorizeToolExecution`, `wrapUntrustedData`, `redactSecrets`.
- `src/lib/agent/security/vault.ts` — Unified AES-256-GCM BYOK Credential Vault aligned with reconciled `agent_provider_credentials` schema (server-only decryption, masked hints only).
- `src/lib/agent/tools/registry.ts` — Zod-validated `ToolRegistry` enforcing static `riskTier` (`0|1|2|3`), `allowedModes`, `idempotencyKey`, RBAC pre-filtering, and `discover_tools` meta-tool.
- `src/lib/agent/tools/packs/core.ts` — Always-loaded meta/core tools (`discover_tools`, `ask_clarification`, `recall_memory`, `save_memory`, `get_active_context`).
- `src/lib/agent/tools/packs/shopper.ts` — Mode A1 tools (storefront catalog search, variant/stock check via `inventory_reservations`, cart/shipping estimator, authenticated customer order tracking).
- `src/lib/agent/tools/packs/catalog.ts` — Products CRUD, variants, atomic stock adjustment, categories/collections, bulk dry-run diff + Tier 1 rollback snapshots.
- `src/lib/agent/tools/packs/orders-cod.ts` — Orders search/detail, fulfillment, COD risk/fraud analysis, returns, reviews, Tier 2 cancel/refund dry-run.
- `src/lib/agent/tools/packs/discounts.ts` — Discounts & coupons CRUD + Tier 2 delete dry-run.
- `src/lib/agent/tools/packs/theme-engine.ts` — `theme_files` & `builder_pages` VFS inspect, draft edit with Tier 1 snapshot, Tier 2 publish diff.
- `src/lib/agent/tools/packs/seo-geo.ts` — `seo_metadata`, `seo_redirects`, `stores` SEO, JSON-LD audit, `llms.txt` / `robots.txt` / `sitemap.xml` diagnostics & config.
- `src/lib/agent/tools/packs/analytics.ts` — Server-side aggregated revenue/order/SKU/customer KPIs.
- `src/lib/agent/tools/packs/founder-ops.ts` — `FOUNDER_OWNER` only: cross-store inspect, `store_errors` triage, global COD fraud sweeps, platform health digest, mobile remote config, Tier 3 destructive store/config gates.
- `src/lib/agent/tools/packs/automations.ts` — Playbooks/SOPs & background job creation tools.
- `src/lib/agent/__tests__/phase1-security-registry.test.ts` — Unit tests for RBAC isolation, Founder tool invisibility, tenant spoofing rejection, Zod strictness, vault encryption, and `discover_tools`.

### Phase 2: Token-Efficient Orchestrator, Router & Compaction
- `src/lib/agent/providers/catalog.ts` — Provider/model tier mappings (`tier1` fast vs `tier2` frontier for `google`, `openai`, `anthropic`, `groq`, `openrouter`, `custom`) + pricing table for cost telemetry.
- `src/lib/agent/providers/adapter.ts` — Unified streaming/non-streaming BYOK adapter resolving decrypted Vault keys (and platform key only when explicitly authorized), extracting exact token/cache/latency metrics.
- `src/lib/agent/orchestrator/router.ts` — 3-Tier Router: Tier 0 deterministic slash/action fast-path (`0` LLM tokens, `<50ms`), Tier 1 fast model, Tier 2 frontier model.
- `src/lib/agent/context/prompt-builder.ts` — Immutable cache-friendly system prompt prefix (hash-verifiable static core + `<=12` core tools + JIT domain pack & instructions + trailing dynamic per-turn context).
- `src/lib/agent/tools/packs/batch-aggregators.ts` — Server-side batch tools (`analyze_orders_batch`, `bulk_validate_products`, `audit_cod_risk_batch`, `platform_health_digest`) with server-side filters, field projections, and `limit <= 20`.
- `src/lib/agent/context/compactor.ts` — Tool-result clearing (>3 turns old replaced with 1-line summary pointer) + rolling compaction into `<session_state>` above 60% of 24k budget.
- `src/lib/agent/orchestrator/circuit-breaker.ts` — `maxStepsPerTurn` (`8` Public, `20` Founder), duplicate tool-call loop detector (`2x` identical call), token/cost guard.
- `src/lib/agent/orchestrator/engine.ts` — Observe → Plan → Narrate → Act/Pause → Verify loop with intelligent talk-back and `ClarificationChips`.
- `src/lib/agent/__tests__/phase2-orchestrator-compaction.test.ts` — Tests for Tier 0 fast-path, Tier 1/2 routing, static prefix byte-stability hash, tool-result clearing, rolling compaction, duplicate loop circuit breaker, and server-side batch aggregation.

### Phase 3: Typed Event Streaming, Resumability & HITL State Machine
- `src/lib/agent/events/types.ts` — Discriminated union for `run.started`, `status.step`, `text.delta`, `tool.call`, `tool.result`, `approval.required`, `run.metrics`, `run.completed`, `run.paused`, `run.error`.
- `src/lib/agent/events/stream-bus.ts` — Persistent Supabase `agent_run_events` + in-memory ring-buffer replay (`afterSeq` / `Last-Event-ID`), SSE formatter, active `AbortController` registry.
- `src/lib/agent/hitl/approval-manager.ts` — Persistent `AWAITING_APPROVAL` pause/resume, frozen `args_json` execution on `/approve`, Tier 3 typed confirmation token check, idempotency enforcement, `before/after` audit snapshots & `/undo` rollback engine.
- `src/app/api/agent/runs/route.ts` — `POST` start run (SSE stream or JSON).
- `src/app/api/agent/runs/[runId]/route.ts` — `GET` run state, steps, approvals, metrics.
- `src/app/api/agent/runs/[runId]/events/route.ts` — `GET` reconnectable SSE stream replay.
- `src/app/api/agent/runs/[runId]/cancel/route.ts` — `POST` mid-run abort.
- `src/app/api/agent/runs/[runId]/approve/route.ts` — `POST` approve frozen payload & resume run.
- `src/app/api/agent/runs/[runId]/reject/route.ts` — `POST` reject pending approval & resume/complete cleanly.
- `src/app/api/agent/audit/[auditId]/undo/route.ts` — `POST` 1-click Tier 1/2 rollback.
- `src/app/api/agent/audit/route.ts` — `GET` filterable immutable audit log + pending approvals queue.
- `src/app/api/agent/threads/route.ts` & `src/app/api/agent/threads/[threadId]/route.ts` — Persistent thread CRUD.
- `src/app/api/agent/credentials/route.ts` — Encrypted BYOK Vault CRUD (masked hints only).
- `src/app/api/agent/mentions/route.ts` — Debounced `@` entity lookup across products, orders, categories, customers, and (for Founder) stores.
- `src/app/api/agent/upload/route.ts` & `src/app/api/agent/transcribe/route.ts` — Multimodal image/CSV/JSON upload & voice transcription.
- `src/app/api/agent/public/[storeSlug]/runs/route.ts` — Mode A1 Storefront Shopper Concierge endpoint.
- `src/app/api/mobile/v1/agent/route.ts` & `src/app/api/clair/chat/route.ts` — Unified delegation to Axes Agent V2 engine.
- `src/lib/agent/__tests__/phase3-streaming-hitl.test.ts` — Integration tests for SSE event replay, Tier 1 `/undo` snapshot restoration, Tier 2 frozen-payload `/approve`, Tier 3 typed confirmation gate, `/reject`, and mid-run abort.

### Phase 4: Billion-Dollar SaaS Chat UI & Generative Components
- `src/components/agent/icons/AxesMark.tsx` — Custom geometric SVG icons (`1.5px` stroke, ZERO Sparkles, ZERO robots, ZERO emojis).
- `src/components/agent/AgentProvider.tsx` — Unified client state, stream manager, reconnect replay, abort/steer, docked/launcher/workspace toggles, and encrypted BYOK status sync (replacing CopilotKit).
- `src/components/agent/AgentCommandLauncher.tsx` — Upgraded `Cmd/Ctrl+K` floating command bar (navigation, `/` quick commands, recent threads, instant promote to panel or workspace).
- `src/components/agent/AgentSidePanel.tsx` — Resizable (`380px–560px`) docked right panel with route/entity context pill & mobile bottom-sheet drawer.
- `src/components/agent/AgentWorkspace.tsx` & `src/app/dashboard/agent/page.tsx` — Full-screen 3-pane Command Center (left thread/queue/audit rail `260px` + center stream `max-w-3xl` + right Live Artifact & Preview Canvas).
- `src/components/agent/cards/` — `ExecutionTrace.tsx`, `ApprovalCard.tsx`, `ActionResultCard.tsx`, `DataCard.tsx`, `ThemePreviewCard.tsx`, `ClarificationChips.tsx`, `TelemetryFooter.tsx`.
- `src/components/agent/AgentComposer.tsx` — Auto-growing composer with `/` slash menu, `@` mention picker, multimodal drag-drop/paste, voice dictation waveform, Stop/Steer controls, keyboard navigation (`Cmd+Enter`, `Esc`, `↑`).
- `src/components/agent/AgentEmptyState.tsx` — Dynamic live-state starter cards.
- `src/components/agent/AgentByokSettingsPanel.tsx` — Encrypted Vault BYOK settings UI (replaces `ByokSettingsPanel.tsx` localStorage key retention).
- `src/components/agent/StorefrontConciergeWidget.tsx` — Clean embeddable Mode A1 storefront concierge drawer.
- Updates to `src/app/dashboard/layout.tsx`, `src/components/navigation.tsx`, `src/components/global-command-palette.tsx`, `src/app/dashboard/clair/page.tsx`, `src/components/clair/ClairChat.tsx`, `src/app/dashboard/settings/ai/page.tsx`, `src/app/globals.css` — Remove CopilotKit, remove all `Sparkles` & neon gradients, wire `userEmail` cleanly, surface unified Axes Agent & Founder Console.

### Phase 5: Founder "Another Me" Executive Suite, Memory & Background Jobs
- `src/lib/agent/founder/memory-service.ts` — Persistent Founder Memory & Playbooks CRUD (`/briefing`, `/cod-sweep`, `/store-audit`, `/launch-check`) in `agent_memories` & `axes_agent_customizations`, JIT injection.
- `src/lib/agent/founder/starter-cards.ts` — Proactive live-data briefing & anomaly cards (`GET /api/agent/starters`).
- `src/lib/agent/jobs/queue.ts` — Durable background & scheduled job runner (`agent_jobs` + `axes_agent_notifications`).
- `src/app/api/agent/memories/route.ts`, `src/app/api/agent/jobs/route.ts`, `src/app/api/agent/starters/route.ts`, `src/app/api/cron/agent-jobs/route.ts`.
- `src/components/agent/ApprovalAuditDrawer.tsx` & `src/components/agent/FounderPlaybooksPanel.tsx` — First-class Approval Queue, Background Jobs monitor, Playbooks manager, and immutable Audit Trail UI.

### Phase 6: Adversarial Hardening & Full Spec Audit
- `src/lib/agent/__tests__/phase6-adversarial.test.ts` — Prompt injection quarantine tests, cross-tenant `storeId` spoofing tests, `PUBLIC_SHOPPER`/`PUBLIC_MERCHANT` privilege escalation attempts against Founder tools, arg tampering on `/approve`, secret redaction verification, cache prefix & token telemetry tests.
- Playwright E2E UI & State verification (`scripts/verify-agent-ui.mjs`) — Verifies zero emojis/Sparkles/Bot/neon gradients, `Cmd+K` launcher, side-panel, split-pane workspace, streaming render, approval flow, undo flow, mobile bottom-sheet.
- Full diff audit against `SPEC_AXES_AGENT.md` (zero `TODO`s, zero mock stubs, zero dead code).

### Phase 7: Web App & Android Remote Sync + Push
- Web Production Build (`npm run build` + `opennextjs-cloudflare build`), push branch `feat/axes-agent-v2` to `origin`, deploy via `npm run deploy:cf` (Wrangler authenticated), and verify HTTP 200 health on `https://axeshub.zainaxes.com`.
- Android Sync & Build:
  - Update `mobile/src/api/client.ts`, `mobile/src/api/types.ts`, `mobile/src/app/agent.tsx`, `mobile/src/app/clair.tsx`, `mobile/src/app/(tabs)/index.tsx`, `mobile/src/app/(tabs)/more.tsx` to match Axes Agent V2 endpoints, SSE/structured cards, Approval/Undo flows, and zero-Sparkles Polaris design.
  - Run `mobile` `npm run typecheck`, `npm test`, and `(cd mobile/android && ./gradlew assembleDebug)`.
  - Run `npm run mobile:sync` (`cap sync android`) and `(cd android && ./gradlew assembleDebug)` / release build verification; update `updates/mobile-config.json` via R2 if APK/config updated, or document exact 1-command deploy steps if any store/EAS secret is absent.

---

## Baseline Verification Evidence (Phase 0)
- `git status`: Clean working tree on new branch `feat/axes-agent-v2` (branched from `main` @ `7bd5b31`).
- `npx tsc --noEmit`: Exited `0` (0 errors).
- `node scripts/run-test.js src/lib/sidekick/__tests__/execution-policy.test.ts`: Exited `0` (4/4 pass).
- `node scripts/run-test.js src/lib/mobile/__tests__/remote-config.test.ts`: Exited `0` (1/1 pass).
- `cd mobile && npm run typecheck && npm test`: Exited `0` (4/4 pass).
- `npm run build`: Exited `0` (Next.js `16.4.6` production build compiled cleanly).
- `npx wrangler whoami`: Authenticated (`Help.zyd@gmail.com's Account`).
- `npm run lint`: Exited `1` on pre-existing repo files (`android/app/build/**`, `public/6a87100...`, `companion/**`, legacy `any` usage); `npx eslint src/lib/sidekick/execution-policy.ts` exited `0`.


---

## Phase 1 Execution Log — Security, DB Schema & Typed Tool Registry
- **Files Created:**
  - `supabase/migrations/065_axes_agent_v2.sql`
  - `src/lib/agent/types.ts`
  - `src/lib/agent/auth/rbac.ts`
  - `src/lib/agent/security/vault.ts`
  - `src/lib/agent/tools/registry.ts`
  - `src/lib/agent/tools/index.ts`
  - `src/lib/agent/tools/packs/{core,shopper,catalog,orders-cod,discounts,theme-engine,seo-geo,analytics,founder-ops,automations}.ts`
  - `src/lib/agent/__tests__/phase1-security-registry.test.ts`
- **Verification Gate Results:**
  - `npx tsc --noEmit`: Exited `0`
  - `npx eslint src/lib/agent`: Exited `0` (0 errors, 0 warnings)
  - `node scripts/run-test.js src/lib/agent/__tests__/phase1-security-registry.test.ts`: Exited `0` (5/5 tests passed)
  - `npm run build`: Exited `0`
- **Note for Supabase Deployment:** Apply `supabase/migrations/065_axes_agent_v2.sql` via Supabase SQL Editor (since `SUPABASE_ACCESS_TOKEN` / `DATABASE_URL` is not present in local `.env`).


---

## Phase 2 Execution Log — Token-Efficient Orchestrator, Router & Compaction
- **Files Created / Updated:**
  - `src/lib/agent/providers/catalog.ts`
  - `src/lib/agent/providers/adapter.ts`
  - `src/lib/agent/context/prompt-builder.ts`
  - `src/lib/agent/context/compactor.ts`
  - `src/lib/agent/tools/packs/batch-aggregators.ts`
  - `src/lib/agent/tools/index.ts`
  - `src/lib/agent/orchestrator/router.ts`
  - `src/lib/agent/orchestrator/circuit-breaker.ts`
  - `src/lib/agent/orchestrator/engine.ts`
  - `src/lib/agent/auth/rbac.ts`, `src/lib/agent/types.ts`, `src/lib/agent/tools/registry.ts`, `src/lib/supabase/mock.ts`
  - `src/lib/agent/__tests__/phase2-orchestrator-compaction.test.ts`
- **Verification Gate Results:**
  - `npx tsc --noEmit`: Exited `0`
  - `npx eslint src/lib/agent`: Exited `0` (0 errors, 0 warnings)
  - `node scripts/run-test.js src/lib/agent/__tests__/phase1-security-registry.test.ts`: Exited `0` (5/5 pass)
  - `node scripts/run-test.js src/lib/agent/__tests__/phase2-orchestrator-compaction.test.ts`: Exited `0` (5/5 pass)
  - `npm run build`: Exited `0`

---

## Phase 3 Execution Log — Typed SSE Streaming, Resumability & HITL State Machine
- **Files Created / Updated:**
  - `src/lib/agent/events/stream-bus.ts` — Durable Supabase `agent_run_events` persistence + in-memory ring-buffer + cross-isolate polling reconnect via `afterSeq` / `Last-Event-ID` + active `AbortController` map
  - `src/lib/agent/hitl/approval-manager.ts` — Atomic `AWAITING_APPROVAL` claim, frozen `args_json` deterministic execution, Tier 3 typed confirmation gate, `/reject` handler, `/undo` rollback restoration, and resumed assistant message persistence
  - `src/lib/agent/hitl/slash-commands.ts` — Zero-token inline HITL slash commands (`/approve`, `/reject`, `/undo`)
  - `src/lib/agent/runtime/run-service.ts` — Thread hydration, memory injection, run tracking, message & usage ledger persistence
  - `src/lib/agent/http/responses.ts`, `src/lib/agent/http/run-stream-handler.ts`, `src/lib/agent/http/transcribe-helper.ts`
  - `src/lib/agent/orchestrator/engine.ts` — Clean `AbortError` -> `CANCELLED` status handling
  - API routes under `src/app/api/agent/`: `runs/route.ts`, `runs/[runId]/route.ts`, `runs/[runId]/events/route.ts`, `runs/[runId]/cancel/route.ts`, `runs/[runId]/approve/route.ts`, `runs/[runId]/reject/route.ts`, `audit/route.ts`, `audit/[auditId]/undo/route.ts`, `threads/route.ts`, `threads/[threadId]/route.ts`, `credentials/route.ts`, `mentions/route.ts`, `upload/route.ts`, `transcribe/route.ts`, `public/[storeSlug]/runs/route.ts`
  - `src/app/api/mobile/v1/agent/route.ts` & updated `src/app/api/clair/chat/route.ts`
  - `src/lib/agent/__tests__/phase3-streaming-hitl.test.ts`
- **Verification Gate Results:**
  - `npx tsc --noEmit`: Exited `0`
  - `npx eslint src/lib/agent src/app/api/agent src/app/api/mobile/v1/agent src/app/api/clair/chat`: Exited `0` (0 errors, 0 warnings)
  - `node scripts/run-test.js src/lib/agent/__tests__/phase1-security-registry.test.ts`: Exited `0` (5/5 pass)
  - `node scripts/run-test.js src/lib/agent/__tests__/phase2-orchestrator-compaction.test.ts`: Exited `0` (5/5 pass)
  - `node scripts/run-test.js src/lib/agent/__tests__/phase3-streaming-hitl.test.ts`: Exited `0` (5/5 pass)
  - `npm run build`: Exited `0` (all `/api/agent/**`, `/api/mobile/v1/agent`, `/api/clair/chat` compiled)

---

## Phase 4 Execution Log — SaaS Chat UI & Generative Components
- **Files Created / Updated:**
  - `src/components/agent/icons/AxesMark.tsx` — Custom geometric 1.5px monochrome vector icons (zero sparkles/robots/emojis)
  - `src/components/agent/client-types.ts` & `src/components/agent/AgentProvider.tsx` — Unified SSE stream consumer + auto-reconnect replay (`afterSeq`), one-time legacy localStorage BYOK migration & wipe, `useAgentPageContext`, and global `Cmd+K`/`Cmd+J`/`Esc` bindings
  - Generative cards in `src/components/agent/cards/`: `ExecutionTrace.tsx`, `ApprovalCard.tsx` (`Cmd+Enter` & Tier 3 typed confirmation), `ActionResultCard.tsx` (with 1-click Undo), `DataCard.tsx` (sortable, searchable, CSV export, Canvas expand), `ThemePreviewCard.tsx` (sandboxed iframe Desktop/Mobile viewport toggle), `ClarificationChips.tsx`, `TelemetryFooter.tsx` (`tabular-nums` cache hit % + cost)
  - `src/components/agent/AgentMessageList.tsx`, `src/components/agent/AgentEmptyState.tsx`, `src/components/agent/AgentComposer.tsx` (`/` slash commands, `@` debounced mentions, drag-drop/paste/upload, voice waveform, Stop/Steer, `↑` draft restore)
  - `src/components/agent/AgentCommandLauncher.tsx` (`Cmd+K`), `src/components/agent/AgentSidePanel.tsx` (380–560px resizable right drawer + mobile bottom sheet), `src/components/agent/AgentWorkspace.tsx` (full-screen 3-pane split workspace + Live Canvas)
  - `src/components/agent/AgentByokSettingsPanel.tsx` & `src/components/agent/StorefrontConciergeWidget.tsx`
  - `src/components/agent/DashboardMainShell.tsx`
  - New pages: `src/app/dashboard/agent/page.tsx`, `src/app/concierge/[storeSlug]/page.tsx`
  - Refactored: `src/app/dashboard/layout.tsx`, `src/components/navigation.tsx`, `src/components/clair/ClairChat.tsx`, `src/app/dashboard/clair/page.tsx`, `src/app/dashboard/settings/ai/page.tsx`, `src/components/sidekick/ByokSettingsPanel.tsx`, `src/app/globals.css`, plus replaced `useCopilotReadable` in `order-detail-view.tsx`, `analytics-client.tsx`, `discounts-client.tsx`, `ProductControlPane.tsx`
  - `src/lib/agent/__tests__/phase4-ui-audit.test.ts`
- **Verification Gate Results:**
  - `npx tsc --noEmit`: Exited `0`
  - `npx eslint src/components/agent src/components/clair/ClairChat.tsx src/components/navigation.tsx src/components/sidekick/ByokSettingsPanel.tsx src/app/dashboard/agent src/app/dashboard/clair src/app/dashboard/settings/ai src/app/concierge src/lib/agent`: Exited `0` (0 errors)
  - Phase 1–4 tests: Exited `0` (16/16 pass)
  - `npm run build`: Exited `0` (`/dashboard/agent`, `/dashboard/clair`, `/dashboard/settings/ai`, `/concierge/[storeSlug]` compiled)

---

## Phase 5 Execution Log — Founder Memory, Playbooks, Starters & Background Jobs
- **Files Created / Updated:**
  - `src/lib/agent/orchestrator/router.ts` — Expanded Tier 0 deterministic command routing for `/digest`, `/cod-risk`, `/top-products`, `/store-audit`, `/launch-check`
  - `src/lib/agent/founder/memory-service.ts` — Persistent Memory & Playbook rules service (`BUILTIN_FOUNDER_PLAYBOOKS`, `BUILTIN_MERCHANT_PLAYBOOKS`, CRUD with role/tenant guards)
  - `src/lib/agent/founder/starter-cards.ts` — Dynamic telemetry-driven proactive starter cards generator scoped by `FOUNDER_OWNER` / `PUBLIC_MERCHANT` / `PUBLIC_SHOPPER`
  - `src/lib/agent/jobs/queue.ts` — Durable `agent_jobs` queue with recurring schedule advancement, HITL approval pause notifications, and creator privilege re-verification
  - `src/lib/agent/runtime/run-service.ts` — Custom `/` Playbook trigger resolution before Tier 0/1/2 routing
  - API routes: `src/app/api/agent/memories/route.ts`, `src/app/api/agent/jobs/route.ts`, `src/app/api/agent/starters/route.ts`, `src/app/api/cron/agent-jobs/route.ts`
  - UI components: `src/components/agent/ApprovalAuditDrawer.tsx`, `src/components/agent/FounderPlaybooksPanel.tsx`, updated `src/components/agent/AgentEmptyState.tsx`, `src/components/agent/AgentWorkspace.tsx`, `src/components/agent/AgentSidePanel.tsx`
  - `src/lib/agent/__tests__/phase5-founder-jobs.test.ts`
- **Verification Gate Results:**
  - `npx tsc --noEmit`: Exited `0`
  - `npx eslint src/lib/agent src/components/agent src/app/api/agent src/app/api/cron/agent-jobs`: Exited `0` (0 errors, 0 warnings)
  - Phase 1–5 tests: Exited `0` (19/19 pass)
  - `npm run build`: Exited `0` (`/api/agent/memories`, `/api/agent/jobs`, `/api/agent/starters`, `/api/cron/agent-jobs` compiled)

---

## Phase 6 Execution Log — Adversarial Hardening & Full Spec Audit
- **Files Created / Updated / Removed:**
  - `src/lib/agent/auth/rbac.ts` — Wrapped `createClient()` safely to fail closed (`401 UNAUTHORIZED`) outside HTTP request cookie contexts
  - `src/components/agent/cards/ApprovalCard.tsx` — Replaced `eslint-disable` with memoized `useCallback` keyboard handler (`0` suppressions across all Axes Agent code)
  - `src/app/api/copilotkit/route.ts` — Decommissioned legacy CopilotKit runtime to `410 Gone`, eliminating CopilotKit telemetry warnings & bundle overhead
  - Removed unused legacy files: `SidekickProvider.tsx`, `FloatingAssistant.tsx`, `SidekickHitlActions.tsx`, `HitlConfirmCard.tsx`, `store-tools.ts`, `model-factory.ts`, `src/lib/clair/tools.ts`
  - `src/lib/agent/__tests__/phase6-adversarial.test.ts` — Prompt injection quarantine breakout tests, secret redaction, fail-closed RBAC & tenant spoofing matrix, AES-256-GCM tamper rejection, HMAC founder assertion tests, telemetry & frozen approval idempotency checks, and zero `TODO`/`eslint-disable`/`@copilotkit` scan
  - `scripts/verify-agent-ui.mjs` — Headless Playwright Chromium & live production server verification (`next start`)
- **Verification Gate Results:**
  - `npx tsc --noEmit`: Exited `0`
  - `npx eslint src/lib/agent src/components/agent src/app/api/agent src/app/api/copilotkit src/app/api/mobile/v1/agent src/app/api/clair src/app/api/cron/agent-jobs scripts/verify-agent-ui.mjs`: Exited `0` (0 errors, 0 warnings)
  - All 8 test suites (29/29 tests passing: `execution-policy` 4/4, `remote-config` 1/1, `phase1` 5/5, `phase2` 5/5, `phase3` 5/5, `phase4` 1/1, `phase5` 3/3, `phase6` 5/5)
  - `npm run build`: Exited `0` (clean production build, zero CopilotKit warnings)
  - `node scripts/verify-agent-ui.mjs`: Exited `0` (10/10 HTTP auth fail-closed checks + Chromium render/redirect checks with 0 page errors)

---

## Phase 7 Execution Log — Web App & Android Remote Sync + Push
- **Files Updated:**
  - `mobile/src/api/client.ts` — Added `pendingApproval`, `uiCards`, `metrics`, `status`, `approvalId` typing on `/api/mobile/v1/agent`, plus `approveAgentAction`, `rejectAgentAction`, `undoAgentAction`, and V2 `clairChat` response fields
  - `mobile/src/app/agent.tsx` — Removed `Sparkles`, added `Terminal`, updated models to `gemini-3-flash-preview` / `llama-3.3-70b-versatile`, wired inline HITL Approve/Reject governance cards & 1-tap Undo + metrics footer
  - `mobile/src/app/clair.tsx` — Removed indigo gradients and `Sparkles`, redesigned to strict monochrome Polaris Founder Console with `/briefing`, `/cod-sweep`, `/errors` quick triggers and HITL approval bar
  - `mobile/src/app/(tabs)/index.tsx` & `mobile/src/app/(tabs)/more.tsx` — Replaced `Sparkles` with monochrome `Terminal` icon and updated labels to Founder Console / Axes Agent
  - `AXES_BUILD_PROGRESS.md` — Recorded complete Morning Summary and 1-command cutover steps
- **Verification & Deployment Results:**
  - `npx tsc --noEmit`: Exited `0`
  - `(cd mobile && npm run typecheck && npm test)`: Exited `0` (`4/4` pass; zero `Sparkles` or indigo slop in `mobile/src/`)
  - `npx eslint` across all Web/Agent/API/Nav files: Exited `0` (0 errors)
  - Full Web/Backend Node test suite (8 files): Exited `0` (29/29 pass)
  - `npx opennextjs-cloudflare build`: Exited `0` (`4801.59 KiB` gzipped Worker bundle)
  - `npx wrangler versions upload --tag "axes-agent-v2"`: Uploaded staged preview `38036a50-b7ea-42c8-9ba4-f3bbf0e80c14` at `https://38036a50-axes-hub.help-zyd.workers.dev` -> `curl /login` HTTP `200`, `curl /api/agent/runs` HTTP `401`
  - Capacitor Android: `npm run mobile:sync` (`0`), `(cd android && ./gradlew assembleDebug)` (`0`, `6.3M` APK), `npm run mobile:apk` (`0`, release verified)
  - Expo Native Android: `(cd mobile/android && ./gradlew assembleDebug)` (`0`, `590` tasks, `99M` APK)
