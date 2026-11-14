"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveWorkspacePath = resolveWorkspacePath;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const BLOCKED_SECRET_FILE_RE = /(?:^|\/)(?:\.env(?:\.(?!example\b)[^/]*)?|\.npmrc|\.netrc|id_rsa|id_ed25519|.*service[-_]?account.*\.json|[^/]+\.(?:pem|key|p12|pfx))$/i;
/**
 * Resolves a requested file path strictly inside the authorized local workspace root.
 * Blocks directory traversal, absolute escapes outside root, and sensitive credential files.
 */
function resolveWorkspacePath(workspaceRoot, requestedPath) {
    const rootReal = fs_1.default.realpathSync(path_1.default.resolve(workspaceRoot));
    const cleaned = String(requestedPath || ".").trim().replace(/\\/g, "/");
    if (path_1.default.isAbsolute(cleaned) && !cleaned.startsWith(rootReal + "/")) {
        throw new Error(`Access denied: path is outside authorized workspace "${requestedPath}".`);
    }
    const candidate = path_1.default.resolve(rootReal, cleaned.replace(/^\/+/, ""));
    const rel = path_1.default.relative(rootReal, candidate).replace(/\\/g, "/");
    if (rel.startsWith("..") || path_1.default.isAbsolute(rel)) {
        throw new Error(`Path traversal blocked outside authorized workspace: "${requestedPath}".`);
    }
    if (BLOCKED_SECRET_FILE_RE.test(rel)) {
        throw new Error(`Security policy blocked access to sensitive credential file "${rel}".`);
    }
    // Symlink escape check
    let checkPath = candidate;
    while (!fs_1.default.existsSync(checkPath) && checkPath !== rootReal) {
        const parent = path_1.default.dirname(checkPath);
        if (parent === checkPath)
            break;
        checkPath = parent;
    }
    if (fs_1.default.existsSync(checkPath)) {
        const realTarget = fs_1.default.realpathSync(checkPath);
        const realRel = path_1.default.relative(rootReal, realTarget).replace(/\\/g, "/");
        if (realRel.startsWith("..") || path_1.default.isAbsolute(realRel)) {
            throw new Error(`Symlink escape blocked outside workspace root: "${requestedPath}".`);
        }
    }
    return { absPath: candidate, relPath: rel || "." };
}
