import crypto from "crypto";
import { execFile } from "child_process";
import fs from "fs";
import path from "path";
import { redactSecrets } from "../audit/trace";
import { TaskDeduplicationTracker } from "./efficiency";
import type { CompressedCommandOutput } from "./types";

const BLOCKED_SECRET_FILE_RE = /(?:^|\/)(?:\.env(?:\.(?!example\b)[^/]*)?|\.npmrc|\.netrc|id_rsa|id_ed25519|.*service[-_]?account.*\.json|[^/]+\.(?:pem|key|p12|pfx))$/i;

const FORBIDDEN_ENV_RE = /(?:KEY|SECRET|TOKEN|PASSWORD|PASS|AUTH|CREDENTIAL|DATABASE|SUPABASE|POSTGRES|MONGO|REDIS|AWS|STRIPE|PAYPAL|PRIVATE)/i;

/**
 * Resolves a path strictly inside `workspaceRoot`.
 * Prevents `..` directory traversal, absolute host path escapes, symlink escapes outside the jail,
 * and direct access to credential/secret files (.env, .env.local, *.pem, *.key, service-account json).
 */
export function resolveSandboxedPath(
  workspaceRoot: string,
  requestedPath: string
): { absPath: string; relPath: string } {
  const rootReal = fs.realpathSync(path.resolve(workspaceRoot));
  const cleaned = String(requestedPath || ".").trim().replace(/\\/g, "/");

  if (path.isAbsolute(cleaned) && !cleaned.startsWith(rootReal + "/")) {
    throw new Error(`Access denied: absolute path outside workspace "${requestedPath}".`);
  }

  const candidate = path.resolve(rootReal, cleaned.replace(/^\/+/, ""));
  const rel = path.relative(rootReal, candidate).replace(/\\/g, "/");
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error(`Path traversal blocked outside workspace root: "${requestedPath}".`);
  }

  if (BLOCKED_SECRET_FILE_RE.test(rel)) {
    throw new Error(`Security policy blocked access to secret/credential file "${rel}".`);
  }

  // Verify existing parent or target via realpath to defeat symlink escapes
  let checkPath = candidate;
  while (!fs.existsSync(checkPath) && checkPath !== rootReal) {
    const parent = path.dirname(checkPath);
    if (parent === checkPath) break;
    checkPath = parent;
  }
  if (fs.existsSync(checkPath)) {
    const realTarget = fs.realpathSync(checkPath);
    const realRel = path.relative(rootReal, realTarget).replace(/\\/g, "/");
    if (realRel.startsWith("..") || path.isAbsolute(realRel)) {
      throw new Error(`Symlink escape blocked outside workspace root: "${requestedPath}".`);
    }
  }

  return { absPath: candidate, relPath: rel || "." };
}

/**
 * Constructs a secret-free environment dictionary for sandboxed coding subprocesses.
 * Strips ALL API keys, database URLs, Supabase/Vault secrets, and credentials.
 */
export function buildSanitizedSubprocessEnv(
  sourceEnv: Record<string, string | undefined> = process.env
): NodeJS.ProcessEnv {
  const out: Record<string, string> = {
    NODE_ENV: "test",
    CI: "true",
    GIT_TERMINAL_PROMPT: "0",
    NO_COLOR: "1",
  };
  const SAFE_ALLOWLIST = new Set(["PATH", "HOME", "TMPDIR", "TEMP", "TMP", "LANG", "LC_ALL", "TERM", "USER"]);
  for (const [k, v] of Object.entries(sourceEnv)) {
    if (typeof v !== "string") continue;
    if (FORBIDDEN_ENV_RE.test(k)) continue;
    if (SAFE_ALLOWLIST.has(k)) {
      out[k] = v;
    }
  }
  return out as NodeJS.ProcessEnv;
}

/**
 * Intelligent Tool Output Processor for terminal / test / build output:
 * - Redacts secrets
 * - Preserves failed test names, TS compiler diagnostics, AssertionError, Error:, and stack frames
 * - Truncates oversized passing chatter with head/tail bounds while retaining full redacted log
 */
export function compressTerminalOutput(params: {
  command: string;
  cwd: string;
  exitCode: number | null;
  timedOut: boolean;
  durationMs: number;
  rawStdout: string;
  rawStderr: string;
  maxSummaryChars?: number;
}): CompressedCommandOutput {
  const maxChars = params.maxSummaryChars ?? 5500;
  const combinedRaw = [params.rawStdout, params.rawStderr].filter(Boolean).join("\n").trim();
  const fullRedactedLog = redactSecrets(combinedRaw);
  const lines = fullRedactedLog.split("\n");
  const totalBytes = Buffer.byteLength(fullRedactedLog, "utf8");

  const errorLineIndices: number[] = [];
  const ERROR_RE =
    /(?:error\s+TS\d+|Error:|TypeError:|ReferenceError:|SyntaxError:|AssertionError|FAIL\b|FAILED\b|not ok \d+|ERR_TEST_FAILURE|Traceback \(most recent call last\)|^\s+at\s+.+:\d+:\d+)/i;

  for (let i = 0; i < lines.length; i++) {
    if (ERROR_RE.test(lines[i])) {
      errorLineIndices.push(i);
    }
  }

  const extractedBlocks = new Set<number>();
  for (const idx of errorLineIndices.slice(0, 35)) {
    for (let j = Math.max(0, idx - 2); j <= Math.min(lines.length - 1, idx + 4); j++) {
      extractedBlocks.add(j);
    }
  }
  const extractedErrors = Array.from(extractedBlocks)
    .sort((a, b) => a - b)
    .map((idx) => lines[idx])
    .slice(0, 80);

  if (fullRedactedLog.length <= maxChars) {
    return {
      command: params.command,
      cwd: params.cwd,
      exitCode: params.exitCode,
      timedOut: params.timedOut,
      durationMs: params.durationMs,
      totalBytes,
      totalLines: lines.length,
      truncated: false,
      extractedErrors,
      summaryOutput: fullRedactedLog,
      fullRedactedLog,
    };
  }

  const head = lines.slice(0, 15).join("\n");
  const tail = lines.slice(-25).join("\n");
  const errorSection =
    extractedErrors.length > 0
      ? `\n--- [EXTRACTED DIAGNOSTICS & FAILURES (${extractedErrors.length} lines)] ---\n${extractedErrors.join("\n")}\n`
      : "";

  const summary = `${head}\n... [omitted verbose log; ${lines.length} total lines, ${totalBytes} bytes] ...${errorSection}\n--- [TAIL] ---\n${tail}`;
  return {
    command: params.command,
    cwd: params.cwd,
    exitCode: params.exitCode,
    timedOut: params.timedOut,
    durationMs: params.durationMs,
    totalBytes,
    totalLines: lines.length,
    truncated: true,
    extractedErrors,
    summaryOutput: summary.slice(0, maxChars + 1200),
    fullRedactedLog,
  };
}

/**
 * Executes an executable + args array (no unrestricted arbitrary shell piping) inside a jailed workspace
 * with strict timeout, memory/buffer caps, and stripped environment secrets.
 */
export function executeSandboxedCommand(params: {
  workspaceRoot: string;
  executable: string;
  args: string[];
  timeoutMs?: number;
  signal?: AbortSignal;
}): Promise<CompressedCommandOutput> {
  const ALLOWED_BINS = new Set([
    "git",
    "node",
    "npm",
    "npx",
    "bun",
    "tsc",
    "eslint",
    "tsx",
    "python",
    "python3",
    "pytest",
    "rg",
  ]);
  const binName = path.basename(params.executable);
  if (!ALLOWED_BINS.has(binName)) {
    return Promise.resolve({
      command: `${params.executable} ${params.args.join(" ")}`,
      cwd: params.workspaceRoot,
      exitCode: 126,
      timedOut: false,
      durationMs: 0,
      totalBytes: 0,
      totalLines: 0,
      truncated: false,
      extractedErrors: [`Executable "${binName}" is outside sandbox allowlist.`],
      summaryOutput: `Blocked by sandbox: executable "${binName}" is not in allowed dev tool list (${Array.from(ALLOWED_BINS).join(", ")}).`,
      fullRedactedLog: "",
    });
  }

  // Block dangerous shell metacharacters or env printing args
  const joinedArgs = params.args.join(" ");
  if (/process\.env|\bos\.environ\b|printenv|\/etc\/passwd/i.test(joinedArgs)) {
    return Promise.resolve({
      command: `${binName} ${joinedArgs}`,
      cwd: params.workspaceRoot,
      exitCode: 126,
      timedOut: false,
      durationMs: 0,
      totalBytes: 0,
      totalLines: 0,
      truncated: false,
      extractedErrors: ["Blocked inspection of process environment or host system files."],
      summaryOutput: "Blocked by sandbox security policy.",
      fullRedactedLog: "",
    });
  }

  const rootReal = fs.realpathSync(path.resolve(params.workspaceRoot));
  const timeoutMs = Math.min(60_000, Math.max(1_000, params.timeoutMs ?? 25_000));
  const started = Date.now();

  return new Promise((resolve) => {
    const child = execFile(
      params.executable,
      params.args,
      {
        cwd: rootReal,
        env: buildSanitizedSubprocessEnv(),
        timeout: timeoutMs,
        maxBuffer: 2 * 1024 * 1024,
        shell: false,
        encoding: "utf8",
      },
      (err: Error | null, stdout: string, stderr: string) => {
        const durationMs = Date.now() - started;
        const timedOut = Boolean((err as any)?.killed && (err as any)?.signal === "SIGTERM");
        const exitCode =
          typeof (err as any)?.code === "number"
            ? (err as any).code
            : err
              ? 1
              : 0;
        resolve(
          compressTerminalOutput({
            command: `${binName} ${params.args.join(" ")}`.trim(),
            cwd: rootReal,
            exitCode,
            timedOut,
            durationMs,
            rawStdout: String(stdout || ""),
            rawStderr: String(stderr || ""),
          })
        );
      }
    );

    if (params.signal) {
      const onAbort = () => {
        try {
          child.kill("SIGTERM");
        } catch {
          // ignore
        }
      };
      if (params.signal.aborted) onAbort();
      else params.signal.addEventListener("abort", onAbort, { once: true });
    }
  });
}

export function readWorkspaceFileSlice(params: {
  workspaceRoot: string;
  filePath: string;
  startLine?: number;
  endLine?: number;
  dedupTracker?: TaskDeduplicationTracker;
  forceRefresh?: boolean;
}): {
  relPath: string;
  sha256: string;
  totalLines: number;
  startLine: number;
  endLine: number;
  deduplicated: boolean;
  content: string;
} {
  const { absPath, relPath } = resolveSandboxedPath(params.workspaceRoot, params.filePath);
  if (!fs.existsSync(absPath) || fs.statSync(absPath).isDirectory()) {
    throw new Error(`File not found: ${relPath}`);
  }
  const raw = fs.readFileSync(absPath, "utf8");
  const sha256 = crypto.createHash("sha256").update(raw).digest("hex");
  const lines = raw.split("\n");
  const startLine = Math.max(1, params.startLine ?? 1);
  const endLine = Math.min(lines.length, params.endLine ?? Math.min(lines.length, startLine + 219));
  const rangeKey = `${startLine}-${endLine}`;

  if (!params.forceRefresh && params.dedupTracker?.hasUnchangedRead(relPath, sha256, rangeKey)) {
    return {
      relPath,
      sha256,
      totalLines: lines.length,
      startLine,
      endLine,
      deduplicated: true,
      content: `[Unchanged since earlier read in this run: ${relPath}:${startLine}-${endLine} (sha256:${sha256.slice(0, 10)})]`,
    };
  }

  params.dedupTracker?.recordFileRead(relPath, sha256, rangeKey);
  const slice = lines
    .slice(startLine - 1, endLine)
    .map((text, idx) => `${startLine + idx}: ${text}`)
    .join("\n");

  return {
    relPath,
    sha256,
    totalLines: lines.length,
    startLine,
    endLine,
    deduplicated: false,
    content: redactSecrets(slice),
  };
}

export function searchWorkspaceCode(params: {
  workspaceRoot: string;
  query: string;
  pathPrefix?: string;
  maxMatches?: number;
}): Array<{ path: string; line: number; snippet: string }> {
  const maxMatches = Math.min(80, Math.max(1, params.maxMatches ?? 30));
  const base = params.pathPrefix
    ? resolveSandboxedPath(params.workspaceRoot, params.pathPrefix).absPath
    : fs.realpathSync(path.resolve(params.workspaceRoot));

  const rootReal = fs.realpathSync(path.resolve(params.workspaceRoot));
  const SKIP = new Set([".git", "node_modules", ".next", "dist", "build", "vendor", "coverage"]);
  const matches: Array<{ path: string; line: number; snippet: string }> = [];
  let regex: RegExp;
  try {
    regex = new RegExp(params.query, "i");
  } catch {
    const escaped = params.query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    regex = new RegExp(escaped, "i");
  }

  function walk(dir: string) {
    if (matches.length >= maxMatches) return;
    let items: fs.Dirent[];
    try {
      items = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const item of items) {
      if (matches.length >= maxMatches) break;
      const full = path.join(dir, item.name);
      const rel = path.relative(rootReal, full).replace(/\\/g, "/");
      if (item.isDirectory()) {
        if (!SKIP.has(item.name)) walk(full);
      } else if (item.isFile()) {
        if (BLOCKED_SECRET_FILE_RE.test(rel)) continue;
        if (!/\.(?:ts|tsx|js|jsx|mjs|py|go|rs|sql|json|md|css|txt)$/i.test(item.name)) continue;
        try {
          const stat = fs.statSync(full);
          if (stat.size > 300_000) continue;
          const lines = fs.readFileSync(full, "utf8").split("\n");
          for (let i = 0; i < lines.length; i++) {
            if (regex.test(lines[i])) {
              matches.push({
                path: rel,
                line: i + 1,
                snippet: redactSecrets(lines[i].trim().slice(0, 180)),
              });
              if (matches.length >= maxMatches) break;
            }
          }
        } catch {
          // skip unreadable binary
        }
      }
    }
  }

  walk(base);
  return matches;
}

export function applyWorkspaceFileEdit(params: {
  workspaceRoot: string;
  action: "create" | "replace" | "delete";
  filePath: string;
  content?: string;
  targetText?: string;
  replacementText?: string;
  dedupTracker?: TaskDeduplicationTracker;
}): { relPath: string; action: string; bytesWritten?: number } {
  const { absPath, relPath } = resolveSandboxedPath(params.workspaceRoot, params.filePath);

  if (params.action === "delete") {
    if (!fs.existsSync(absPath)) throw new Error(`Cannot delete missing file: ${relPath}`);
    fs.unlinkSync(absPath);
    params.dedupTracker?.invalidateFile(relPath);
    return { relPath, action: "deleted" };
  }

  if (params.action === "create") {
    if (params.content === undefined) throw new Error("content is required for create action.");
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, params.content, "utf8");
    params.dedupTracker?.invalidateFile(relPath);
    return { relPath, action: "created", bytesWritten: Buffer.byteLength(params.content, "utf8") };
  }

  if (!fs.existsSync(absPath)) throw new Error(`Target file not found: ${relPath}`);
  if (!params.targetText || params.replacementText === undefined) {
    throw new Error("targetText and replacementText are required for replace action.");
  }

  const current = fs.readFileSync(absPath, "utf8");
  const idx = current.indexOf(params.targetText);
  if (idx === -1) {
    throw new Error(`targetText was not found verbatim in "${relPath}". Re-read the exact lines before editing.`);
  }
  const secondIdx = current.indexOf(params.targetText, idx + 1);
  if (secondIdx !== -1) {
    throw new Error(`targetText matched multiple locations in "${relPath}". Provide more surrounding context for an exact unique edit.`);
  }

  const updated =
    current.slice(0, idx) + params.replacementText + current.slice(idx + params.targetText.length);
  fs.writeFileSync(absPath, updated, "utf8");
  params.dedupTracker?.invalidateFile(relPath);
  return { relPath, action: "replaced", bytesWritten: Buffer.byteLength(updated, "utf8") };
}
