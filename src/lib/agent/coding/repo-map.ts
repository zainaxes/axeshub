import crypto from "crypto";
import fs from "fs";
import path from "path";
import type {
  RepoFileIndexEntry,
  RepoMapResult,
  RepoRankedFile,
  RepoSymbolEntry,
  SupportedCodeLanguage,
} from "./types";

const IGNORED_DIRS = new Set([
  ".git",
  "node_modules",
  ".next",
  "dist",
  "build",
  "coverage",
  "vendor",
  "__pycache__",
  ".venv",
  ".turbo",
  "android",
]);

const CODE_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".py",
  ".go",
  ".rs",
  ".sql",
  ".json",
  ".md",
]);

export function detectLanguage(relPath: string): SupportedCodeLanguage {
  const ext = path.extname(relPath).toLowerCase();
  if (ext === ".ts" || ext === ".tsx") return "typescript";
  if (ext === ".js" || ext === ".jsx" || ext === ".mjs" || ext === ".cjs") return "javascript";
  if (ext === ".py") return "python";
  if (ext === ".go") return "go";
  if (ext === ".rs") return "rust";
  if (ext === ".sql") return "sql";
  if (ext === ".json") return "json";
  if (ext === ".md") return "markdown";
  return "other";
}

export function extractSymbolsAndImports(
  content: string,
  language: SupportedCodeLanguage
): { symbols: RepoSymbolEntry[]; imports: string[] } {
  const lines = content.split("\n");
  const symbols: RepoSymbolEntry[] = [];
  const imports: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const lineNum = i + 1;
    const line = lines[i];

    if (language === "typescript" || language === "javascript") {
      const imp = line.match(/^\s*import\s+[\s\S]*?from\s+["']([^"']+)["']/);
      if (imp?.[1]) imports.push(imp[1]);

      const fn = line.match(/^\s*(export\s+)?(?:async\s+)?function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/);
      if (fn?.[2]) {
        symbols.push({ name: fn[2], kind: "function", line: lineNum, exported: Boolean(fn[1]) });
        continue;
      }
      const cls = line.match(/^\s*(export\s+)?(?:abstract\s+)?class\s+([A-Za-z_$][A-Za-z0-9_$]*)/);
      if (cls?.[2]) {
        symbols.push({ name: cls[2], kind: "class", line: lineNum, exported: Boolean(cls[1]) });
        continue;
      }
      const iface = line.match(/^\s*(export\s+)?interface\s+([A-Za-z_$][A-Za-z0-9_$]*)/);
      if (iface?.[2]) {
        symbols.push({ name: iface[2], kind: "interface", line: lineNum, exported: Boolean(iface[1]) });
        continue;
      }
      const typeDef = line.match(/^\s*(export\s+)?type\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=/);
      if (typeDef?.[2]) {
        symbols.push({ name: typeDef[2], kind: "type", line: lineNum, exported: Boolean(typeDef[1]) });
        continue;
      }
      const expConst = line.match(/^\s*export\s+const\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=/);
      if (expConst?.[1]) {
        symbols.push({ name: expConst[1], kind: "const", line: lineNum, exported: true });
      }
    } else if (language === "python") {
      const imp = line.match(/^\s*(?:from\s+([A-Za-z0-9_.]+)\s+import|import\s+([A-Za-z0-9_.]+))/);
      if (imp?.[1] || imp?.[2]) imports.push(imp[1] || imp[2]);
      const fn = line.match(/^(?:\s*)?(?:async\s+)?def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/);
      if (fn?.[1]) symbols.push({ name: fn[1], kind: "function", line: lineNum, exported: !fn[1].startsWith("_") });
      const cls = line.match(/^class\s+([A-Za-z_][A-Za-z0-9_]*)/);
      if (cls?.[1]) symbols.push({ name: cls[1], kind: "class", line: lineNum, exported: !cls[1].startsWith("_") });
    } else if (language === "go") {
      const fn = line.match(/^func\s+(?:\([^)]+\)\s*)?([A-Za-z_][A-Za-z0-9_]*)\s*\(/);
      if (fn?.[1]) symbols.push({ name: fn[1], kind: "function", line: lineNum, exported: /^[A-Z]/.test(fn[1]) });
      const st = line.match(/^type\s+([A-Za-z_][A-Za-z0-9_]*)\s+(?:struct|interface)/);
      if (st?.[1]) symbols.push({ name: st[1], kind: "type", line: lineNum, exported: /^[A-Z]/.test(st[1]) });
    } else if (language === "sql") {
      const tbl = line.match(/CREATE\s+TABLE(?:\s+IF\s+NOT\s+EXISTS)?\s+(?:public\.)?([A-Za-z0-9_]+)/i);
      if (tbl?.[1]) symbols.push({ name: tbl[1], kind: "table", line: lineNum, exported: true });
    }
  }

  return { symbols: symbols.slice(0, 60), imports: Array.from(new Set(imports)) };
}

function resolveImportTarget(fromFile: string, specifier: string, allFilesSet: Set<string>): string | null {
  let candidateBase = "";
  if (specifier.startsWith("@/")) {
    candidateBase = `src/${specifier.slice(2)}`;
  } else if (specifier.startsWith(".")) {
    const dir = path.posix.dirname(fromFile);
    candidateBase = path.posix.normalize(path.posix.join(dir, specifier));
  } else {
    return null;
  }

  const attempts = [
    candidateBase,
    `${candidateBase}.ts`,
    `${candidateBase}.tsx`,
    `${candidateBase}.js`,
    `${candidateBase}.py`,
    `${candidateBase}/index.ts`,
    `${candidateBase}/index.tsx`,
    `${candidateBase}/index.js`,
  ];
  for (const a of attempts) {
    if (allFilesSet.has(a)) return a;
  }
  return null;
}

/**
 * Incremental Multi-Language Repository Indexer + Aider-style PageRank Map Renderer.
 * Only re-parses files whose SHA-256 or mtime changed, updates dependency graph edges,
 * and formats a compact token-budgeted map with exact paths, symbols, and line numbers.
 */
export class RepositoryIndexer {
  private entries = new Map<string, RepoFileIndexEntry>();

  constructor(private workspaceRoot: string) {}

  private walkFiles(dir: string, relBase = "", maxFiles = 1800, acc: string[] = []): string[] {
    if (acc.length >= maxFiles) return acc;
    let items: fs.Dirent[];
    try {
      items = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return acc;
    }

    for (const item of items) {
      if (acc.length >= maxFiles) break;
      const rel = relBase ? `${relBase}/${item.name}` : item.name;
      if (item.isDirectory()) {
        if (IGNORED_DIRS.has(item.name)) continue;
        this.walkFiles(path.join(dir, item.name), rel, maxFiles, acc);
      } else if (item.isFile()) {
        const ext = path.extname(item.name).toLowerCase();
        if (CODE_EXTENSIONS.has(ext) && !item.name.endsWith(".min.js") && !item.name.endsWith(".lock")) {
          acc.push(rel);
        }
      }
    }
    return acc;
  }

  buildOrUpdateIndex(explicitFiles?: string[]): {
    reusedCachedFiles: number;
    reindexedFiles: number;
    removedFiles: number;
  } {
    const discovered = this.walkFiles(this.workspaceRoot);
    const targetSet = new Set(discovered);
    if (explicitFiles) {
      for (const f of explicitFiles) {
        const clean = f.replace(/\\/g, "/").replace(/^\/+/, "");
        if (fs.existsSync(path.join(this.workspaceRoot, clean))) {
          targetSet.add(clean);
        }
      }
    }

    let reusedCachedFiles = 0;
    let reindexedFiles = 0;
    let removedFiles = 0;

    for (const existingPath of Array.from(this.entries.keys())) {
      if (!targetSet.has(existingPath)) {
        this.entries.delete(existingPath);
        removedFiles++;
      }
    }

    for (const rel of targetSet) {
      const abs = path.join(this.workspaceRoot, rel);
      let stat: fs.Stats;
      try {
        stat = fs.statSync(abs);
      } catch {
        continue;
      }
      if (stat.size > 400_000) continue;

      const prev = this.entries.get(rel);
      if (prev && prev.mtimeMs === stat.mtimeMs && prev.sizeBytes === stat.size) {
        reusedCachedFiles++;
        continue;
      }

      const content = fs.readFileSync(abs, "utf8");
      const sha256 = crypto.createHash("sha256").update(content).digest("hex");
      if (prev && prev.sha256 === sha256) {
        prev.mtimeMs = stat.mtimeMs;
        reusedCachedFiles++;
        continue;
      }

      const language = detectLanguage(rel);
      const { symbols, imports } = extractSymbolsAndImports(content, language);
      this.entries.set(rel, {
        path: rel,
        language,
        sha256,
        mtimeMs: stat.mtimeMs,
        sizeBytes: stat.size,
        lineCount: content.split("\n").length,
        symbols,
        imports,
        resolvedDeps: [],
        isTestFile: /(?:^|\/)(?:__tests__|tests?)\/|\.(?:test|spec)\.[a-z]+$/i.test(rel),
      });
      reindexedFiles++;
    }

    const allFilesSet = new Set(this.entries.keys());
    for (const entry of this.entries.values()) {
      const deps: string[] = [];
      for (const imp of entry.imports) {
        const resolved = resolveImportTarget(entry.path, imp, allFilesSet);
        if (resolved && resolved !== entry.path) deps.push(resolved);
      }
      entry.resolvedDeps = Array.from(new Set(deps));
    }

    return { reusedCachedFiles, reindexedFiles, removedFiles };
  }

  /**
   * Computes PageRank across the repository import graph boosted by query term hits & focusFiles,
   * rendering a token-budgeted overview preserving real file paths, symbols, and line numbers.
   */
  generateRepoMap(params: {
    query?: string;
    focusFiles?: string[];
    maxTokens?: number;
  }): RepoMapResult {
    const stats = this.buildOrUpdateIndex(params.focusFiles);
    const maxTokens = Math.min(4000, Math.max(200, params.maxTokens ?? 1400));
    const all = Array.from(this.entries.values());
    const n = all.length;

    if (n === 0) {
      return {
        workspaceRoot: this.workspaceRoot,
        totalIndexedFiles: 0,
        includedFilesCount: 0,
        estimatedTokens: 0,
        tokenBudget: maxTokens,
        rankedFiles: [],
        renderedMap: "(empty repository)",
        incrementalStats: stats,
      };
    }

    const inDegree = new Map<string, number>();
    for (const e of all) {
      for (const dep of e.resolvedDeps) {
        inDegree.set(dep, (inDegree.get(dep) || 0) + 1);
      }
    }

    // Iterative PageRank (8 iterations, damping 0.85)
    let rank = new Map<string, number>(all.map((e) => [e.path, 1 / n]));
    const focusSet = new Set((params.focusFiles || []).map((f) => f.replace(/^\/+/, "")));
    const queryTerms = (params.query || "")
      .toLowerCase()
      .split(/[^a-z0-9_]+/)
      .filter((t) => t.length >= 2);

    for (let iter = 0; iter < 8; iter++) {
      const next = new Map<string, number>(all.map((e) => [e.path, 0.15 / n]));
      for (const e of all) {
        const r = rank.get(e.path) || 0;
        const outCount = e.resolvedDeps.length;
        if (outCount === 0) continue;
        const share = (0.85 * r) / outCount;
        for (const dep of e.resolvedDeps) {
          next.set(dep, (next.get(dep) || 0) + share);
        }
      }
      rank = next;
    }

    const scored: RepoRankedFile[] = all
      .map((e) => {
        let score = (rank.get(e.path) || 0) * 100;
        if (focusSet.has(e.path)) score += 25;
        const lowerPath = e.path.toLowerCase();
        const symbolNames = e.symbols.map((s) => s.name.toLowerCase());
        for (const term of queryTerms) {
          if (lowerPath.includes(term)) score += 4;
          if (symbolNames.some((s) => s.includes(term))) score += 3;
        }
        return {
          path: e.path,
          score: Number(score.toFixed(3)),
          symbols: e.symbols,
          inDegree: inDegree.get(e.path) || 0,
          isTestFile: e.isTestFile,
        };
      })
      .sort((a, b) => b.score - a.score || a.path.localeCompare(b.path));

    const maxChars = maxTokens * 3.8;
    const lines: string[] = [];
    let currentChars = 0;
    const included: RepoRankedFile[] = [];

    for (const item of scored) {
      const topSyms = item.symbols
        .filter((s) => s.exported || item.symbols.length <= 6)
        .slice(0, 8)
        .map((s) => `${s.kind} ${s.name} [L${s.line}]`)
        .join(", ");
      const line = topSyms
        ? `- ${item.path} (refs=${item.inDegree}): ${topSyms}`
        : `- ${item.path} (refs=${item.inDegree})`;
      if (currentChars + line.length + 1 > maxChars && included.length >= 5) {
        break;
      }
      lines.push(line);
      currentChars += line.length + 1;
      included.push(item);
    }

    const renderedMap = lines.join("\n");
    return {
      workspaceRoot: this.workspaceRoot,
      totalIndexedFiles: n,
      includedFilesCount: included.length,
      estimatedTokens: Math.ceil(renderedMap.length / 3.8),
      tokenBudget: maxTokens,
      rankedFiles: included,
      renderedMap,
      incrementalStats: stats,
    };
  }

  getEntry(relPath: string): RepoFileIndexEntry | undefined {
    return this.entries.get(relPath);
  }
}
