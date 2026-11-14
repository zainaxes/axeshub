# IMPLEMENTATION ROADMAP — AXES AGENT REBUILD (PHASES 0–8)

---

## Phase Overview & Strict Sequential Execution Plan

| Phase | Objective | Key Deliverables & Files | Gate / Verification |
|---|---|---|---|
| **Phase 0** *(Current)* | Repository audit & target architecture | `docs/agent/*.md` (5 docs) + `docs/agent-efficiency/*.md` (4 docs) on branch `ai-studio-development`. | Verified against real codebase; zero implementation edits. |
| **Phase 1** | Core Agent Runtime Subsystem | `supabase/migrations/033_agent_runtime_v2.sql` + `src/lib/agent/` (14 modular components: Orchestrator, Provider Adapter interface, Tool Registry w/ lazy discovery, Task Planner, Context Manager & Condenser, Memory Manager, Permission Engine, Execution Engine, Approval Manager, SSE Event Manager, Persistent Task Manager, Trace & Audit Manager, Recovery & Retry Manager, Usage & Cost Manager) + `/api/agent/runs/*` & SSE bridge. | Deterministic `node:test` unit suite (`npx --yes tsx --test`) across every core subsystem + `compile_applet`. |
| **Phase 2** | Multi-Provider BYOK, Vault & Capabilities + Security Fixes | Individual adapters (`gemini`, `openai`, `anthropic`, `openai_compatible`), `CapabilityRegistry`, AES-256-GCM credential vault (`agent_provider_credentials`), **fix `/api/public/[store]` leak & `/api/axes-agent/live` key exposure**, ephemeral/proxied Live Voice, strict no-silent-failover enforcement, compatibility tests. | Unit tests for all 4 adapters + vault encryption + public endpoint leak regression test + `compile_applet`. |
| **Phase 3** | Commerce Intelligence & Domain Knowledge | `src/lib/agent/knowledge/` — Ontology for 21 business models, 23 knowledge domains (A–W), versioned knowledge corpus with source provenance/fact-vs-assumption tags, `StoreBusinessProfile` auto-detector, tenant-isolated hybrid RAG retriever. | Automated knowledge retrieval, tenant isolation, and ontology coverage tests + `compile_applet`. |
| **Phase 4** | Complete Commerce Tool Registry | Typed tools under `src/lib/agent/tools/commerce/` across all 9 tool groups mapped to real Supabase services, `CheckoutEngine`, `dispatchDomainEvent()`, `axes-builder` document sanitizer, RBAC permissions alignment (`permissions-catalog.ts`), and store-feature gating. Re-wire `/api/axes-agent/chat`. | Real integration/contract tests per tool group + Zod schema & permission check tests + `compile_applet`. |
| **Phase 5** | Web Research Subsystem | `src/lib/agent/research/` — SSRF-safe HTTP fetcher, search adapter, HTML-to-markdown extractor, publication date & source metadata extractor, prompt-injection sanitizer, PII-egress guard, research synthesis tools. | Adversarial tests: unavailable sites, conflicting sources, outdated info, prompt injection in HTML, SSRF IPs + `compile_applet`. |
| **Phase 6** | Software Engineering Agent Mode | `src/lib/agent/coding/` — Bounded/containerized isolated workspace runner, stripped-env executor, Aider-style Repo Map (`repo-map.ts`), symbol/grep/read/patch/write/delete/git/test/lint tools with compact stdout/stderr truncation & artifact logs. | Coding tool unit/integration tests + secret isolation & path traversal tests + `compile_applet`. |
| **Phase 7** | SWE-bench Evaluation Adapter | `src/lib/agent/benchmarks/swebench/` + CLI runner — Dataset task loader (`SWE-bench_Lite` / `Verified`), exact commit checkout, hidden-patch isolation, agent execution, unified diff extractor & validator, official `predictions.jsonl` writer, operational trace & reproducibility metadata generator, evaluator result ingestion. | Adapter end-to-end validation test on sample repo fixture producing valid JSONL + trace + reproducibility bundle + `compile_applet`. |
| **Phase 8** | Commerce Agent Benchmark & UI/E2E Polish | `src/lib/agent/benchmarks/commerce/` — Isolated synthetic store harness with 20 core commerce workflows × 11 adversarial variations, scoring state correctness, tool accuracy, unsupported claims, permission/approval safety, cost & latency; plus full UI alignment with streaming/usage/approvals and Playwright `computer-use` visual verification. | Full unit + benchmark test suites passing + `compile_applet` + `lint_applet` + Playwright visual & DOM verification across desktop/mobile. |

---

## SWE-bench Compatibility Requirements (Phase 7 Alignment)

1. **Zero Data Leakage:** Reference `patch` and `test_patch` from SWE-bench records MUST be stripped prior to workspace creation and never visible to the agent.
2. **Official Prediction Schema:** Output `artifacts/swebench/<split>/predictions.jsonl` where every line strictly matches:
   ```json
   {
     "instance_id": "owner__repo-1234",
     "model_name_or_path": "axes-agent/<provider>/<exact-model-id>",
     "model_patch": "diff --git ..."
   }
   ```
3. **Evaluation Boundary:** Never alter `swebench.harness.run_evaluation`; ingest its official output JSON report cleanly.
4. **Reproducibility Manifest:** Persist agent version, runtime version, instruction hash, exact provider & model ID, generation config, tool versions, dataset split, base commit, isolation mode, and timestamps alongside non-CoT operational traces.

---

## Testing Strategy

- **Runner:** Node built-in `node:test` + `node:assert/strict` executed via `npx --yes tsx --test` (fast, zero browser overhead for pure logic, TypeScript path aliases supported cleanly).
- **Determinism:** Provider HTTP calls, Supabase query clients, and external URL fetches accept dependency-injected transport interfaces so unit/integration tests exercise real serialization, validation, retry, condensation, permission, and tool-execution paths without mocking out business rules or calling live paid APIs in CI.
- **Browser & Accessibility Verification:** On any UI phase (especially Phase 2 settings/live UI and Phase 8 workspace updates), run `compile_applet`, `restart_dev_server`, and verify rendered layout, SSE streaming updates, approval cards, and console health in headless Chromium via `playwright-cli` (`computer-use` skill).
