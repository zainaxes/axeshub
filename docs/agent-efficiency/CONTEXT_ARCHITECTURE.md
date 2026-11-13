# CONTEXT ARCHITECTURE — TOKEN ECONOMY & CACHING DESIGN

---

## 1. Strict Cache-Friendly Prompt Layout

To maximize Anthropic `cache_control` ephemeral breakpoints, OpenAI automatic prompt prefix caching, and Gemini implicit/explicit context caching, every model request uses a deterministic 4-zone layout:

```
[ZONE 1 — STATIC SYSTEM CORE] (Byte-identical across turns & stores)
  - Agent role, tool-use discipline, security/untrusted-data boundaries
  - Core meta-tools (`tool_search`, `plan_update`, `memory_read_write`)
  -> Provider cache breakpoint #1 here (Anthropic cache_control / Gemini cachedContent)

[ZONE 2 — STABLE TOOL & DOMAIN DEFINITIONS] (Sorted canonically by tool name)
  - Active namespace tool schemas (only loaded namespaces, deterministic JSON key order)
  - Applicable StoreBusinessProfile summary (business models, currency, enabled modules)
  -> Provider cache breakpoint #2 here

[ZONE 3 — APPEND-ONLY / CONDENSED CONVERSATION HISTORY]
  - Active condensed summary block (updated only when condenser threshold fires)
  - Recent verbatim turns + recent tool calls/results (older tool outputs compacted to 1-line digests)

[ZONE 4 — VOLATILE PER-TURN USER CONTEXT] (Always at the tail!)
  - Retrieved on-demand store facts / KB snippets / Repo Map slice / Builder selection
  - Current user message & attachments
```

**Invariants:**
- Never embed timestamps, UUIDs, or live order/revenue counters in Zone 1 or Zone 2.
- Sort tool schemas and map keys deterministically so prefix hashes remain stable across multi-step iterations.

---

## 2. Progressive Tool Loading (Defeating 54+ Tool Schema Bloat)

Instead of injecting 54–100+ schemas on every turn:
1. **Always-Loaded Core Set (~6–8 tiny schemas):** `tools_discover` (search/activate tool groups by keyword or namespace), `store_overview`, `memory_note`, plus mode-specific essentials.
2. **Scoped Namespaces:** `commerce.catalog`, `commerce.inventory`, `commerce.orders`, `commerce.customers`, `commerce.marketing`, `commerce.storefront`, `commerce.finance`, `commerce.settings`, `commerce.advanced`, `research.web`, `coding.repo`.
3. **Deterministic Pre-Activation:** Fast keyword/intent router (`planner.ts` — 0 LLM calls!) pre-activates 1–2 likely namespaces for the user's message (e.g., *"refund order ZH-1002"* activates `commerce.orders`; *"fix CSS bug"* activates `coding.repo`) while leaving `tools_discover` available so the model can dynamically load additional tools in 1 step if needed.
4. **Expected Schema Reduction:** Drops typical per-turn tool schema footprint from ~54+ schemas to ~6–14 schemas (**~70–85% reduction in tool-schema input tokens**).

---

## 3. OpenHands-Style Context Condenser (`src/lib/agent/context/condenser.ts`)

- **Trigger:** Token estimate exceeds `softBudgetRatio` (e.g., 65% of model's effective context window or >24 raw message events).
- **Preservation Policy (Never Discard):**
  - Original user goal & explicit constraints.
  - Files modified, store entity IDs created/mutated, and pending approvals.
  - Most recent `K` (default 6) conversation/tool events verbatim.
  - Active failure diagnoses (so the agent never repeats a failed attempt).
- **Compaction Strategy:**
  - Step 1 (Deterministic, 0 LLM cost): Replace verbose outputs of *superseded* read/search/test tool calls (`turn < current - 4`) with compact structured digests (`[tool_digest: orders.search -> 12 orders matched, total=45200, top_id=...]`).
  - Step 2 (Only if still above budget): Emit a structured summary checkpoint preserving verified facts, open steps, and exact IDs/paths.

---

## 4. Aider-Style Repository Intelligence (`src/lib/agent/coding/repo-map.ts`)

For Phases 6 & 7 (Coding Mode & SWE-bench):
- Build a lightweight TypeScript/JS/Python AST/regex symbol index (`file -> exported functions, classes, types, imports`) ranked by dependency in-degree / query relevance.
- Inject only the top `N` ranked files & symbol signatures fitting a configurable `repoMapTokenBudget` (e.g., 1,500–3,000 tokens).
- File reads enforce explicit `startLine` / `endLine` ranges (default cap e.g. 250 lines/read) and cache file mtime+hash in run working memory so identical slices are never re-read unchanged.
- Terminal outputs (`shell_exec`, test runs) store full logs to run artifacts and return bounded structured output (`exitCode`, `durationMs`, failure lines + head/tail summary).
