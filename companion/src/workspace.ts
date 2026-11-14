import fs from "fs";
import path from "path";

const BLOCKED_SECRET_FILE_RE = /(?:^|\/)(?:\.env(?:\.(?!example\b)[^/]*)?|\.npmrc|\.netrc|id_rsa|id_ed25519|.*service[-_]?account.*\.json|[^/]+\.(?:pem|key|p12|pfx))$/i;

/**
 * Resolves a requested file path strictly inside the authorized local workspace root.
 * Blocks directory traversal, absolute escapes outside root, and sensitive credential files.
 */
export function resolveWorkspacePath(
  workspaceRoot: string,
  requestedPath: string
): { absPath: string; relPath: string } {
  const rootReal = fs.realpathSync(path.resolve(workspaceRoot));
  const cleaned = String(requestedPath || ".").trim().replace(/\\/g, "/");

  if (path.isAbsolute(cleaned) && !cleaned.startsWith(rootReal + "/")) {
    throw new Error(`Access denied: path is outside authorized workspace "${requestedPath}".`);
  }

  const candidate = path.resolve(rootReal, cleaned.replace(/^\/+/, ""));
  const rel = path.relative(rootReal, candidate).replace(/\\/g, "/");
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error(`Path traversal blocked outside authorized workspace: "${requestedPath}".`);
  }

  if (BLOCKED_SECRET_FILE_RE.test(rel)) {
    throw new Error(`Security policy blocked access to sensitive credential file "${rel}".`);
  }

  // Symlink escape check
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
