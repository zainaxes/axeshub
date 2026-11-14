export declare function buildSanitizedEnv(): NodeJS.ProcessEnv;
export declare function executeLocalCommand(params: {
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
}>;
export declare function readLocalFileSlice(params: {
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
};
export declare function searchLocalWorkspace(params: {
    workspaceRoot: string;
    query: string;
    pathPrefix?: string;
    maxMatches?: number;
}): Array<{
    path: string;
    line: number;
    snippet: string;
}>;
export declare function applyLocalFileEdit(params: {
    workspaceRoot: string;
    action: "create" | "replace" | "delete";
    filePath: string;
    content?: string;
    targetText?: string;
    replacementText?: string;
}): {
    relPath: string;
    action: string;
    bytesWritten?: number;
};
