import { z } from "zod";
import type { AgentToolDefinition, AgentToolExecutionContext, AgentToolResult } from "../../types";
import { toProviderJsonSchema } from "../../providers/types";
import type { AgentToolRegistry } from "../registry";

/**
 * Codified Plan Step supporting $ref variable chaining:
 * e.g., args: { categoryId: "$ref:step_1.categoryId", name: "Modern Sneakers" }
 */
export interface CodifiedPlanStep {
  stepId: string;
  toolFn: string;
  args: Record<string, any>;
  assertions?: Array<{
    field: string;
    operator: "equals" | "not_empty" | "defined" | "gt";
    expected?: any;
  }>;
}

/**
 * Resolves $ref variable references across previous step results in a plan.
 * e.g. "$ref:step_1.id" -> previousResults["step_1"].data.id
 */
export function resolveRefVariables(
  val: any,
  stepOutputs: Record<string, any>
): any {
  if (typeof val === "string" && val.startsWith("$ref:")) {
    const expr = val.slice(5).trim(); // e.g. "step_1.id" or "step_create_cat.data.id"
    const parts = expr.split(".");
    const stepId = parts[0];
    const path = parts.slice(1);

    const source = stepOutputs[stepId];
    if (source === undefined) {
      throw new Error(`Invalid $ref variable "${val}": step "${stepId}" has not produced an output.`);
    }

    let current: any = source;
    // Check if user omitted .data in expression
    if (current && typeof current === "object" && "data" in current && path[0] !== "data") {
      current = current.data;
    }

    for (const seg of path) {
      if (current === null || current === undefined) {
        throw new Error(`Cannot resolve path segment "${seg}" in $ref expression "${val}".`);
      }
      current = current[seg];
    }
    return current;
  }

  if (Array.isArray(val)) {
    return val.map((item) => resolveRefVariables(item, stepOutputs));
  }

  if (val && typeof val === "object") {
    const res: Record<string, any> = {};
    for (const [k, v] of Object.entries(val)) {
      res[k] = resolveRefVariables(v, stepOutputs);
    }
    return res;
  }

  return val;
}

/**
 * Creates the 3-step dynamic toolset router:
 * 1. search_tools: Finds matching store tool names & descriptions without exposing schemas.
 * 2. describe_tools: Lazily returns the full JSON schemas only for requested tools (90%+ schema token savings).
 * 3. execute_batch_plan: Executes a codified, multi-step plan with $ref variable chaining and assertions.
 */
export function createDynamicToolsetTools(registry: AgentToolRegistry): AgentToolDefinition<any>[] {
  // ─── 1. SEARCH TOOLS ────────────────────────────────────────────────────────
  const searchToolsSchema = z.object({
    query: z.string().describe("Search keywords for tool capabilities (e.g. 'product', 'discount', 'theme', 'shipping', 'order')"),
    category: z.string().optional().describe("Optional namespace filter (e.g. 'commerce.catalog', 'commerce.storefront')"),
    limit: z.number().int().min(1).max(30).default(10).optional(),
  });

  const searchTools: AgentToolDefinition<typeof searchToolsSchema> = {
    name: "dynamic.search_tools",
    fnName: "search_tools",
    namespace: "core",
    description: "Search available store actions and tools by capability without loading heavy parameter schemas. Returns compact tool summaries.",
    inputSchema: searchToolsSchema,
    requiredPermissions: [],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 5000,
    auditPolicy: "none",
    keywords: ["tools", "search", "discover", "capabilities"],
    handler: async (args, ctx) => {
      const q = (args.query || "").toLowerCase();
      const allTools = registry.listAll();

      const matched = allTools
        .filter((t) => {
          if (t.fnName === "search_tools" || t.fnName === "describe_tools" || t.fnName === "execute_batch_plan") {
            return false;
          }
          if (args.category && t.namespace !== args.category) return false;
          const haystack = [t.name, t.fnName, t.namespace, t.description, ...(t.keywords || [])]
            .join(" ")
            .toLowerCase();
          return q.split(/\s+/).every((token) => haystack.includes(token));
        })
        .slice(0, args.limit || 10)
        .map((t) => ({
          fnName: t.fnName,
          namespace: t.namespace,
          description: t.description,
          riskLevel: t.riskLevel,
        }));

      return {
        success: true,
        message: `Found ${matched.length} tool(s) matching "${args.query}".`,
        data: { tools: matched },
      };
    },
  };

  // ─── 2. DESCRIBE TOOLS ──────────────────────────────────────────────────────
  const describeToolsSchema = z.object({
    toolFnNames: z.array(z.string()).min(1).max(10).describe("Exact fnNames of the tools whose input schemas you need to inspect."),
  });

  const describeTools: AgentToolDefinition<typeof describeToolsSchema> = {
    name: "dynamic.describe_tools",
    fnName: "describe_tools",
    namespace: "core",
    description: "Fetch full parameter JSON schemas for specific tools discovered via search_tools. Keeps schemas out of the context until needed.",
    inputSchema: describeToolsSchema,
    requiredPermissions: [],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 5000,
    auditPolicy: "none",
    keywords: ["schema", "describe", "parameters", "types"],
    handler: async (args, ctx) => {
      const schemas: Record<string, any> = {};
      const missing: string[] = [];

      for (const fn of args.toolFnNames) {
        const tool = registry.getByName(fn);
        if (tool) {
          schemas[fn] = {
            description: tool.description,
            parameters: toProviderJsonSchema(tool.inputSchema),
            requiredPermissions: tool.requiredPermissions,
            riskLevel: tool.riskLevel,
          };
        } else {
          missing.push(fn);
        }
      }

      return {
        success: true,
        message: `Generated parameter schemas for ${Object.keys(schemas).length} tool(s).`,
        data: { schemas, missing },
      };
    },
  };

  // ─── 3. EXECUTE BATCH PLAN ──────────────────────────────────────────────────
  const executeBatchPlanSchema = z.object({
    planTitle: z.string().optional().describe("Human-readable title for this codified plan (e.g. 'Setup Dropshipping Storefront')"),
    steps: z.array(
      z.object({
        stepId: z.string().min(1).describe("Unique identifier for step output referencing (e.g. 'create_cat', 'add_prod1')"),
        toolFn: z.string().min(1).describe("Function name of the tool to execute"),
        args: z.record(z.string(), z.any()).describe("Tool input arguments. Supports '$ref:stepId.fieldName' chaining."),
        assertions: z
          .array(
            z.object({
              field: z.string().describe("Field to assert on the step result (e.g. 'success', 'data.id')"),
              operator: z.enum(["equals", "not_empty", "defined", "gt"]),
              expected: z.any().optional(),
            })
          )
          .optional()
          .describe("Post-step assertions to verify execution before proceeding to next step"),
      })
    ).min(1).max(25),
  });

  const executeBatchPlan: AgentToolDefinition<typeof executeBatchPlanSchema> = {
    name: "dynamic.execute_batch_plan",
    fnName: "execute_batch_plan",
    namespace: "core",
    description: "Executes a codified multi-step sequence with '$ref:stepId.field' variable chaining in a single round trip, replacing chatty loops with atomic plans.",
    inputSchema: executeBatchPlanSchema,
    requiredPermissions: [],
    riskLevel: "medium",
    idempotent: false,
    timeoutMs: 60000,
    auditPolicy: "mutations_only",
    keywords: ["batch", "plan", "codified", "chain", "pipeline"],
    handler: async (args, ctx) => {
      const stepOutputs: Record<string, any> = {};
      const executedTimeline: Array<{ stepId: string; toolFn: string; success: boolean; message: string }> = [];

      for (let i = 0; i < args.steps.length; i++) {
        const step = args.steps[i];
        const tool = registry.getByName(step.toolFn);

        if (!tool) {
          return {
            success: false,
            errorCode: "NOT_FOUND",
            message: `Plan aborted at step "${step.stepId}": Tool "${step.toolFn}" does not exist in registry.`,
            data: { executedTimeline, stepOutputs },
          };
        }

        // Resolve $ref variable chaining
        let resolvedArgs: Record<string, any>;
        try {
          resolvedArgs = resolveRefVariables(step.args || {}, stepOutputs);
        } catch (refErr: any) {
          return {
            success: false,
            errorCode: "VALIDATION_ERROR",
            message: `Plan aborted at step "${step.stepId}": Variable resolution failed: ${refErr.message}`,
            data: { executedTimeline, stepOutputs },
          };
        }

        // Validate resolved arguments against tool Zod schema
        const parsed = tool.inputSchema.safeParse(resolvedArgs);
        if (!parsed.success) {
          return {
            success: false,
            errorCode: "VALIDATION_ERROR",
            message: `Plan aborted at step "${step.stepId}" (${step.toolFn}): Argument validation failed: ${parsed.error.message}`,
            data: { executedTimeline, stepOutputs, invalidArgs: resolvedArgs },
          };
        }

        // Execute tool handler
        const result: AgentToolResult = await tool.handler(parsed.data, ctx);
        stepOutputs[step.stepId] = result;
        executedTimeline.push({
          stepId: step.stepId,
          toolFn: step.toolFn,
          success: result.success,
          message: result.message,
        });

        if (!result.success) {
          return {
            success: false,
            errorCode: result.errorCode || "INTERNAL_ERROR",
            message: `Plan halted at step "${step.stepId}" (${step.toolFn}): ${result.message}`,
            data: { executedTimeline, stepOutputs },
          };
        }

        // Run step assertions if defined
        if (step.assertions && step.assertions.length > 0) {
          for (const assertion of step.assertions) {
            const parts = assertion.field.split(".");
            let val = result as any;
            for (const p of parts) {
              val = val?.[p];
            }

            let passed = false;
            switch (assertion.operator) {
              case "defined":
                passed = val !== undefined && val !== null;
                break;
              case "not_empty":
                passed = val !== undefined && val !== null && val !== "" && (Array.isArray(val) ? val.length > 0 : true);
                break;
              case "equals":
                passed = val === assertion.expected;
                break;
              case "gt":
                passed = typeof val === "number" && val > Number(assertion.expected);
                break;
            }

            if (!passed) {
              return {
                success: false,
                errorCode: "VALIDATION_ERROR",
                message: `Assertion failed at step "${step.stepId}": field "${assertion.field}" (${val}) did not satisfy ${assertion.operator} (${assertion.expected}).`,
                data: { executedTimeline, stepOutputs },
              };
            }
          }
        }
      }

      return {
        success: true,
        message: `Plan "${args.planTitle || 'Batch'}" completed successfully (${args.steps.length} steps executed).`,
        data: {
          stepCount: args.steps.length,
          timeline: executedTimeline,
          outputs: stepOutputs,
        },
      };
    },
  };

  return [searchTools, describeTools, executeBatchPlan];
}

