import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { AgentOrchestrator } from "../orchestrator";
import { InMemoryAgentRepository } from "../persistence/repository";
import { ProviderAdapterRegistry } from "../providers";
import { AgentPermissionEngine } from "../security/permissions";
import { buildCoreToolRegistry } from "../runtime-factory";
import { buildSanitizedSubprocessEnv } from "../coding";
import {
  ingestOfficialEvaluationReport,
  loadSweBenchInstancesFromJsonl,
  runSweBenchInstance,
  sanitizeInstanceForAgent,
  writeExecutionTraceMarkdown,
  writePredictionsJsonl,
} from "../evals/swe-bench";
import type { ModelProviderAdapter, ProviderGenerateRequest } from "../providers/types";
import type { AgentRuntimeActor } from "../types";

const actor: AgentRuntimeActor = {
  storeId: "store-eval",
  storeName: "Eval Harness",
  storeSlug: "eval-harness",
  userId: "eval-user",
  userEmail: "eval@example.com",
  isSuperAdmin: false,
  isOwner: true,
};

function createGitFixtureRepo(): { repoDir: string; baseCommit: string } {
  const repoDir = fs.mkdtempSync(path.join(os.tmpdir(), "axes-swebench-fixture-"));
  const env = buildSanitizedSubprocessEnv();
  execFileSync("git", ["init", "--quiet"], { cwd: repoDir, env });
  execFileSync("git", ["config", "user.email", "test@example.com"], { cwd: repoDir, env });
  execFileSync("git", ["config", "user.name", "Eval Fixture"], { cwd: repoDir, env });

  fs.writeFileSync(
    path.join(repoDir, "calc.mjs"),
    `export function discountPrice(price, pct) {\n  // BUG: adds discount instead of subtracting\n  return price + (price * pct) / 100;\n}\n`
  );
  fs.writeFileSync(
    path.join(repoDir, "calc.test.mjs"),
    `import test from "node:test";\nimport assert from "node:assert/strict";\nimport { discountPrice } from "./calc.mjs";\ntest("applies percentage discount", () => {\n  assert.equal(discountPrice(100, 20), 80);\n});\n`
  );
  execFileSync("git", ["add", "."], { cwd: repoDir, env });
  execFileSync("git", ["commit", "--quiet", "-m", "initial buggy fixture"], { cwd: repoDir, env });
  const baseCommit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: repoDir, env, encoding: "utf8" }).trim();
  return { repoDir, baseCommit };
}

test("Phase 7 SWE-bench adapter strips hidden reference patches, solves issue in isolated checkout, generates valid predictions.jsonl & trace", async () => {
  const { repoDir, baseCommit } = createGitFixtureRepo();
  const artifactRoot = fs.mkdtempSync(path.join(os.tmpdir(), "axes-swebench-artifacts-"));

  try {
    // 1. Write fixture JSONL with hidden reference patch/test_patch to assert they are NEVER exposed
    const datasetPath = path.join(artifactRoot, "lite-fixture.jsonl");
    fs.writeFileSync(
      datasetPath,
      JSON.stringify({
        instance_id: "axes__calc-101",
        repo: "axes/calc",
        base_commit: baseCommit,
        problem_statement: "discountPrice(100, 20) returns 120 instead of 80 because it adds the discount.",
        patch: "SECRET_ORACLE_PATCH_MUST_NOT_LEAK",
        test_patch: "SECRET_TEST_PATCH_MUST_NOT_LEAK",
      }) + "\n"
    );

    const tasks = loadSweBenchInstancesFromJsonl(datasetPath, "local_fixture");
    assert.equal(tasks.length, 1);
    const sanitized = sanitizeInstanceForAgent(tasks[0], "local_fixture");
    assert.equal((sanitized as any).patch, undefined);
    assert.equal((sanitized as any).test_patch, undefined);

    // 2. Deterministic scripted coding adapter driving real repo tools on the isolated checkout
    let turn = 0;
    const seenPrompts: string[] = [];
    const scriptedAdapter: ModelProviderAdapter = {
      providerId: "openai",
      getDefaultCapabilities(modelId: string) {
        return {
          providerId: "openai",
          modelId,
          label: "Mock GPT-4o",
          contextWindow: 128000,
          maxOutputTokens: 4096,
          supportsToolCalling: true,
          supportsParallelToolCalls: true,
          supportsStructuredOutput: true,
          supportsImageInput: true,
          supportsStreaming: true,
          supportsReasoningConfig: false,
          supportsPromptCaching: true,
          supportsLiveVoice: false,
          inputCostPer1MTokensUsd: 2.5,
          cachedInputCostPer1MTokensUsd: 1.25,
          outputCostPer1MTokensUsd: 10,
        };
      },
      async generate(req: ProviderGenerateRequest) {
        turn++;
        seenPrompts.push(JSON.stringify(req.messages));
        let toolCalls: Array<{ id: string; fnName: string; args: Record<string, unknown> }> = [];
        let text = "";

        if (turn === 1) {
          toolCalls = [{ id: "t1", fnName: "tools_discover", args: { query: "read file edit command" } }];
        } else if (turn === 2) {
          toolCalls = [{ id: "t2", fnName: "repo_read_file", args: { filePath: "calc.mjs" } }];
        } else if (turn === 3) {
          toolCalls = [
            {
              id: "t3",
              fnName: "repo_edit_file",
              args: {
                action: "replace",
                filePath: "calc.mjs",
                targetText: "return price + (price * pct) / 100;",
                replacementText: "return price - (price * pct) / 100;",
              },
            },
          ];
        } else if (turn === 4) {
          toolCalls = [
            {
              id: "t4",
              fnName: "repo_run_command",
              args: { executable: "node", args: ["--test", "calc.test.mjs"] },
            },
          ];
        } else {
          text = "Fixed discountPrice subtraction bug and verified calc.test.mjs passes.";
        }

        return {
          text,
          toolCalls,
          finishReason: turn < 5 ? "tool_calls" : "stop",
          usage: {
            providerId: "openai",
            modelId: req.modelId,
            inputTokens: 1200,
            cachedInputTokens: 600,
            cacheWriteTokens: 0,
            outputTokens: 140,
            reasoningTokens: 0,
            totalTokens: 1340,
            estimatedCostUsd: 0.002,
            latencyMs: 50,
            usageSource: "provider_reported",
          },
        };
      },
    };

    const perm = new AgentPermissionEngine(async () => ({ authorized: true }));
    const registry = buildCoreToolRegistry(perm);
    const providerRegistry = new ProviderAdapterRegistry();
    providerRegistry.register(scriptedAdapter);

    const orchestrator = new AgentOrchestrator({
      repository: new InMemoryAgentRepository(),
      providerRegistry,
      toolRegistry: registry,
      permissionEngine: perm,
      accessBuilder: (act, prof) => ({
        actor: act,
        profile: prof,
        hasPermission: async () => true,
      }),
    });

    const { prediction, trace } = await runSweBenchInstance({
      task: tasks[0],
      sourceRepoDir: repoDir,
      orchestrator,
      actor,
      providerId: "openai",
      modelId: "gpt-4o",
      apiKey: "sk-test-eval-only",
      client: null,
      cleanupWorkspace: true,
    });

    // Verify hidden patch never leaked into prompts
    assert.ok(!seenPrompts.join("\n").includes("SECRET_ORACLE_PATCH_MUST_NOT_LEAK"));

    // Original source fixture MUST remain untouched (isolated worktree)
    assert.match(fs.readFileSync(path.join(repoDir, "calc.mjs"), "utf8"), /price \+ \(price \* pct\)/);

    // Extracted prediction must match official SWE-bench JSONL format
    assert.equal(prediction.instance_id, "axes__calc-101");
    assert.equal(prediction.model_name_or_path, "openai/gpt-4o");
    assert.match(prediction.model_patch, /-  return price \+ \(price \* pct\) \/ 100;/);
    assert.match(prediction.model_patch, /\+  return price - \(price \* pct\) \/ 100;/);

    // Trace must record real files, commands, reproducibility, and NO private CoT
    assert.equal(trace.patchValid, true);
    assert.equal(trace.completionStatus, "patch_generated");
    assert.ok(trace.filesInspected.includes("calc.mjs"));
    assert.ok(trace.filesModified.includes("calc.mjs"));
    assert.equal(trace.commandsExecuted[0].exitCode, 0);
    assert.equal(trace.reproducibility.providerId, "openai");
    assert.equal(trace.reproducibility.modelId, "gpt-4o");

    // Write & re-parse JSONL + markdown trace
    const outJsonl = path.join(artifactRoot, "predictions.jsonl");
    writePredictionsJsonl(outJsonl, [prediction]);
    const loadedPred = JSON.parse(fs.readFileSync(outJsonl, "utf8").trim());
    assert.deepEqual(Object.keys(loadedPred).sort(), ["instance_id", "model_name_or_path", "model_patch"]);

    const mdPath = writeExecutionTraceMarkdown(path.join(artifactRoot, "traces"), trace);
    assert.ok(fs.existsSync(mdPath));

    // Official evaluator report ingestion
    const evalSummary = ingestOfficialEvaluationReport(
      {
        resolved_ids: ["axes__calc-101"],
        unresolved_ids: [],
        error_ids: [],
        empty_patch_ids: [],
        total_instances: 1,
      },
      "my_agent_lite_v1",
      "princeton-nlp/SWE-bench_Lite"
    );
    assert.equal(evalSummary.resolvedRatePct, 100);
  } finally {
    fs.rmSync(repoDir, { recursive: true, force: true });
    fs.rmSync(artifactRoot, { recursive: true, force: true });
  }
});
