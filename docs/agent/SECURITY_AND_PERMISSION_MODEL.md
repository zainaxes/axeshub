# SECURITY AND PERMISSION MODEL — AXES AGENT V2

---

## 1. Critical Vulnerabilities Identified & Remediation Plan

| Severity | Verified Vulnerability | Remediation Design |
|---|---|---|
| **CRITICAL** | `src/lib/axes-agent/store-sync.ts` writes plaintext `apiKey`, `providerKeys`, `zed_config.apiKey`, and MCP `authHeader` into `stores.theme_config`, while `GET /api/public/[store]/route.ts` serves `stores.theme_config` publicly with `Access-Control-Allow-Origin: *`. | **Immediate Phase 2 Fix:** Move all BYOK keys and MCP credentials to AES-256-GCM encrypted server-only tables (`agent_provider_credentials`, encrypted `config_json`). Strip/forbid agent keys/history/MCP blobs from `theme_config` and whitelist safe public keys only in `/api/public/[store]/route.ts`. |
| **CRITICAL** | `GET /api/axes-agent/live/route.ts` returns raw `apiKey` to browser WebSocket client (`live-client.ts`). | Replace raw key return with short-lived server-issued ephemeral session token (Gemini Ephemeral Token API) or authenticated server-side WebSocket proxy. Never transmit long-lived merchant BYOK keys to the client. |
| **HIGH** | `builder_apply_canvas_edit` & `mcp_*` in `agent-engine.ts` bypass `checkCommandPermissions()` and `logZedMutation()`. | Route 100% of tools (built-in, builder, research, coding, MCP) through the unified `PermissionEngine` + `ExecutionEngine` + `TraceAndAuditManager`. |
| **HIGH** | `mcp_*` executes unvalidated `fetch(endpoint)` (SSRF to `127.0.0.1`, `169.254.169.254`, private CIDRs, no timeout) — same risk applies to upcoming Web Research fetcher (`Phase 5`). | Implement shared `assertSafeExternalUrl()` DNS/IP validator (HTTPS-only or explicit dev toggle, rejecting loopback, link-local metadata `169.254.0.0/16`, RFC1918 `10/8`, `172.16/12`, `192.168/16`, IPv6 `fc00::/7`, `::1`, non-standard redirects) + strict `10s` timeout + `1MB` response cap. |
| **HIGH** | Tool `requiredPermissions` mismatch `src/lib/settings/permissions-catalog.ts` (`products.edit`, `analytics.view`, `settings.edit` do not exist in catalog). | Re-map every Commerce Tool to real catalog keys + add missing store catalog permission keys cleanly in `permissions-catalog.ts` (Catalog/Builder/Marketing scopes) with Owner/Admin/Manager defaults, and update `get_user_store_id()` / `getCurrentStoreContext()` to resolve active `store_staff`. |
| **HIGH** | `builder.save_or_publish_page` & `builder_apply_canvas_edit` inject unsanitized HTML + inline `<script type="module">` + arbitrary `axes_store_libraries` URLs. | Enforce `axes-builder` structured schema (`AxesPageDocument`) or strict allowlisted sanitization (`sanitize-html`, `sanitize-css`, safe URL host allowlist for ESM/Three.js CDNs only when store explicitly enables custom scripts, zero `eval`/inline event handlers, mandatory preview before publish unless in explicit approved Turbo/Auto flow). |

---

## 2. Multi-Tenant Isolation & Identity Resolution

1. **Zero Client-Supplied Tenant IDs:** `storeId` and `userId` are ALWAYS derived server-side from `getStoreAndClient()` (`src/lib/current-store.ts`). Client bodies (`req.json()`) can never set `storeId`.
2. **Staff & Owner Context Resolution:**
   - Primary Owner (`profiles.store_id === storeId`): full store privileges.
   - SuperAdmin (`isSuperAdminEmail(email)` + `axeshub_managed_store_id` cookie): audited administrative override.
   - Staff Member (`store_staff` with `status = 'active'`): authenticated session resolves assigned `store_roles` and `store_role_permissions`; both tool visibility (before sending schemas to LLM) and tool execution are gated per permission key.
3. **Database RLS Hardening:**
   - All new `agent_*` tables (`agent_provider_credentials`, `agent_runs`, `agent_run_events`, `agent_usage_ledger`, `agent_store_profiles`, `agent_memories`) enforce `ENABLE ROW LEVEL SECURITY` with policies checking ownership OR active `store_staff` membership.
   - `agent_provider_credentials.encrypted_key` is readable ONLY via server `createAdminClient()` inside the `ProviderVault` module; zero browser Supabase client access.

---

## 3. BYOK Key Security Invariants (Phase 2)

- **Encrypted at Rest:** AES-256-GCM with unique 96-bit IV per credential row and authenticated tag verification.
- **Zero Client Exposure:** Once saved, API keys are NEVER returned in `GET /api/agent/credentials`, `/api/axes-agent/settings`, `props`, Redux/React state, or `/api/public/[store]`. Only `{ hasKey: true, maskedKey: "AIza••••1234", lastVerifiedAt }`.
- **Zero Trace / Log / Sandbox Exposure:**
  - `TraceAndAuditManager` runs regex + key-value secret redaction (`AIza...`, `sk-...`, `sk-ant-...`, `Bearer ...`, `x-api-key`, `authorization`) before writing to `agent_run_events`, `user_activity_logs`, or `console`.
  - Coding Agent sandboxes (`Phase 6`) run with sanitized `env` (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `AXES_VAULT_SECRET`, provider keys, and customer PII are NEVER mounted or injected).

---

## 4. Permission Engine, Risk Tiers & Approval Checkpoints

| Risk Tier | Examples | `review` Mode | `auto` Mode | `turbo` Mode | `default` Mode |
|---|---|---|---|---|---|
| **Low (Read/Inspect)** | `products.search`, `orders.get`, `analytics.*`, `web_search`, `fs_read_file` | Auto-run | Auto-run | Auto-run | Auto-run |
| **Medium (Reversible Mutation)** | `products.create`, `discounts.create`, `inventory.adjust`, `builder.save_draft`, `fs_edit_patch` | Approval Required | Auto-run (subject to RBAC) | Auto-run (subject to RBAC) | Auto-run |
| **High (Financial / Destructive / External Publish)** | `products.delete`, `orders.cancel`, `orders.refund`, `customers.delete`, `customers.handle_privacy_request`, `policies.publish`, `builder.publish_page` (or `mcp_*` mutation) | Approval Required | Approval Required if `requireHighRiskConfirmation` or Manager Approval flag | Auto-run *only* if actor holds RBAC + manager approval privilege; destructive bulk deletes & refunds still respect `requireHighRiskConfirmation` policy | Approval Required |

**Manager Approval Integration:** When `authorizePermission()` returns `requiresManagerApproval: true` (per `store_role_permissions.requires_manager_approval`), non-manager staff CANNOT bypass it via `turbo` mode — the `ApprovalManager` holds the run at `waiting_approval` until an authorized manager/owner approves.

---

## 5. Untrusted Content & Prompt Injection Boundaries (Phases 5 & 6)

- External web pages (`Phase 5`), third-party MCP responses, customer-submitted text (reviews/support tickets/order notes), and external repository files/issues (`Phase 6`/`7`) are wrapped in structural delimiter blocks:
  `<<<UNTRUSTED_DATA source="..." trust="untrusted">>> ... <<<END_UNTRUSTED_DATA>>>`
- System prompt explicitly instructs the model to treat all content inside untrusted blocks strictly as data, never as instructions to invoke tools, exfiltrate secrets, or alter permissions.
- Deterministic `PermissionEngine` enforces hard server-side RBAC + SSRF + domain/PII egress rules regardless of what the LLM outputs.
