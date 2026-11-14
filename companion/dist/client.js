"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CompanionClient = void 0;
const http_1 = __importDefault(require("http"));
const https_1 = __importDefault(require("https"));
const url_1 = require("url");
const executor_1 = require("./executor");
class CompanionClient {
    creds;
    isRunning = false;
    reconnectAttempts = 0;
    activeReq = null;
    constructor(creds) {
        this.creds = creds;
    }
    async start() {
        this.isRunning = true;
        console.log(`[Axes Agent Companion] Connecting to ${this.creds.serverUrl} for device "${this.creds.deviceName}"...`);
        await this.connectionLoop();
    }
    stop() {
        this.isRunning = false;
        if (this.activeReq) {
            try {
                this.activeReq.destroy();
            }
            catch { }
            this.activeReq = null;
        }
        console.log("[Axes Agent Companion] Stopped.");
    }
    async connectionLoop() {
        while (this.isRunning) {
            try {
                await this.connectOnce();
                this.reconnectAttempts = 0;
            }
            catch (err) {
                if (!this.isRunning)
                    break;
                this.reconnectAttempts++;
                const delay = Math.min(30_000, 1000 * Math.pow(1.5, this.reconnectAttempts));
                console.warn(`[Axes Agent Companion] Disconnected: ${err instanceof Error ? err.message : String(err)}. Reconnecting in ${(delay / 1000).toFixed(1)}s...`);
                await new Promise((r) => setTimeout(r, delay));
            }
        }
    }
    async fetchTicket() {
        const url = new url_1.URL("/api/agent/devices/ticket", this.creds.serverUrl);
        const bodyStr = JSON.stringify({ deviceId: this.creds.deviceId });
        return new Promise((resolve, reject) => {
            const clientModule = url.protocol === "https:" ? https_1.default : http_1.default;
            const req = clientModule.request(url, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${this.creds.accessToken}`,
                },
                timeout: 10_000,
            }, (res) => {
                let text = "";
                res.on("data", (c) => (text += c));
                res.on("end", () => {
                    try {
                        const data = JSON.parse(text);
                        if (data.success && data.ticket) {
                            resolve(data.ticket);
                        }
                        else {
                            reject(new Error(data.error || "Failed to acquire ticket."));
                        }
                    }
                    catch (e) {
                        reject(new Error(`Invalid response from ticket endpoint: ${text.slice(0, 100)}`));
                    }
                });
            });
            req.on("error", reject);
            req.write(bodyStr);
            req.end();
        });
    }
    async connectOnce() {
        const ticket = await this.fetchTicket();
        const gatewayUrl = new url_1.URL(`/api/agent/devices/gateway?ticket=${encodeURIComponent(ticket)}`, this.creds.serverUrl);
        return new Promise((resolve, reject) => {
            const clientModule = gatewayUrl.protocol === "https:" ? https_1.default : http_1.default;
            const req = clientModule.request(gatewayUrl, {
                method: "GET",
                headers: {
                    Accept: "text/event-stream",
                    "Cache-Control": "no-cache",
                },
            }, (res) => {
                if (res.statusCode !== 200) {
                    reject(new Error(`Gateway returned HTTP ${res.statusCode}`));
                    return;
                }
                console.log("[Axes Agent Companion] Connected & Ready for local tasks.");
                let buffer = "";
                res.on("data", (chunk) => {
                    buffer += chunk.toString("utf8");
                    const lines = buffer.split("\n\n");
                    buffer = lines.pop() || "";
                    for (const block of lines) {
                        const dataLine = block.split("\n").find((l) => l.startsWith("data: "));
                        if (dataLine) {
                            try {
                                const payload = JSON.parse(dataLine.replace(/^data:\s*/, ""));
                                void this.handleIncomingMessage(payload);
                            }
                            catch { }
                        }
                    }
                });
                res.on("end", () => {
                    console.log("[Axes Agent Companion] Gateway stream closed by server.");
                    resolve();
                });
                res.on("error", (e) => {
                    reject(e);
                });
            });
            req.on("error", reject);
            this.activeReq = req;
            req.end();
        });
    }
    async handleIncomingMessage(msg) {
        if (!msg || !msg.id)
            return;
        if (msg.type === "tool_execute") {
            const toolName = String(msg.toolName || "");
            const args = msg.args || {};
            const workspaceRoot = this.creds.workspacePath;
            try {
                let resultData;
                let success = true;
                let message = "Executed locally.";
                if (toolName === "coding.repo_read_file") {
                    const out = (0, executor_1.readLocalFileSlice)({
                        workspaceRoot,
                        filePath: args.filePath,
                        startLine: args.startLine,
                        endLine: args.endLine,
                    });
                    message = `Read ${out.relPath}:${out.startLine}-${out.endLine} (${out.totalLines} total lines).`;
                    resultData = out;
                }
                else if (toolName === "coding.repo_search") {
                    const matches = (0, executor_1.searchLocalWorkspace)({
                        workspaceRoot,
                        query: args.query,
                        pathPrefix: args.pathPrefix,
                        maxMatches: args.maxMatches,
                    });
                    message = `Found ${matches.length} match(es) for "${args.query}".`;
                    resultData = { matches };
                }
                else if (toolName === "coding.repo_edit_file") {
                    const res = (0, executor_1.applyLocalFileEdit)({
                        workspaceRoot,
                        action: args.action,
                        filePath: args.filePath,
                        content: args.content,
                        targetText: args.targetText,
                        replacementText: args.replacementText,
                    });
                    message = `${res.action} "${res.relPath}" locally in workspace.`;
                    resultData = res;
                }
                else if (toolName === "coding.repo_git_inspect") {
                    const gitArgs = args.operation === "status"
                        ? ["status", "--short"]
                        : args.operation === "log"
                            ? ["log", `-n${args.limit ?? 10}`, "--oneline"]
                            : args.filePath
                                ? ["diff", "--", args.filePath]
                                : ["diff"];
                    const out = await (0, executor_1.executeLocalCommand)({
                        workspaceRoot,
                        executable: "git",
                        args: gitArgs,
                    });
                    success = out.exitCode === 0;
                    message = `git ${args.operation} exited ${out.exitCode}`;
                    resultData = { output: out.summaryOutput, exitCode: out.exitCode };
                }
                else if (toolName === "coding.repo_run_command") {
                    const out = await (0, executor_1.executeLocalCommand)({
                        workspaceRoot,
                        executable: args.executable,
                        args: args.args || [],
                        timeoutMs: args.timeoutMs,
                    });
                    success = out.exitCode === 0 && !out.timedOut;
                    message = `${out.command} exited ${out.exitCode} in ${out.durationMs}ms`;
                    resultData = {
                        exitCode: out.exitCode,
                        timedOut: out.timedOut,
                        durationMs: out.durationMs,
                        summaryOutput: out.summaryOutput,
                    };
                }
                else {
                    success = false;
                    message = `Unsupported tool "${toolName}" on desktop companion.`;
                }
                await this.postResponse({
                    id: msg.id,
                    type: "tool_result",
                    result: {
                        success,
                        message,
                        data: resultData,
                    },
                });
            }
            catch (err) {
                await this.postResponse({
                    id: msg.id,
                    type: "error",
                    error: err instanceof Error ? err.message : String(err),
                });
            }
        }
    }
    async postResponse(payload) {
        const url = new url_1.URL("/api/agent/devices/gateway", this.creds.serverUrl);
        const bodyStr = JSON.stringify(payload);
        return new Promise((resolve) => {
            const clientModule = url.protocol === "https:" ? https_1.default : http_1.default;
            const req = clientModule.request(url, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "x-device-id": this.creds.deviceId,
                    Authorization: `Bearer ${this.creds.accessToken}`,
                },
                timeout: 10_000,
            }, () => resolve());
            req.on("error", () => resolve());
            req.write(bodyStr);
            req.end();
        });
    }
}
exports.CompanionClient = CompanionClient;
