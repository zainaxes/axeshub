import type { AgentProviderId, AgentRunRecord } from "../../types";
import type { AgentEfficiencyConfig } from "../../coding/types";

export type SweBenchDatasetName =
  | "princeton-nlp/SWE-bench_Lite"
  | "princeton-nlp/SWE-bench_Verified"
  | "local_fixture";

export interface SweBenchRawDatasetRecord {
  instance_id: string;
  repo: string;
  base_commit: string;
  problem_statement: string;
  hints_text?: string;
  created_at?: string;
  version?: string;
  environment_setup_commit?: string;
  patch?: string;
  test_patch?: string;
  FAIL_TO_PASS?: string | string[];
  PASS_TO_PASS?: string | string[];
}

export interface SanitizedSweBenchTask {
  instance_id: string;
  repo: string;
  base_commit: string;
  problem_statement: string;
  hints_text?: string;
  version?: string;
  dataset: SweBenchDatasetName;
}

export interface SweBenchPredictionRecord {
  instance_id: string;
  model_name_or_path: string;
  model_patch: string;
}

export interface SweBenchReproducibilityMetadata {
  agentVersion: string;
  runtimeVersion: string;
  instructionVersion: string;
  providerId: AgentProviderId;
  modelId: string;
  modelParams: {
    reasoningLevel: string;
    temperature: number;
    maxIterations: number;
  };
  toolVersions: Record<string, string>;
  datasetVersion: SweBenchDatasetName;
  repoCommit: string;
  sandboxConfig: {
    isolatedWorktree: boolean;
    secretEnvStripped: boolean;
    networkDisabledInSubprocess: boolean;
    commandTimeoutMs: number;
  };
  executedAt: string;
}

export interface SweBenchExecutionTrace {
  instanceId: string;
  repo: string;
  baseCommit: string;
  filesInspected: string[];
  commandsExecuted: Array<{ command: string; exitCode: number | null; durationMs: number }>;
  filesModified: string[];
  testsExecuted: string[];
  testResultsSummary: string[];
  finalPatch: string;
  patchValid: boolean;
  completionStatus: "patch_generated" | "no_patch" | "failed" | "timeout";
  usage: AgentRunRecord["usage"];
  reproducibility: SweBenchReproducibilityMetadata;
  efficiencyConfig: AgentEfficiencyConfig;
}

export interface OfficialSweBenchEvaluationReport {
  runId: string;
  datasetName: SweBenchDatasetName;
  totalInstances: number;
  resolvedIds: string[];
  unresolvedIds: string[];
  errorIds: string[];
  emptyPatchIds: string[];
  resolvedRatePct: number;
}
