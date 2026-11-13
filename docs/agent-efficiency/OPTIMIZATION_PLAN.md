# TOKEN & LATENCY OPTIMIZATION PLAN

---

## Optimization Levers Mapped Across Phases

| Lever | Target Mechanism | Implemented In | Risk / Guardrail |
|---|---|---|---|
| **1. Eliminate Redundant Snapshot Calls** | Replace eager 7-query `store.overview_snapshot` on every turn with lightweight `StoreBusinessProfile` cache + explicit `store_overview` tool call only when metrics are actually needed. | Phase 1 (`ContextManager`) + Phase 3 (`StoreProfiler`) | Guardrail: Never fabricate store counts; tool runs deterministically whenever user asks for live counts/KPIs. |
| **2. Lazy / Namespaced Tool Loading** | Expose ~6–12 core/intent-matched tools + `tools_discover` meta-tool instead of 54+ schemas per turn. | Phase 1 (`ToolRegistry`) + Phase 4 (Commerce tools) | Guardrail: `tools_discover` lets the LLM load any permitted namespace on demand in 1 turn so capability is never artificially restricted. |
| **3. Prefix-Cache-Stable Prompt Ordering** | Pin static instructions + sorted tool schemas at index 0; place mutable history, retrieved snippets, and user query at the tail; emit explicit Anthropic `cache_control` breakpoints. | Phase 1 (`ContextManager`) + Phase 2 (`ProviderAdapters`) | Guardrail: Zero mutable IDs/timestamps before cache boundary. |
| **4. OpenHands-Style Deterministic Compaction** | Compact superseded tool results (`read`/`search`/`terminal` > 4 turns old) into structured 1-line facts with entity IDs; never drop active failures or target paths. | Phase 1 (`ContextCondenser`) | Guardrail: Last 6 events + active plan remain verbatim; only use LLM summarization if deterministic compaction cannot fit window. |
| **5. Adaptive Thinking & Reasoning Budgets** | Scale reasoning/thinking token budget and `maxIterations` by classified task complexity (`simple`, `medium`, `complex`, `critical`) rather than burning high thinking budgets on *"Check order #1024"*. | Phase 1 (`TaskPlanner`) + Phase 2 (`CapabilityRegistry`) | Guardrail: User's explicit `reasoningLevel` override and `modelId` are respected; never silently downgrade model. |
| **6. Compact Tool Output Projections & File Ranging** | Database queries return focused projections (`id`, `name`, `status`, key metrics) + pagination metadata; coding file reads default to line ranges; shell commands cap returned log lines while saving full logs as artifacts. | Phase 4 + Phase 6 | Guardrail: Full payload offset pagination / line-range parameters allow complete drill-down whenever needed. |
| **7. Duplicate Research / File Read Deduplication** | Track `readFilesHash` and `fetchedUrlsCache` in `MemoryManager` per run so identical files/URLs aren't re-fetched and re-tokenized needlessly unless mutated. | Phase 1 (`MemoryManager`) + Phase 5 + Phase 6 | Guardrail: Cache invalidated immediately for any file modified by `fs_edit_patch` / `fs_write_file`. |
| **8. Deterministic Execution Where Possible** | Pre-routing obvious slash commands or local deterministic mode without unnecessary LLM round-trips; local `zedParser` stays optional deterministic fast-path when no BYOK key is configured. | Phase 1 + Phase 4 | Guardrail: Never return fake AI answers; clearly label deterministic vs model execution. |

---

## Verification & Measurement Gate

Every optimization must be measured cleanly against `docs/agent-efficiency/BASELINE.md` using real unit/benchmark harnesses (`Phase 7` & `Phase 8`) tracking:
- Schema tokens per turn
- Total input / cached / output tokens per task
- End-to-end task completion rate (must stay `>=` baseline; never trade accuracy for fewer tokens)
- Time-to-first-token (TTFT) & total task latency
