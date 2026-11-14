/**
 * Resolves a requested file path strictly inside the authorized local workspace root.
 * Blocks directory traversal, absolute escapes outside root, and sensitive credential files.
 */
export declare function resolveWorkspacePath(workspaceRoot: string, requestedPath: string): {
    absPath: string;
    relPath: string;
};
