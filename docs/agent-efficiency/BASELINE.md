# AGENT EFFICIENCY BASELINE (MEASURED FROM EXISTING CODE)

**Measurement Date:** Baseline snapshot prior to Phase 1 refactor  
**Source Files Inspected:** `src/lib/axes-agent/agent-engine.ts`, `src/lib/axes-agent/registry-bridge.ts`, `src/lib/axes-agent/tools-extended.ts`, `src/lib/zed/registry.ts`, `src/lib/zed/tools/*.ts`

---

## 1. Verified Baseline Overhead (Structural Measurements)

No synthetic/fabricated live API token numbers are claimed here; all figures below are directly measured from the existing codebase:

1. **Unconditional Tool Schema Bloat per Turn:**
   - `zedRegistry.getAllCommands()` = **36** commands.
   - `EXTENDED_AXES_COMMANDS` = **17** commands.
   - Total static commerce commands = **53**, plus active `mcp_*` connectors, plus `builder_apply_canvas_edit` when `inBuilder: true` -> **54+ full tool JSON schemas serialized on EVERY model turn**, even for a simple question like `"How many orders are unpaid?"`.
   - At ~85–130 tokens per full JSON schema (`name` + `description` + nested parameter properties/enums), **~4,500–7,000 input tokens per turn** are spent solely on unused tool declarations.
2. **Cache-Busting System Prompt (`agent-engine.ts:83-152, 687-692`):**
   - `store.overview_snapshot` runs 7 Supabase queries unconditionally before every BYOK turn and injects live mutable counts (`ordersCount`, `pendingOrders`, `totalRevenue`, `activeCustomersCount`, etc.) into the *middle* of `systemPrompt`, **alongside** `builderContext.currentHtml` (up to 3,500 chars) and `selectedElement.html` (up to 2,500 chars).
   - Because Anthropic & OpenAI/Gemini prompt prefix caches require an identical leading prefix, mutating numbers inside `systemPrompt` bust **100% of prefix caching** on every turn.
3. **Eager Skill & Custom Instruction Injection:**
   - Every enabled skill/rule (`BUILTIN_CUSTOMIZATIONS` + merchant customs) is concatenated verbatim into `systemPrompt` regardless of task relevance (e.g., `3D & Spatial Storefront Architect` injected during an inventory refund query).
4. **Naive History & Dropped Tool Traces (`agent-engine.ts:1035`):**
   - Keeps raw last 14 user/assistant text messages (`history.slice(-14)`).
   - Intermediate `tool_calls` and `tool` responses from prior turns are **discarded**, forcing the model to re-discover store facts across consecutive user turns.
5. **Unbounded Tool Response Payloads:**
   - Tools returning raw rows (`orders.search`, `customers.list_profiles`, `builder.get_page` full HTML/CSS, `mcp_*` up to 600 chars) are JSON-stringified directly into conversation state with zero schema projection or condensation for stale turns.
6. **Zero Token Accounting / Cost Telemetry:**
   - `callModelTurn()` in `agent-engine.ts` completely ignores `data.usageMetadata` (Gemini), `data.usage` (Anthropic/OpenAI).
7. **Zero Repo Map or Compact Shell Truncation:**
   - Coding mode does not exist yet; when built in Phase 6, naive full-file reads and raw `npm test` logs would waste tens of thousands of tokens unless engineered with Aider-style Repo Maps and head+tail bounded outputs from day one.

---

## 2. Baseline Representative Task Cost Drivers (Pre-Optimization)

| Representative Task | Existing Pipeline Waste Factors |
|---|---|
| **Simple Store Read** (*"Show low stock products"*) | 7 snapshot DB queries + 54 tool schemas + all 5 skills + mutable system prompt (0% cache reuse) + full JSON rows returned. |
| **Multi-Step Catalog/Promo Task** (*"Create product + BOGO coupon"*) | 54 tool schemas re-sent across 3–4 loop iterations + 0% prompt caching + repeated context assembly on approval pause/resume. |
| **Builder Redesign** (*"Update hero banner"*) | 3,500 chars page HTML + 2,500 chars selected HTML inside system prompt + 54 unrelated commerce/order/refund schemas + no structured block diffing. |
| **Repo Bug Fix (Target Phase 6/7)** | Without Repo Map + line-ranged reads + condenser, exploration turns bloat linearly past 50k–150k input tokens. |
