import { z } from "zod";
import {
  assertStoreIsolation,
  authorizeToolExecution,
  redactSecrets,
} from "@/lib/agent/auth/rbac";
import type {
  AgentIdentity,
  AgentToolDefinition,
  DryRunDiff,
  ExecutionMode,
  RiskTier,
  RollbackSnapshot,
  ToolExecutionContext,
  ToolExecutionEnvelope,
  ToolPackId,
} from "@/lib/agent/types";

export function defineAgentTool<TInput extends z.ZodTypeAny>(
  tool: AgentToolDefinition<TInput, Record<string, unknown>>
): AgentToolDefinition {
  return tool as unknown as AgentToolDefinition;
}

export interface ToolPackMetadata {
  id: ToolPackId;
  title: string;
  description: string;
  jitInstructions: string;
  allowedModes: readonly AgentIdentity["roleMode"][];
}

export const TOOL_PACKS: Record<ToolPackId, ToolPackMetadata> = {
  core: {
    id: "core",
    title: "Core Meta Tools",
    description: "Dynamic tool discovery, clarification chips, and memory recall.",
    jitInstructions: "Use discover_tools when a task requires specialized catalog, order, theme, SEO, or founder tools.",
    allowedModes: ["PUBLIC_SHOPPER", "PUBLIC_MERCHANT", "FOUNDER_OWNER"],
  },
  shopper: {
    id: "shopper",
    title: "Storefront Concierge",
    description: "Product search, stock availability checks, cart/shipping estimates, and authenticated order tracking.",
    jitInstructions: "Never expose internal merchant data. Only track orders verified for the authenticated customer session.",
    allowedModes: ["PUBLIC_SHOPPER", "PUBLIC_MERCHANT", "FOUNDER_OWNER"],
  },
  catalog: {
    id: "catalog",
    title: "Catalog & Inventory",
    description: "Products, variants, collections, atomic inventory updates, and bulk pricing.",
    jitInstructions: "Always look up real product UUIDs via catalog_search_products before updating or deleting. Never invent UUIDs.",
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
  },
  orders_cod: {
    id: "orders_cod",
    title: "Orders, COD Shield & Returns",
    description: "Order fulfillment, COD fraud risk sweeps, returns, and review moderation.",
    jitInstructions: "Present COD risk evidence with concrete counts and hashes before recommending holds or blocks.",
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
  },
  discounts: {
    id: "discounts",
    title: "Discounts & Coupons",
    description: "Promo codes, automatic discounts, and lifecycle toggles.",
    jitInstructions: "Verify minimum order amounts and discount percentages clearly.",
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
  },
  theme_engine: {
    id: "theme_engine",
    title: "Theme & Page Engine",
    description: "Inspect virtual theme files and builder pages, save draft edits, and publish live.",
    jitInstructions: "Always save drafts first and preview before proposing a live publish.",
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
  },
  seo_geo: {
    id: "seo_geo",
    title: "SEO, AEO & GEO",
    description: "Audit metadata, redirects, robots.txt, sitemap, JSON-LD, and llms.txt readiness.",
    jitInstructions: "Keep SEO titles under 60 chars and meta descriptions under 160 chars.",
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
  },
  analytics: {
    id: "analytics",
    title: "Store Analytics & Customers",
    description: "Server-side aggregated sales KPIs, top SKUs, low-stock alerts, and customer LTV.",
    jitInstructions: "Use aggregated metrics and cite exact periods and currencies.",
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
  },
  founder_ops: {
    id: "founder_ops",
    title: "Founder Sovereign Ops",
    description: "Cross-store diagnostics, platform health, error monitor triage, global COD sweeps, and tenant controls.",
    jitInstructions: "Founder-only plane. Summarize cross-store impact cleanly and require approval before mutating client stores.",
    allowedModes: ["FOUNDER_OWNER"],
  },
  automations: {
    id: "automations",
    title: "Playbooks & Background Jobs",
    description: "Schedule asynchronous background jobs and manage reusable SOP playbooks.",
    jitInstructions: "Use background jobs for heavy multi-store sweeps or recurring briefings.",
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
  },
};

export interface ToolExecutionPolicyOutcome {
  requiresApproval: boolean;
  reason: string;
}

/**
 * Evaluates 4-Tier Risk Governance deterministically on the server.
 * Tier 0: Auto-run.
 * Tier 1: Auto-run (except in 'default' strict mode) + records rollback snapshot.
 * Tier 2: Always pauses for explicit human approval + Dry-Run Diff.
 * Tier 3: Always pauses for explicit human approval + typed confirmation + audit log.
 */
export function evaluateRiskGovernance(
  riskTier: RiskTier,
  executionMode: ExecutionMode,
  approvedByApprovalId?: string | null
): ToolExecutionPolicyOutcome {
  if (approvedByApprovalId) {
    return { requiresApproval: false, reason: "Approved via verified HITL approval record." };
  }

  if (riskTier === 0) {
    return { requiresApproval: false, reason: "Tier 0 read-only/compute operation." };
  }

  if (riskTier === 1) {
    if (executionMode === "default") {
      return {
        requiresApproval: true,
        reason: "Default execution mode requires confirmation even for Tier 1 reversible writes.",
      };
    }
    return {
      requiresApproval: false,
      reason: "Tier 1 reversible write permitted with automatic rollback snapshot.",
    };
  }

  if (riskTier === 2) {
    return {
      requiresApproval: true,
      reason: "Tier 2 high-impact/bulk/external mutation requires Dry-Run Diff approval.",
    };
  }

  return {
    requiresApproval: true,
    reason: "Tier 3 destructive/global action requires hard gate + typed confirmation.",
  };
}

export interface DiscoveredToolSummary {
  name: string;
  pack: ToolPackId;
  description: string;
  riskTier: RiskTier;
  parametersJsonSchema: Record<string, unknown>;
}

export class ToolRegistry {
  private tools = new Map<string, AgentToolDefinition>();

  register<TInput extends z.ZodTypeAny, TOutput>(
    tool: AgentToolDefinition<TInput, TOutput>
  ): void {
    if (this.tools.has(tool.name)) {
      throw new Error(`Duplicate tool registration attempted: ${tool.name}`);
    }
    this.tools.set(tool.name, tool as unknown as AgentToolDefinition);
  }

  registerMany(tools: AgentToolDefinition[]): void {
    for (const tool of tools) {
      this.register(tool);
    }
  }

  getTool(name: string): AgentToolDefinition | undefined {
    return this.tools.get(name);
  }

  /**
   * Returns ONLY tools permitted for the current `identity.roleMode` and active packs.
   * Non-founder sessions NEVER receive Founder tool definitions.
   */
  getVisibleTools(
    identity: AgentIdentity,
    activePacks: Set<ToolPackId>
  ): AgentToolDefinition[] {
    const out: AgentToolDefinition[] = [];
    for (const tool of this.tools.values()) {
      if (!tool.allowedModes.includes(identity.roleMode)) continue;
      if (tool.pack !== "core" && !activePacks.has(tool.pack)) continue;
      out.push(tool);
    }
    return out;
  }

  /**
   * Lists domain packs & tools matching a query, strictly filtered by RBAC mode.
   */
  discoverTools(
    identity: AgentIdentity,
    query: string
  ): {
    activatedPacks: ToolPackId[];
    packs: Array<{ id: ToolPackId; title: string; jitInstructions: string }>;
    tools: DiscoveredToolSummary[];
  } {
    const q = query.trim().toLowerCase();
    const matchedPacks = new Set<ToolPackId>();
    const matchedTools: DiscoveredToolSummary[] = [];

    for (const tool of this.tools.values()) {
      if (!tool.allowedModes.includes(identity.roleMode)) continue;
      const packMeta = TOOL_PACKS[tool.pack];
      if (!packMeta.allowedModes.includes(identity.roleMode)) continue;

      const haystack = `${tool.name} ${tool.pack} ${packMeta.title} ${packMeta.description} ${tool.description}`.toLowerCase();
      if (!q || q === "all" || haystack.includes(q)) {
        matchedPacks.add(tool.pack);
        matchedTools.push({
          name: tool.name,
          pack: tool.pack,
          description: tool.description,
          riskTier: tool.riskTier,
          parametersJsonSchema: z.toJSONSchema(tool.inputSchema) as Record<string, unknown>,
        });
      }
    }

    const activatedPacks = Array.from(matchedPacks);
    return {
      activatedPacks,
      packs: activatedPacks.map((id) => ({
        id,
        title: TOOL_PACKS[id].title,
        jitInstructions: TOOL_PACKS[id].jitInstructions,
      })),
      tools: matchedTools,
    };
  }

  /**
   * Executes a tool call with full RBAC, tenant isolation, Zod validation,
   * idempotency deduplication, risk-tier governance, snapshot capture, and audit logging.
   */
  async executeTool(
    ctx: ToolExecutionContext,
    toolName: string,
    rawArgs: unknown
  ): Promise<
    | { status: "executed"; envelope: ToolExecutionEnvelope }
    | {
        status: "approval_required";
        tool: AgentToolDefinition;
        parsedArgs: Record<string, unknown>;
        diff: DryRunDiff;
        reason: string;
      }
    | { status: "error"; envelope: ToolExecutionEnvelope }
  > {
    const tool = this.tools.get(toolName);
    if (!tool) {
      return {
        status: "error",
        envelope: {
          success: false,
          summary: `Unknown tool "${toolName}".`,
          error: `Unknown tool "${toolName}".`,
        },
      };
    }

    // 1. Strict RBAC check (Mode + Staff Role Permissions)
    const auth = await authorizeToolExecution(ctx.identity, tool, {
      managerApproved: Boolean(ctx.approvedByApprovalId),
    });
    if (!auth.authorized) {
      return {
        status: "error",
        envelope: {
          success: false,
          summary: auth.error || "Permission denied.",
          error: auth.error || "Permission denied.",
        },
      };
    }

    // 2. Strict Tenant Isolation check if rawArgs carries any storeId
    const argRecord =
      rawArgs && typeof rawArgs === "object" && !Array.isArray(rawArgs)
        ? (rawArgs as Record<string, unknown>)
        : {};
    try {
      const argStoreId =
        typeof argRecord.storeId === "string" ? argRecord.storeId : undefined;
      assertStoreIsolation(ctx.identity, argStoreId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Tenant isolation violation";
      return {
        status: "error",
        envelope: { success: false, summary: msg, error: msg },
      };
    }

    // 3. Strict Zod Schema Validation
    const parsed = tool.inputSchema.safeParse(argRecord);
    if (!parsed.success) {
      const issue = parsed.error.issues
        .map((i) => `${i.path.join(".") || "input"}: ${i.message}`)
        .join("; ");
      return {
        status: "error",
        envelope: {
          success: false,
          summary: `Invalid parameters for ${tool.name}: ${issue}`,
          error: issue,
        },
      };
    }
    const validatedArgs = parsed.data as Record<string, unknown>;

    // 4. Idempotency check on mutating calls
    if (tool.riskTier > 0 && ctx.idempotencyKey) {
      const { data: existingAudit } = await ctx.supabase
        .from("agent_audit_logs")
        .select("id, action_summary, after_snapshot")
        .eq("idempotency_key", ctx.idempotencyKey)
        .maybeSingle();

      if (existingAudit && typeof existingAudit.id === "string") {
        return {
          status: "executed",
          envelope: {
            success: true,
            summary: `${existingAudit.action_summary} (idempotent replay)`,
            data: (existingAudit.after_snapshot as Record<string, unknown>) || {},
            undoAuditId: existingAudit.id,
          },
        };
      }
    }

    // 5. 4-Tier Risk Governance Gate
    const governance = evaluateRiskGovernance(
      tool.riskTier,
      ctx.executionMode,
      ctx.approvedByApprovalId
    );

    if (governance.requiresApproval) {
      const diff: DryRunDiff = tool.buildDryRunDiff
        ? await tool.buildDryRunDiff(ctx, validatedArgs)
        : {
            title: `Approve ${tool.name}`,
            description: tool.description,
            affectedCount: 1,
            items: [
              {
                targetId: ctx.storeId || "platform",
                label: tool.name,
                before: {},
                after: validatedArgs,
              },
            ],
            requiresTypedConfirmation: tool.riskTier === 3,
            confirmationPhrase: tool.riskTier === 3 ? "CONFIRM" : undefined,
          };

      return {
        status: "approval_required",
        tool,
        parsedArgs: validatedArgs,
        diff,
        reason: governance.reason,
      };
    }

    // 6. Capture Pre-Mutation Rollback Snapshot (Tier 1+)
    let beforeSnapshot: RollbackSnapshot | null = null;
    if (tool.riskTier > 0 && tool.captureBeforeSnapshot) {
      try {
        beforeSnapshot = await tool.captureBeforeSnapshot(ctx, validatedArgs);
      } catch (snapErr) {
        console.warn(`[Agent] Failed capturing snapshot for ${tool.name}:`, snapErr);
      }
    }

    // 7. Execute Tool
    let envelope: ToolExecutionEnvelope;
    try {
      envelope = await tool.execute(ctx, validatedArgs);
    } catch (execErr) {
      const msg = redactSecrets(
        execErr instanceof Error ? execErr.message : "Tool execution failed"
      );
      return {
        status: "error",
        envelope: { success: false, summary: msg, error: msg },
      };
    }

    // 8. Write Immutable Audit Log for Mutating Tools (Tier 1-3)
    if (tool.riskTier > 0 && envelope.success) {
      const auditPayload = {
        run_id: isUuid(ctx.runId) ? ctx.runId : null,
        approval_id: ctx.approvedByApprovalId && isUuid(ctx.approvedByApprovalId) ? ctx.approvedByApprovalId : null,
        store_id: ctx.storeId,
        actor_user_id: ctx.identity.userId,
        actor_email: ctx.identity.userEmail,
        role_mode: ctx.identity.roleMode,
        tool_name: tool.name,
        risk_tier: tool.riskTier,
        idempotency_key: ctx.idempotencyKey || `${ctx.runId}:${ctx.callId}`,
        action_summary: redactSecrets(envelope.summary),
        args_json: JSON.parse(redactSecrets(JSON.stringify(validatedArgs))) as Record<string, unknown>,
        before_snapshot: beforeSnapshot as unknown as Record<string, unknown> | null,
        after_snapshot: (envelope.data || {}) as Record<string, unknown>,
        rollback_status: beforeSnapshot && tool.applyRollback ? "AVAILABLE" : "NONE",
        approved_by: ctx.approvedByApprovalId ? ctx.identity.userId : null,
      };

      const { data: insertedAudit, error: auditErr } = await ctx.supabase
        .from("agent_audit_logs")
        .insert(auditPayload)
        .select("id")
        .maybeSingle();

      if (!auditErr && insertedAudit?.id) {
        envelope.undoAuditId = insertedAudit.id;
        if (envelope.uiPayload && !envelope.uiPayload.undoAuditId) {
          envelope.uiPayload = {
            ...envelope.uiPayload,
            undoAuditId: insertedAudit.id,
          };
        }
      }
    }

    return { status: "executed", envelope };
  }
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}
