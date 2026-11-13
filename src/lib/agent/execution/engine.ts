import crypto from "crypto";
import type {
  AgentToolDefinition,
  AgentToolExecutionContext,
  AgentToolResult,
} from "../types";
import { AgentPermissionEngine } from "../security/permissions";

export interface IdempotencyStore {
  get(key: string): Promise<AgentToolResult | null>;
  set(key: string, result: AgentToolResult): Promise<void>;
}

export class InMemoryIdempotencyStore implements IdempotencyStore {
  private map = new Map<string, AgentToolResult>();

  async get(key: string): Promise<AgentToolResult | null> {
    return this.map.get(key) || null;
  }

  async set(key: string, result: AgentToolResult): Promise<void> {
    this.map.set(key, result);
  }
}

export interface ExecutionEngineOptions {
  permissionEngine: AgentPermissionEngine;
  idempotencyStore?: IdempotencyStore;
  maxResultChars?: number;
}

/**
 * Truncates oversized tool payloads cleanly while preserving top-level structure.
 */
export function boundToolOutput<T>(
  result: AgentToolResult<T>,
  maxChars = 12000
): AgentToolResult<T> {
  if (result.data === undefined || result.data === null) return result;
  const serialized = JSON.stringify(result.data);
  if (serialized.length <= maxChars) return result;

  return {
    ...result,
    message: `${result.message} [Output truncated from ${serialized.length} chars; request narrower filter or page offset for details]`,
    data: serialized.slice(0, maxChars) as unknown as T,
    artifacts: [
      ...(result.artifacts || []),
      {
        type: "truncated_payload",
        label: `Full output (${serialized.length} chars)`,
        content: serialized,
      },
    ],
  };
}

export function computeToolIdempotencyKey(
  runId: string,
  toolName: string,
  args: Record<string, unknown>
): string {
  const canonicalArgs = JSON.stringify(args, Object.keys(args).sort());
  return crypto
    .createHash("sha256")
    .update(`${runId}::${toolName}::${canonicalArgs}`)
    .digest("hex")
    .slice(0, 32);
}

/**
 * Validated, RBAC-gated, timeout-bounded, idempotent Tool Execution Engine.
 */
export class AgentExecutionEngine {
  private idempotency: IdempotencyStore;
  private maxResultChars: number;

  constructor(private options: ExecutionEngineOptions) {
    this.idempotency = options.idempotencyStore || new InMemoryIdempotencyStore();
    this.maxResultChars = options.maxResultChars ?? 12000;
  }

  async execute(
    tool: AgentToolDefinition,
    rawArgs: Record<string, unknown>,
    ctx: AgentToolExecutionContext,
    explicitIdempotencyKey?: string
  ): Promise<{ result: AgentToolResult; durationMs: number; idempotencyKey?: string }> {
    const start = Date.now();

    // 1. Check cancellation before starting
    if (ctx.signal.aborted) {
      return {
        durationMs: 0,
        result: {
          success: false,
          message: `Execution cancelled before running ${tool.name}.`,
          errorCode: "TIMEOUT",
        },
      };
    }

    // 2. Runtime Permission Check (never rely solely on prompt filtering)
    const perm = await this.options.permissionEngine.checkToolPermission(tool, ctx.actor);
    if (!perm.authorized) {
      return {
        durationMs: Date.now() - start,
        result: {
          success: false,
          message: perm.reason || `Permission denied for ${tool.name}.`,
          errorCode: "PERMISSION_DENIED",
        },
      };
    }

    // 3. Zod Schema Input Validation
    const parsed = tool.inputSchema.safeParse(rawArgs ?? {});
    if (!parsed.success) {
      const issues = parsed.error.issues
        .map((i) => `${i.path.join(".") || "input"}: ${i.message}`)
        .join("; ");
      return {
        durationMs: Date.now() - start,
        result: {
          success: false,
          message: `Invalid arguments for ${tool.name}: ${issues}`,
          errorCode: "VALIDATION_ERROR",
        },
      };
    }

    // 4. Idempotency check for non-idempotent mutations (prevents double-refunds / duplicate creates on retry)
    const idempKey =
      explicitIdempotencyKey ||
      (!tool.idempotent
        ? computeToolIdempotencyKey(ctx.runId, tool.name, parsed.data as Record<string, unknown>)
        : undefined);

    if (idempKey && !tool.idempotent) {
      const cached = await this.idempotency.get(idempKey);
      if (cached) {
        return {
          durationMs: Date.now() - start,
          idempotencyKey: idempKey,
          result: {
            ...cached,
            message: `[Idempotent Replay] ${cached.message}`,
          },
        };
      }
    }

    // 5. Execute with timeout & cooperative abort
    const toolController = new AbortController();
    const onParentAbort = () => toolController.abort(ctx.signal.reason);
    ctx.signal.addEventListener("abort", onParentAbort, { once: true });

    const timeoutHandle = setTimeout(() => {
      toolController.abort(new Error(`Tool ${tool.name} timed out after ${tool.timeoutMs}ms`));
    }, tool.timeoutMs);

    try {
      const toolPromise = tool.handler(parsed.data, {
        ...ctx,
        signal: toolController.signal,
      });

      const timeoutPromise = new Promise<never>((_, reject) => {
        toolController.signal.addEventListener(
          "abort",
          () => reject(toolController.signal.reason || new Error(`Tool ${tool.name} aborted`)),
          { once: true }
        );
      });

      const rawResult = await Promise.race([toolPromise, timeoutPromise]);
      const bounded = boundToolOutput(rawResult, this.maxResultChars);

      if (idempKey && !tool.idempotent && bounded.success) {
        await this.idempotency.set(idempKey, bounded);
      }

      return {
        durationMs: Date.now() - start,
        idempotencyKey: idempKey,
        result: bounded,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isTimeout = msg.toLowerCase().includes("timed out") || msg.toLowerCase().includes("abort");
      return {
        durationMs: Date.now() - start,
        idempotencyKey: idempKey,
        result: {
          success: false,
          message: `Tool "${tool.name}" failed: ${msg}`,
          errorCode: isTimeout ? "TIMEOUT" : "INTERNAL_ERROR",
        },
      };
    } finally {
      clearTimeout(timeoutHandle);
      ctx.signal.removeEventListener("abort", onParentAbort);
    }
  }
}
