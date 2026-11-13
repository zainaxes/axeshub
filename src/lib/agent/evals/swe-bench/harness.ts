import { execFileSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import type { AgentOrchestrator } from "../../orchestrator";
import { redactSecrets } from "../../audit/trace";
import { buildSanitizedSubprocessEnv, DEFAULT_EFFICIENCY_CONFIG } from "../../coding";
import type { AgentEfficiencyConfig } from "../../coding/types";
import type { AgentProviderId, AgentReasoningLevel, AgentRuntimeActor } from "../../types";
import type {
  OfficialSweBenchEvaluationReport,
  SanitizedSweBenchTask,
  SweBenchDatasetName,
  SweBenchExecutionTrace,
  SweBenchPredictionRecord,
  SweBenchRawDatasetRecord,
} from "./types";

const AGENT_VERSION = "axes-agent-v2.0.0";
const INSTRUCTION_VERSION = "2026-phase7";

/**
 * Strips hidden reference patches (`patch`, `test_patch`, `FAIL_TO_PASS`, `PASS_TO_PASS`)
 * so the solving agent NEVER receives oracle ground-truth diffs or hidden test answers.
 */
export function sanitizeInstanceForAgent(
  raw: SweBenchRawDatasetRecord,
  dataset: SweBenchDatasetName = "princeton-nlp/SWE-bench_Lite"
): SanitizedSweBenchTask {
  return {
    instance_id: raw.instance_id,
    repo: raw.repo,
    base_commit: raw.base_commit,
    problem_statement: raw.problem_statement,
    hints_text: raw.hints_text,
    version: raw.version,
    dataset,
  };
}

export function loadSweBenchInstancesFromJsonl(
  jsonlPath: string,
  dataset: SweBenchDatasetName = "princeton-nlp/SWE-bench_Lite",
  limit?: number
): SanitizedSweBenchTask[] {
  const rawContent = fs.readFileSync(jsonlPath, "utf8");
  const lines = rawContent.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const parsed: SanitizedSweBenchTask[] = [];
  for (const line of lines) {
    if (limit !== undefined && parsed.length >= limit) break;
    const record = JSON.parse(line) as SweBenchRawDatasetRecord;
    parsed.push(sanitizeInstanceForAgent(record, dataset));
  }
  return parsed;
}

/**
 * Prepares an isolated temporary Git workspace checked out to the exact `base_commit`.
 * Never mounts host secret environment variables or edits the original source repository directly.
 */
export function prepareIsolatedGitWorkspace(params: {
  sourceRepoDir: string;
  baseCommit: string;
  instanceId: string;
  parentDir?: string;
}): string {
  const baseDir = params.parentDir || os.tmpdir();
  const safeId = params.instanceId.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 60);
  const workDir = fs.mkdtempSync(path.join(baseDir, `swebench-${safeId}-`));
  const env = buildSanitizedSubprocessEnv();

  execFileSync("git", ["clone", "--quiet", path.resolve(/*turbopackIgnore: true*/ params.sourceRepoDir), workDir], { env });
  execFileSync("git", ["checkout", "--quiet", "--force", params.baseCommit], {
    cwd: workDir,
    env,
  });

  // Remove any accidental untracked .env* files if present in clone
  for (const fname of [".env", ".env.local", ".env.production"]) {
    const fpath = path.join(/*turbopackIgnore: true*/ workDir, fname);
    if (fs.existsSync(/*turbopackIgnore: true*/ fpath)) fs.unlinkSync(/*turbopackIgnore: true*/ fpath);
  }

  return workDir;
}

/**
 * Extracts and validates the unified git diff produced inside the isolated workspace.
 */
export function extractValidatedGitPatch(workspaceDir: string): {
  patch: string;
  valid: boolean;
  modifiedFiles: string[];
  reason?: string;
} {
  const env = buildSanitizedSubprocessEnv();
  // Stage intent-to-add for new source files excluding lockfiles/secrets
  const untracked = execFileSync("git", ["ls-files", "--others", "--exclude-standard"], {
    cwd: workspaceDir,
    env,
    encoding: "utf8",
  })
    .split(/\r?\n/)
    .filter((f) => f && !/^\.env|node_modules\//.test(f));

  for (const file of untracked) {
    execFileSync("git", ["add", "-N", "--", file], { cwd: workspaceDir, env });
  }

  const diff = execFileSync("git", ["diff", "--binary", "HEAD"], {
    cwd: workspaceDir,
    env,
    encoding: "utf8",
  });

  const nameOnly = execFileSync("git", ["diff", "--name-only", "HEAD"], {
    cwd: workspaceDir,
    env,
    encoding: "utf8",
  })
    .split(/\r?\n/)
    .filter(Boolean);

  const safeDiff = redactSecrets(diff);
  if (!safeDiff.trim()) {
    return { patch: "", valid: false, modifiedFiles: [], reason: "Empty diff: no modifications were made." };
  }

  const hasHeader = /^diff --git a\/.+ b\/.+/m.test(safeDiff) && /^---\s+/m.test(safeDiff) && /^\+\+\+\s+/m.test(safeDiff);
  return {
    patch: safeDiff.endsWith("\n") ? safeDiff : `${safeDiff}\n`,
    valid: hasHeader,
    modifiedFiles: nameOnly,
    reason: hasHeader ? undefined : "Diff is missing valid unified diff headers.",
  };
}

export async function runSweBenchInstance(params: {
  task: SanitizedSweBenchTask;
  sourceRepoDir: string;
  orchestrator: AgentOrchestrator;
  actor: AgentRuntimeActor;
  providerId: AgentProviderId;
  modelId: string;
  apiKey: string;
  customBaseUrl?: string;
  reasoningLevel?: AgentReasoningLevel;
  client: any;
  efficiencyConfig?: AgentEfficiencyConfig;
  cleanupWorkspace?: boolean;
}): Promise<{
  prediction: SweBenchPredictionRecord;
  trace: SweBenchExecutionTrace;
}> {
  const efficiency = params.efficiencyConfig || DEFAULT_EFFICIENCY_CONFIG;
  const reasoningLevel = params.reasoningLevel || "high";
  const workDir = prepareIsolatedGitWorkspace({
    sourceRepoDir: params.sourceRepoDir,
    baseCommit: params.task.base_commit,
    instanceId: params.task.instance_id,
  });

  const startedAt = new Date().toISOString();
  try {
    const prompt = [
      `Solve SWE-bench issue "${params.task.instance_id}" (${params.task.repo} @ ${params.task.base_commit}).`,
      `Use coding tools (repo_map, repo_search, repo_read_file, repo_edit_file, repo_run_command, repo_git_inspect) to inspect the codebase, reproduce the issue, implement the smallest correct fix, and verify tests pass.`,
      "",
      "PROBLEM STATEMENT:",
      params.task.problem_statement,
      params.task.hints_text ? `\nHINTS:\n${params.task.hints_text}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const run = await params.orchestrator.startRun({
      actor: params.actor,
      prompt,
      providerId: params.providerId,
      modelId: params.modelId,
      apiKey: params.apiKey,
      customBaseUrl: params.customBaseUrl,
      mode: "turbo",
      reasoningLevel,
      requireHighRiskConfirmation: false,
      client: params.client,
      limits: { maxIterations: 12 },
      initialWorkingMemory: { __codingWorkspaceRoot: workDir },
    });

    const patchInfo = extractValidatedGitPatch(workDir);

    const filesInspected: string[] = [];
    const commandsExecuted: Array<{ command: string; exitCode: number | null; durationMs: number }> = [];
    const testsExecuted: string[] = [];
    const testResultsSummary: string[] = [];

    for (const tc of run.toolHistory) {
      if (tc.fnName === "repo_read_file" && typeof tc.args?.filePath === "string") {
        filesInspected.push(tc.args.filePath);
      } else if (tc.fnName === "repo_batch_inspect" && Array.isArray(tc.args?.reads)) {
        for (const r of tc.args.reads as any[]) {
          if (typeof r?.filePath === "string") filesInspected.push(r.filePath);
        }
      } else if (tc.fnName === "repo_run_command") {
        const execName = String(tc.args?.executable || "cmd");
        const cmdArgs = Array.isArray(tc.args?.args) ? (tc.args.args as string[]).join(" ") : "";
        const fullCmd = `${execName} ${cmdArgs}`.trim();
        const exitCode = typeof (tc.dataSummary as any)?.exitCode === "number" ? (tc.dataSummary as any).exitCode : tc.success ? 0 : 1;
        commandsExecuted.push({ command: fullCmd, exitCode, durationMs: tc.durationMs });
        if (/\b(test|pytest|vitest|jest|tsx)\b/i.test(fullCmd)) {
          testsExecuted.push(fullCmd);
          testResultsSummary.push(`${fullCmd} -> exit ${exitCode} (${tc.message})`);
        }
      }
    }

    const modelName = `${params.providerId}/${params.modelId}`;
    const prediction: SweBenchPredictionRecord = {
      instance_id: params.task.instance_id,
      model_name_or_path: modelName,
      model_patch: patchInfo.patch,
    };

    const completionStatus: SweBenchExecutionTrace["completionStatus"] =
      run.status === "failed"
        ? "failed"
        : patchInfo.valid
          ? "patch_generated"
          : "no_patch";

    // Strictly record operational trajectory & reproducibility metadata WITHOUT private CoT
    const trace: SweBenchExecutionTrace = {
      instanceId: params.task.instance_id,
      repo: params.task.repo,
      baseCommit: params.task.base_commit,
      filesInspected: Array.from(new Set(filesInspected)),
      commandsExecuted,
      filesModified: patchInfo.modifiedFiles,
      testsExecuted,
      testResultsSummary,
      finalPatch: patchInfo.patch,
      patchValid: patchInfo.valid,
      completionStatus,
      usage: run.usage,
      reproducibility: {
        agentVersion: AGENT_VERSION,
        runtimeVersion: `node-${process.version}`,
        instructionVersion: INSTRUCTION_VERSION,
        providerId: params.providerId,
        modelId: params.modelId,
        modelParams: {
          reasoningLevel,
          temperature: 0.15,
          maxIterations: 12,
        },
        toolVersions: {
          axesTools: AGENT_VERSION,
          git: "system",
        },
        datasetVersion: params.task.dataset,
        repoCommit: params.task.base_commit,
        sandboxConfig: {
          isolatedWorktree: true,
          secretEnvStripped: true,
          networkDisabledInSubprocess: false,
          commandTimeoutMs: 25_000,
        },
        executedAt: startedAt,
      },
      efficiencyConfig: efficiency,
    };

    return { prediction, trace };
  } finally {
    if (params.cleanupWorkspace !== false) {
      fs.rmSync(workDir, { recursive: true, force: true });
    }
  }
}

export function writePredictionsJsonl(
  outputPath: string,
  predictions: SweBenchPredictionRecord[]
): void {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  const lines = predictions.map((p) => JSON.stringify(p)).join("\n");
  fs.writeFileSync(outputPath, lines ? `${lines}\n` : "", "utf8");
}

export function writeExecutionTraceMarkdown(
  outputDir: string,
  trace: SweBenchExecutionTrace
): string {
  fs.mkdirSync(outputDir, { recursive: true });
  const safeId = trace.instanceId.replace(/[^a-zA-Z0-9._-]/g, "_");
  const jsonPath = path.join(outputDir, `${safeId}.trace.json`);
  const mdPath = path.join(outputDir, `${safeId}.trace.md`);

  fs.writeFileSync(jsonPath, JSON.stringify(trace, null, 2), "utf8");

  const md = [
    `# SWE-bench Execution Trace: ${trace.instanceId}`,
    `- **Repository:** ${trace.repo} @ \`${trace.baseCommit}\``,
    `- **Status:** ${trace.completionStatus} (validPatch=${trace.patchValid})`,
    `- **Model:** ${trace.reproducibility.providerId}/${trace.reproducibility.modelId}`,
    `- **Tokens:** input=${trace.usage.inputTokens}, cached=${trace.usage.cachedInputTokens}, output=${trace.usage.outputTokens}, cost=$${trace.usage.estimatedCostUsd.toFixed(6)} (${trace.usage.usageSource})`,
    "",
    "## Files Inspected",
    ...(trace.filesInspected.length ? trace.filesInspected.map((f) => `- \`${f}\``) : ["- (none)"]),
    "",
    "## Commands Executed",
    ...(trace.commandsExecuted.length
      ? trace.commandsExecuted.map((c) => `- \`${c.command}\` -> exit=${c.exitCode} (${c.durationMs}ms)`)
      : ["- (none)"]),
    "",
    "## Files Modified",
    ...(trace.filesModified.length ? trace.filesModified.map((f) => `- \`${f}\``) : ["- (none)"]),
    "",
    "## Test Results",
    ...(trace.testResultsSummary.length ? trace.testResultsSummary.map((t) => `- ${t}`) : ["- (none)"]),
    "",
    "## Final Patch",
    "```diff",
    trace.finalPatch || "(empty)",
    "```",
  ].join("\n");

  fs.writeFileSync(mdPath, md, "utf8");
  return mdPath;
}

/**
 * Ingests an official `python -m swebench.harness.run_evaluation` JSON output report.
 * Never claims tasks as resolved unless reported by the official evaluator output.
 */
export function ingestOfficialEvaluationReport(
  reportJson: Record<string, any>,
  runId: string,
  datasetName: SweBenchDatasetName = "princeton-nlp/SWE-bench_Lite"
): OfficialSweBenchEvaluationReport {
  const resolvedIds: string[] = Array.isArray(reportJson.resolved_ids) ? reportJson.resolved_ids : [];
  const unresolvedIds: string[] = Array.isArray(reportJson.unresolved_ids) ? reportJson.unresolved_ids : [];
  const errorIds: string[] = Array.isArray(reportJson.error_ids) ? reportJson.error_ids : [];
  const emptyPatchIds: string[] = Array.isArray(reportJson.empty_patch_ids) ? reportJson.empty_patch_ids : [];

  const totalInstances =
    Number(reportJson.total_instances) ||
    resolvedIds.length + unresolvedIds.length + errorIds.length + emptyPatchIds.length;
  const resolvedRatePct = totalInstances > 0 ? Number(((resolvedIds.length / totalInstances) * 100).toFixed(2)) : 0;

  return {
    runId,
    datasetName,
    totalInstances,
    resolvedIds,
    unresolvedIds,
    errorIds,
    emptyPatchIds,
    resolvedRatePct,
  };
}
