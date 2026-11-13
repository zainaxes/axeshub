import { logUserActivity } from "@/lib/settings/rbac";
import type { AgentEventManager } from "../events/stream";
import type { AgentPersistenceRepository } from "../persistence/repository";
import type {
  AgentRuntimeActor,
  AgentStreamEventType,
  AgentToolDefinition,
  AgentToolResult,
} from "../types";

const SECRET_PATTERNS: Array<{ re: RegExp; replacement: string }> = [
  { re: /AIza[0-9A-Za-z\-_]{20,}/g, replacement: "[REDACTED_GOOGLE_KEY]" },
  { re: /sk-ant-[0-9A-Za-z\-_]{16,}/g, replacement: "[REDACTED_ANTHROPIC_KEY]" },
  { re: /sk-(?:proj-|live-|test-)?[0-9A-Za-z\-_]{16,}/g, replacement: "[REDACTED_API_KEY]" },
  { re: /Bearer\s+[0-9A-Za-z\-_.=]{16,}/gi, replacement: "Bearer [REDACTED_TOKEN]" },
];

const SENSITIVE_FIELD_RE = /(apikey|api_key|secret|token|password|authorization|authheader|cardnumber|cvv)/i;

/**
 * Recursively redacts API keys, bearer tokens, passwords, and sensitive header values
 * so secrets NEVER appear in traces, SSE streams, analytics, or user activity logs.
 */
export function redactSecrets<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    let out: string = value;
    for (const pat of SECRET_PATTERNS) {
      out = out.replace(pat.re, pat.replacement);
    }
    return out as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item)) as unknown as T;
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_FIELD_RE.test(k)) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = redactSecrets(v);
      }
    }
    return out as T;
  }
  return value;
}

export type ActivityLoggerFn = typeof logUserActivity;

export class TraceAndAuditManager {
  constructor(
    private repo: AgentPersistenceRepository,
    private eventManager: AgentEventManager,
    private activityLogger: ActivityLoggerFn = logUserActivity
  ) {}

  async emitTraceEvent(
    runId: string,
    storeId: string,
    type: AgentStreamEventType,
    payload: Record<string, unknown>
  ) {
    const safePayload = redactSecrets(payload);
    const event = this.eventManager.createEvent(runId, storeId, type, safePayload);
    await this.repo.appendEvent(event).catch(() => {});
    return event;
  }

  async auditToolExecution(params: {
    runId: string;
    actor: AgentRuntimeActor;
    tool: AgentToolDefinition;
    args: Record<string, unknown>;
    result: AgentToolResult;
    providerId: string;
    modelId: string;
    durationMs: number;
  }): Promise<void> {
    const { tool, actor, result } = params;
    if (tool.auditPolicy === "none") return;
    if (tool.auditPolicy === "mutations_only" && tool.riskLevel === "low" && !result.mutated) {
      return;
    }

    const safeArgs = redactSecrets(params.args);
    await this.activityLogger({
      storeId: actor.storeId,
      actorId: actor.userId,
      actorName: actor.userEmail.split("@")[0] || "Operator",
      actorEmail: actor.userEmail,
      eventType: `agent.${tool.name}`,
      description: result.success
        ? `[Axes Agent] Executed "${tool.name}": ${redactSecrets(result.message).slice(0, 220)}`
        : `[Axes Agent] Failed "${tool.name}": ${redactSecrets(result.message).slice(0, 220)}`,
      scope: "Axes Agent Runtime",
      metadata: {
        runId: params.runId,
        toolName: tool.name,
        namespace: tool.namespace,
        riskLevel: tool.riskLevel,
        providerId: params.providerId,
        modelId: params.modelId,
        durationMs: params.durationMs,
        args: safeArgs,
        success: result.success,
        errorCode: result.errorCode || null,
        affectedEntity: result.affectedEntity || null,
      },
    }).catch(() => {});
  }
}
