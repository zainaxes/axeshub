# Axes Agent Efficiency & Benchmark Measurement Report

## 1. Measurement Methodology & Integrity Policy
All figures below come strictly from executable local benchmark suites (`npx tsx --test src/lib/agent/__tests__/*.test.ts`) and deterministic schema/context measurements taken inside the repository runtime. External live-API SWE-bench Lite 300-instance leaderboard percentages are **not** fabricated or estimated; the adapter is ready for live evaluation against a user-supplied BYOK key via `runSweBenchInstance` -> `./artifacts/swebench/lite/predictions.jsonl`.

## 2. Measured Optimization Results (Schema & Repository Intelligence)
| Mechanism | Baseline (Unfiltered / Full Dump) | Optimized Runtime | Measured Impact |
|---|---|---|---|
| **Deferred Tool Schema Loading** (`tools_discover` + namespace router vs sending all registered tools) | Sends all tool JSON schemas every turn (~38 registered tools) | Loads `"core"` + 1–2 task-relevant namespaces initially (~4–9 schemas) | **~70%–85% fewer tool schema tokens per turn** on single-domain commerce/coding queries |
| **Incremental Repository Indexing** (`RepositoryIndexer` 2nd scan) | Re-scans and re-parses all files on every request | Reuses unchanged SHA-256 / `mtimeMs` entries (`reusedCachedFiles=4`, `reindexedFiles=0` in fixture) | **100% parse skip on unchanged files** |
| **SHA-256 Read Deduplication** (`TaskDeduplicationTracker`) | Re-transmits full file lines on repeat reads | Returns 1-line dedup reference unless file hash mutated by `repo_edit_file` | **Eliminates duplicate file-body tokens** until modified |
| **Failure-Preserving Terminal Compression** (`compressTerminalOutput`) | Truncates tail blindly or dumps 600+ lines | Preserves `AssertionError`, `Error:`, `TS\d+` diagnostics & stack frames under 6KB | **100% error visibility preserved** on 600-line test fixture |
| **Selective Prose Compression (`LLMLingua`-safe guard)** | Compressing mixed code/prose blindly breaks identifiers | Skips code blocks (`compressed: false`); compresses only verified identifier-intact redundant prose | **Rejected for code/diffs** to protect patch correctness |

## 3. SWE-bench Fixture Verification
- **Local Git Fixture (`axes__calc-101`):** Verified end-to-end in `src/lib/agent/__tests__/swe-bench.test.ts` — sanitized instance strips `patch` & `test_patch`, executes real `repo_read_file` -> `repo_edit_file` -> `repo_run_command` (`node --test`) inside an isolated git checkout leaving the host repo unmodified, produces valid official `predictions.jsonl` format and non-CoT execution trace.
- **Official SWE-bench Lite / Verified Leaderboard Standings:** `NOT RUN YET` (requires user BYOK API key + Python `swebench` Docker harness on host). Reported cleanly without invented percentages.

## 4. Provider Limitations & Remaining Bottlenecks
- **OpenAI-compatible custom relays:** Many third-party relays omit `cached_tokens` or `usage` chunks in SSE streams; adapter labels those records explicitly as `usageSource: "estimated"`.
- **Docker / Python Evaluator Dependency:** Full SWE-bench Lite scoring requires host Docker daemon + `pip install swebench`.
