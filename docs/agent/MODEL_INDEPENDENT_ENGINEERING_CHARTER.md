# Project Mission Charter: Model-Independent Engineering System

This document captures the core philosophy, architectural invariants, evaluation criteria, and execution boundaries defined in `swe + performance.txt`.

---

## 1. Core Philosophy: Engineering System vs Model Wrapper

We are **not** building a coding chatbot that leans on an expensive frontier reasoning model to mask deficiencies. We are building an **independent software engineering subsystem** designed to extract maximum practical engineering capability from whichever model powers it—specifically including **small and open-weight models** (such as Qwen 2.5 Coder, Llama 3.3, Mistral, and lightweight hosted tiers).

### SWE-bench in Context
* **Secondary Ambition:** Top SWE-bench ranking is an important benchmark and validation milestone, **not** our complete definition of software engineering intelligence.
* **Benchmark Tasks vs Real-World Customer Tasks:**
  * Benchmark: A pre-isolated defect on a known commit with isolated reproduction scripts.
  * Real-World Customer: An ambiguous, incomplete requirement (e.g., *"The authentication system has become unreliable. Please fix it without breaking existing login, registration, or active sessions"*).
  * The real-world task requires discovering existing contracts, dependencies, intentional behavior, and regression boundaries before making changes.

---

## 2. The Five Pillars of the Product Definition

1. **Model-Independent Intelligence:**
   * Operates reliably across different providers, open-weight models, and local runtimes.
   * Architecture never relies on proprietary hidden fallback or unconstrained context dumping.
2. **Real Repository Understanding:**
   * Understands existing architecture, symbol graphs, call hierarchies, dependencies, Git history, and conventions prior to editing.
3. **Preservation-First Engineering:**
   * Protects existing behavior, data contracts, database schemas, and public storefront boundaries.
4. **Economic Efficiency:**
   * Metric: **Cost per Verified Success** = `(Total Inference + Execution + Infra Cost) / (Successfully Verified Tasks)`.
   * Fast/cheap failure is not efficiency.
5. **Real-World Collaboration:**
   * Handles partial or ambiguous requests, clarifies assumptions when necessary, and reports transparent execution progress.

---

## 3. The 6 Techniques for Open-Weight & Smaller Model Capability

1. **Bounded Subtasks:** Deconstruct complex features into structured, self-contained subtasks with explicit dependencies.
2. **Structured Repository Context:** Deliver precise definitions, call sites, and contracts rather than raw file dumps.
3. **External Task Memory:** Store discoveries, schemas, decisions, and checkpoints in deterministic persistent storage outside the prompt.
4. **Constrained Operations:** Use typed Zod schemas, validated tool contracts, and deterministic Git worktree isolation.
5. **Execution Feedback:** Provide real compiler errors, stack traces, and test output directly to the agent loop.
6. **Adaptive Escalation:** Only escalate to larger reasoning models when strictly permitted by user budget settings, with an enforceable **Open-Weight-Only Mode**.

---

## 4. Evaluation Suite Beyond SWE-bench

In addition to SWE-bench Verified and SWE-bench Pro V2, the system targets:
* **GitTaskBench:** Realistic repository workflows and economic value measurement.
* **E2EDev:** Behavior-driven full-application verification.
* **ChainSWE:** Sequential, multi-issue maintenance on evolving repositories without state resets.
* **CodeScaleBench:** Cross-module large-codebase dependency retrieval.
* **Terminal-Bench 2.1:** Real terminal environment management.
* **Internal Real-World Test Suite:** Multi-file implementations, vague bug reports, schema migrations, and deployment troubleshooting.
