export type SupportedCodeLanguage =
  | "typescript"
  | "javascript"
  | "python"
  | "go"
  | "rust"
  | "sql"
  | "json"
  | "markdown"
  | "other";

export interface RepoSymbolEntry {
  name: string;
  kind: "function" | "class" | "interface" | "type" | "const" | "method" | "table";
  line: number;
  exported: boolean;
}

export interface RepoFileIndexEntry {
  path: string;
  language: SupportedCodeLanguage;
  sha256: string;
  mtimeMs: number;
  sizeBytes: number;
  lineCount: number;
  symbols: RepoSymbolEntry[];
  imports: string[];
  resolvedDeps: string[];
  isTestFile: boolean;
}

export interface RepoRankedFile {
  path: string;
  score: number;
  symbols: RepoSymbolEntry[];
  inDegree: number;
  isTestFile: boolean;
}

export interface RepoMapResult {
  workspaceRoot: string;
  totalIndexedFiles: number;
  includedFilesCount: number;
  estimatedTokens: number;
  tokenBudget: number;
  rankedFiles: RepoRankedFile[];
  renderedMap: string;
  incrementalStats: {
    reusedCachedFiles: number;
    reindexedFiles: number;
    removedFiles: number;
  };
}

export interface CompressedCommandOutput {
  command: string;
  cwd: string;
  exitCode: number | null;
  timedOut: boolean;
  durationMs: number;
  totalBytes: number;
  totalLines: number;
  truncated: boolean;
  extractedErrors: string[];
  summaryOutput: string;
  fullRedactedLog: string;
}

export interface AgentEfficiencyConfig {
  enablePromptCaching: boolean;
  enableDeferredToolLoading: boolean;
  enableRepositoryMap: boolean;
  enableIncrementalIndexing: boolean;
  enableContextDeduplication: boolean;
  enableToolOutputFiltering: boolean;
  enableProgrammaticToolExecution: boolean;
  enableConversationCondensation: boolean;
  enableSelectiveCompression: boolean;
  contextPolicy: {
    mode: "adaptive" | "quality_first" | "economy";
    preserveRecentEvents: boolean;
    preserveExactTechnicalIdentifiers: boolean;
    preserveUserRequirements: boolean;
    preserveValidationEvidence: boolean;
  };
  toolPolicy: {
    discoveryMode: "dynamic" | "preloaded";
    batchReadOnlyOperations: boolean;
    preserveAuditLogs: boolean;
  };
  compressionPolicy: {
    mode: "disabled" | "selective";
    protectSourceCode: boolean;
    protectTechnicalIdentifiers: boolean;
    verifySemanticPreservation: boolean;
  };
  budgetPolicy: {
    mode: "adaptive";
    preserveOutputReserve: boolean;
    useProviderActualContextLimits: boolean;
    preventRunawayExecution: boolean;
  };
}
