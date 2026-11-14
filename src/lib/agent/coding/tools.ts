import path from "path";
import { z } from "zod";
import type { AgentToolDefinition, AgentToolExecutionContext, AgentToolResult } from "../types";
import { TaskDeduplicationTracker } from "./efficiency";
import { RepositoryIndexer } from "./repo-map";
import {
  applyWorkspaceFileEdit,
  executeSandboxedCommand,
  readWorkspaceFileSlice,
  searchWorkspaceCode,
} from "./sandbox";
import {
  isStoreCompanionOnline,
  executeToolOnLocalCompanion,
} from "../execution/local-transport";

function getWorkspaceRoot(ctx: AgentToolExecutionContext): string {
  const override = ctx.workingMemory?.__codingWorkspaceRoot;
  return typeof override === "string" && override.trim()
    ? path.resolve(override)
    : process.cwd();
}

function getIndexer(ctx: AgentToolExecutionContext): RepositoryIndexer {
  const root = getWorkspaceRoot(ctx);
  if (!ctx.workingMemory) ctx.workingMemory = {};
  const existing = ctx.workingMemory.__repoIndexer as RepositoryIndexer | undefined;
  const existingRoot = ctx.workingMemory.__repoIndexerRoot;
  if (existing && existingRoot === root) return existing;
  const fresh = new RepositoryIndexer(root);
  ctx.workingMemory.__repoIndexer = fresh;
  ctx.workingMemory.__repoIndexerRoot = root;
  return fresh;
}

function getDedupTracker(ctx: AgentToolExecutionContext): TaskDeduplicationTracker {
  if (!ctx.workingMemory) ctx.workingMemory = {};
  if (!(ctx.workingMemory.__readDedupTracker instanceof TaskDeduplicationTracker)) {
    ctx.workingMemory.__readDedupTracker = new TaskDeduplicationTracker();
  }
  return ctx.workingMemory.__readDedupTracker as TaskDeduplicationTracker;
}

/**
 * Route tool execution:
 * 1. If user's desktop companion is connected, dispatches to companion.
 * 2. If running under test suite with explicit workspace root, executes in-process sandbox.
 * 3. Otherwise prompts user to connect their desktop companion in Developer Settings.
 */
async function routeToolExecution(
  toolName: string,
  args: any,
  ctx: AgentToolExecutionContext,
  localFallbackFn: () => Promise<AgentToolResult> | AgentToolResult
): Promise<AgentToolResult> {
  const storeId = ctx.actor.storeId;
  const isOnline = isStoreCompanionOnline(storeId);
  const isTestingOverride = Boolean(
    ctx.workingMemory?.__forceLocalInProcess ||
    ctx.workingMemory?.__codingWorkspaceRoot
  );

  if (isOnline) {
    return executeToolOnLocalCompanion({
      storeId,
      toolName,
      args,
      timeoutMs: 65_000,
      signal: ctx.signal,
    });
  }

  if (isTestingOverride) {
    return localFallbackFn();
  }

  return {
    success: false,
    errorCode: "NOT_FOUND",
    message:
      "Axes Agent execution is configured to run on your personal computer. " +
      "Please connect your desktop companion in Developer Settings → Agent Devices to execute local repository and terminal commands.",
  };
}

export function createCodingTools(): AgentToolDefinition<any>[] {
  const repoMapSchema = z.object({
    query: z.string().max(300).optional(),
    focusFiles: z.array(z.string()).max(20).optional(),
    maxTokens: z.number().int().min(200).max(4000).optional(),
  });
  const repoMapTool: AgentToolDefinition<typeof repoMapSchema> = {
    name: "coding.repo_map",
    fnName: "repo_map",
    namespace: "coding.repo",
    description:
      "Generate an incremental, PageRank-ranked, token-budgeted Repository Map showing key files, dependency centrality, exported symbols, and exact line numbers.",
    inputSchema: repoMapSchema,
    requiredPermissions: [],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 12_000,
    auditPolicy: "none",
    keywords: ["repo map", "repository", "architecture", "symbols", "dependencies", "codebase"],
    handler: async (args, ctx) => {
      return routeToolExecution("coding.repo_map", args, ctx, () => {
        const indexer = getIndexer(ctx);
        const map = indexer.generateRepoMap({
          query: args.query,
          focusFiles: args.focusFiles,
          maxTokens: args.maxTokens,
        });
        return {
          success: true,
          message: `Generated Repo Map covering ${map.includedFilesCount}/${map.totalIndexedFiles} indexed files (~${map.estimatedTokens} tokens; reused=${map.incrementalStats.reusedCachedFiles}, reindexed=${map.incrementalStats.reindexedFiles}).`,
          data: map,
        };
      });
    },
  };

  const readFileSchema = z.object({
    filePath: z.string().min(1).max(300),
    startLine: z.number().int().min(1).optional(),
    endLine: z.number().int().min(1).optional(),
    forceRefresh: z.boolean().optional(),
  });
  const readFileTool: AgentToolDefinition<typeof readFileSchema> = {
    name: "coding.repo_read_file",
    fnName: "repo_read_file",
    namespace: "coding.repo",
    description:
      "Read a bounded, line-numbered source slice inside the workspace jail with SHA-256 read deduplication. Automatically blocks credential files (.env, keys).",
    inputSchema: readFileSchema,
    requiredPermissions: [],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 8000,
    auditPolicy: "none",
    keywords: ["read file", "source code", "inspect", "lines"],
    handler: async (args, ctx) => {
      return routeToolExecution("coding.repo_read_file", args, ctx, () => {
        try {
          const res = readWorkspaceFileSlice({
            workspaceRoot: getWorkspaceRoot(ctx),
            filePath: args.filePath,
            startLine: args.startLine,
            endLine: args.endLine,
            dedupTracker: getDedupTracker(ctx),
            forceRefresh: args.forceRefresh,
          });
          return {
            success: true,
            message: `Read ${res.relPath}:${res.startLine}-${res.endLine} (${res.totalLines} total lines${res.deduplicated ? ", deduplicated" : ""}).`,
            data: res,
          };
        } catch (err) {
          return {
            success: false,
            errorCode:
              err instanceof Error && /blocked|denied|traversal/i.test(err.message)
                ? "PERMISSION_DENIED"
                : "NOT_FOUND",
            message: err instanceof Error ? err.message : String(err),
          };
        }
      });
    },
  };

  const searchSchema = z.object({
    query: z.string().min(1).max(200),
    pathPrefix: z.string().max(200).optional(),
    maxMatches: z.number().int().min(1).max(80).optional(),
  });
  const searchTool: AgentToolDefinition<typeof searchSchema> = {
    name: "coding.repo_search",
    fnName: "repo_search",
    namespace: "coding.repo",
    description: "Search symbols, references, or text patterns across repository files inside workspace bounds.",
    inputSchema: searchSchema,
    requiredPermissions: [],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 10_000,
    auditPolicy: "none",
    keywords: ["search", "grep", "symbol", "references", "find"],
    handler: async (args, ctx) => {
      return routeToolExecution("coding.repo_search", args, ctx, () => {
        try {
          const matches = searchWorkspaceCode({
            workspaceRoot: getWorkspaceRoot(ctx),
            query: args.query,
            pathPrefix: args.pathPrefix,
            maxMatches: args.maxMatches,
          });
          return {
            success: true,
            message: `Found ${matches.length} match(es) for "${args.query}".`,
            data: { matches },
          };
        } catch (err) {
          return {
            success: false,
            errorCode: "PERMISSION_DENIED",
            message: err instanceof Error ? err.message : String(err),
          };
        }
      });
    },
  };

  const batchInspectSchema = z.object({
    reads: z
      .array(
        z.object({
          filePath: z.string().min(1),
          startLine: z.number().int().min(1).optional(),
          endLine: z.number().int().min(1).optional(),
        })
      )
      .max(6)
      .optional(),
    searches: z.array(z.string().min(1).max(160)).max(4).optional(),
  });
  const batchInspectTool: AgentToolDefinition<typeof batchInspectSchema> = {
    name: "coding.repo_batch_inspect",
    fnName: "repo_batch_inspect",
    namespace: "coding.repo",
    description:
      "Programmatically execute multiple read-only file slices and symbol searches in a single turn to save tool calls and tokens.",
    inputSchema: batchInspectSchema,
    requiredPermissions: [],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 12_000,
    auditPolicy: "none",
    keywords: ["batch read", "programmatic", "multi file", "inspect"],
    handler: async (args, ctx) => {
      return routeToolExecution("coding.repo_batch_inspect", args, ctx, () => {
        const root = getWorkspaceRoot(ctx);
        const dedup = getDedupTracker(ctx);
        const readResults = (args.reads || []).map((r) => {
          try {
            return { ok: true, ...readWorkspaceFileSlice({ workspaceRoot: root, ...r, dedupTracker: dedup }) };
          } catch (err) {
            return { ok: false, filePath: r.filePath, error: err instanceof Error ? err.message : String(err) };
          }
        });
        const searchResults = (args.searches || []).map((q) => ({
          query: q,
          matches: searchWorkspaceCode({ workspaceRoot: root, query: q, maxMatches: 12 }),
        }));
        return {
          success: true,
          message: `Completed batched inspection: ${readResults.length} read(s), ${searchResults.length} search(es).`,
          data: { reads: readResults, searches: searchResults },
        };
      });
    },
  };

  const editFileSchema = z.object({
    action: z.enum(["create", "replace", "delete"]),
    filePath: z.string().min(1).max(300),
    content: z.string().optional(),
    targetText: z.string().optional(),
    replacementText: z.string().optional(),
  });
  const editFileTool: AgentToolDefinition<typeof editFileSchema> = {
    name: "coding.repo_edit_file",
    fnName: "repo_edit_file",
    namespace: "coding.repo",
    description:
      "Safely create, update via exact unique targetText replacement, or delete a file inside the isolated coding workspace.",
    inputSchema: editFileSchema,
    requiredPermissions: ["settings.customize_smart_grid"],
    riskLevel: "high",
    idempotent: false,
    timeoutMs: 10_000,
    auditPolicy: "always",
    keywords: ["edit file", "patch", "write file", "refactor", "fix bug", "create file"],
    handler: async (args, ctx) => {
      return routeToolExecution("coding.repo_edit_file", args, ctx, () => {
        try {
          const res = applyWorkspaceFileEdit({
            workspaceRoot: getWorkspaceRoot(ctx),
            action: args.action,
            filePath: args.filePath,
            content: args.content,
            targetText: args.targetText,
            replacementText: args.replacementText,
            dedupTracker: getDedupTracker(ctx),
          });
          return {
            success: true,
            mutated: true,
            affectedEntity: { type: "file", id: res.relPath, name: res.relPath },
            message: `${res.action} "${res.relPath}" inside workspace.`,
            data: res,
          };
        } catch (err) {
          return {
            success: false,
            errorCode:
              err instanceof Error && /blocked|denied|traversal/i.test(err.message)
                ? "PERMISSION_DENIED"
                : "VALIDATION_ERROR",
            message: err instanceof Error ? err.message : String(err),
          };
        }
      });
    },
  };

  const gitInspectSchema = z.object({
    operation: z.enum(["status", "diff", "log"]),
    filePath: z.string().max(240).optional(),
    limit: z.number().int().min(1).max(30).optional(),
  });
  const gitInspectTool: AgentToolDefinition<typeof gitInspectSchema> = {
    name: "coding.repo_git_inspect",
    fnName: "repo_git_inspect",
    namespace: "coding.repo",
    description: "Inspect repository git status, unified diff, or recent commit log safely inside workspace.",
    inputSchema: gitInspectSchema,
    requiredPermissions: [],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 10_000,
    auditPolicy: "none",
    keywords: ["git", "diff", "status", "history", "commit"],
    handler: async (args, ctx) => {
      return routeToolExecution("coding.repo_git_inspect", args, ctx, async () => {
        const gitArgs =
          args.operation === "status"
            ? ["status", "--short"]
            : args.operation === "log"
              ? ["log", `-n${args.limit ?? 10}`, "--oneline"]
              : args.filePath
                ? ["diff", "--", args.filePath]
                : ["diff"];

        const out = await executeSandboxedCommand({
          workspaceRoot: getWorkspaceRoot(ctx),
          executable: "git",
          args: gitArgs,
          signal: ctx.signal,
        });
        return {
          success: out.exitCode === 0,
          errorCode: out.exitCode === 0 ? undefined : "EXTERNAL_ERROR",
          message: `git ${args.operation} exited with code ${out.exitCode}.`,
          data: { output: out.summaryOutput, exitCode: out.exitCode, truncated: out.truncated },
        };
      });
    },
  };

  const runCommandSchema = z.object({
    executable: z.enum(["node", "npm", "npx", "bun", "tsc", "eslint", "tsx", "python3", "pytest", "git"]),
    args: z.array(z.string().max(240)).max(24),
    timeoutMs: z.number().int().min(1000).max(60000).optional(),
  });
  const runCommandTool: AgentToolDefinition<typeof runCommandSchema> = {
    name: "coding.repo_run_command",
    fnName: "repo_run_command",
    namespace: "coding.repo",
    description:
      "Execute tests, typecheck, lint, or build commands inside an isolated workspace sandbox with stripped env secrets, timeout limits, and failure-preserving output compression.",
    inputSchema: runCommandSchema,
    requiredPermissions: ["apps.use_pos_apps"],
    riskLevel: "high",
    idempotent: false,
    timeoutMs: 65_000,
    auditPolicy: "always",
    keywords: ["run tests", "lint", "typecheck", "build", "terminal", "command", "tsc", "pytest"],
    handler: async (args, ctx) => {
      return routeToolExecution("coding.repo_run_command", args, ctx, async () => {
        const out = await executeSandboxedCommand({
          workspaceRoot: getWorkspaceRoot(ctx),
          executable: args.executable,
          args: args.args,
          timeoutMs: args.timeoutMs,
          signal: ctx.signal,
        });

        const ok = out.exitCode === 0 && !out.timedOut;
        return {
          success: ok,
          errorCode: ok ? undefined : out.timedOut ? "TIMEOUT" : "EXTERNAL_ERROR",
          message: `${out.command} exited ${out.exitCode} in ${out.durationMs}ms${out.truncated ? " (compressed; full log in artifact)" : ""}.`,
          data: {
            exitCode: out.exitCode,
            timedOut: out.timedOut,
            durationMs: out.durationMs,
            extractedErrors: out.extractedErrors,
            summaryOutput: out.summaryOutput,
          },
          artifacts: out.truncated
            ? [
                {
                  type: "command_log",
                  label: `${args.executable} full redacted log (${out.totalLines} lines)`,
                  content: out.fullRedactedLog,
                },
              ]
            : undefined,
        };
      });
    },
  };

  return [
    repoMapTool,
    readFileTool,
    searchTool,
    batchInspectTool,
    editFileTool,
    gitInspectTool,
    runCommandTool,
  ];
}
