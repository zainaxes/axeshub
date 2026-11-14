import fs from "fs";
import path from "path";
import crypto from "crypto";
import { execFile } from "child_process";
import { resolveWorkspacePath } from "./workspace";

const FORBIDDEN_ENV_RE = /(?:KEY|SECRET|TOKEN|PASSWORD|PASS|AUTH|CREDENTIAL|DATABASE|SUPABASE|POSTGRES|MONGO|REDIS|AWS|STRIPE|PAYPAL|PRIVATE)/i;

export function buildSanitizedEnv(): NodeJS.ProcessEnv {
  const out: Record<string, string> = {
    NODE_ENV: "development",
    CI: "true",
    GIT_TERMINAL_PROMPT: "0",
    NO_COLOR: "1",
  };
  const SAFE_ALLOWLIST = new Set(["PATH", "HOME", "USERPROFILE", "SYSTEMROOT", "WINDIR", "TEMP", "TMP", "LANG", "LC_ALL", "TERM", "USER"]);
  for (const [k, v] of Object.entries(process.env)) {
    if (typeof v !== "string") continue;
    if (FORBIDDEN_ENV_RE.test(k)) continue;
    if (SAFE_ALLOWLIST.has(k)) {
      out[k] = v;
    }
  }
  return out as NodeJS.ProcessEnv;
}

export function executeLocalCommand(params: {
  workspaceRoot: string;
  executable: string;
  args: string[];
  timeoutMs?: number;
}): Promise<{
  command: string;
  cwd: string;
  exitCode: number;
  timedOut: boolean;
  durationMs: number;
  summaryOutput: string;
}> {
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
      summaryOutput: `Blocked by local companion security policy: executable "${binName}" is not in allowed list (${Array.from(ALLOWED_BINS).join(", ")}).`,
    });
  }

  const rootReal = fs.realpathSync(path.resolve(params.workspaceRoot));
  const timeoutMs = Math.min(60_000, Math.max(1_000, params.timeoutMs ?? 25_000));
  const started = Date.now();

  return new Promise((resolve) => {
    execFile(
      params.executable,
      params.args,
      {
        cwd: rootReal,
        env: buildSanitizedEnv(),
        timeout: timeoutMs,
        maxBuffer: 2 * 1024 * 1024,
        shell: false,
        encoding: "utf8",
      },
      (err, stdout, stderr) => {
        const durationMs = Date.now() - started;
        const timedOut = Boolean((err as any)?.killed && (err as any)?.signal === "SIGTERM");
        const exitCode =
          typeof (err as any)?.code === "number"
            ? (err as any).code
            : err
              ? 1
              : 0;
        const rawOutput = [stdout, stderr].filter(Boolean).join("\n").trim();
        resolve({
          command: `${binName} ${params.args.join(" ")}`.trim(),
          cwd: rootReal,
          exitCode,
          timedOut,
          durationMs,
          summaryOutput: rawOutput.slice(0, 6000),
        });
      }
    );
  });
}

export function readLocalFileSlice(params: {
  workspaceRoot: string;
  filePath: string;
  startLine?: number;
  endLine?: number;
}): {
  relPath: string;
  sha256: string;
  totalLines: number;
  startLine: number;
  endLine: number;
  content: string;
} {
  const { absPath, relPath } = resolveWorkspacePath(params.workspaceRoot, params.filePath);
  if (!fs.existsSync(absPath) || fs.statSync(absPath).isDirectory()) {
    throw new Error(`File not found in workspace: ${relPath}`);
  }
  const raw = fs.readFileSync(absPath, "utf8");
  const sha256 = crypto.createHash("sha256").update(raw).digest("hex");
  const lines = raw.split("\n");
  const startLine = Math.max(1, params.startLine ?? 1);
  const endLine = Math.min(lines.length, params.endLine ?? Math.min(lines.length, startLine + 219));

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
    content: slice,
  };
}

export function searchLocalWorkspace(params: {
  workspaceRoot: string;
  query: string;
  pathPrefix?: string;
  maxMatches?: number;
}): Array<{ path: string; line: number; snippet: string }> {
  const maxMatches = Math.min(80, Math.max(1, params.maxMatches ?? 30));
  const base = params.pathPrefix
    ? resolveWorkspacePath(params.workspaceRoot, params.pathPrefix).absPath
    : fs.realpathSync(path.resolve(params.workspaceRoot));

  const rootReal = fs.realpathSync(path.resolve(params.workspaceRoot));
  const SKIP = new Set([".git", "node_modules", ".next", "dist", "build", "vendor"]);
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
                snippet: lines[i].trim().slice(0, 180),
              });
              if (matches.length >= maxMatches) break;
            }
          }
        } catch {}
      }
    }
  }

  walk(base);
  return matches;
}

export function applyLocalFileEdit(params: {
  workspaceRoot: string;
  action: "create" | "replace" | "delete";
  filePath: string;
  content?: string;
  targetText?: string;
  replacementText?: string;
}): { relPath: string; action: string; bytesWritten?: number } {
  const { absPath, relPath } = resolveWorkspacePath(params.workspaceRoot, params.filePath);

  if (params.action === "delete") {
    if (!fs.existsSync(absPath)) throw new Error(`Cannot delete missing file: ${relPath}`);
    fs.unlinkSync(absPath);
    return { relPath, action: "deleted" };
  }

  if (params.action === "create") {
    if (params.content === undefined) throw new Error("content is required for create action.");
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, params.content, "utf8");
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
  return { relPath, action: "replaced", bytesWritten: Buffer.byteLength(updated, "utf8") };
}
