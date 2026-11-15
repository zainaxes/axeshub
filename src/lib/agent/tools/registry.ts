import { z } from "zod";
import { toProviderJsonSchema, type ProviderToolSchema } from "../providers/types";
import type {
  AgentRole,
  AgentRuntimeActor,
  AgentToolDefinition,
  StoreBusinessProfile,
  ToolNamespace,
} from "../types";

/**
 * STRICT AGENT PARTITIONING CONTRACT:
 * - Dashboard Agent: Owns operations, inventory, orders, customers, marketing promos, finance, research.
 *   STRICTLY FORBIDDEN from editing or creating storefront pages, HTML, CSS, themes, or Puck canvases.
 * - Builder Agent: Owns storefront layout, pages, Puck 3D canvas, themes, and visual design.
 */
export const DASHBOARD_AGENT_NAMESPACES: readonly ToolNamespace[] = [
  "core",
  "commerce.store",
  "commerce.catalog",
  "commerce.inventory",
  "commerce.orders",
  "commerce.customers",
  "commerce.marketing",
  "commerce.finance",
  "commerce.advanced",
  "research.web",
  "coding.repo",
  "mcp.external",
] as const;

export const BUILDER_AGENT_NAMESPACES: readonly ToolNamespace[] = [
  "core",
  "commerce.storefront",
  "commerce.catalog",
  "commerce.store",
  "mcp.external",
] as const;

export function isNamespaceAllowedForRole(namespace: ToolNamespace, role?: AgentRole): boolean {
  if (!role) return true;
  if (role === "dashboard") {
    // Explicit exclusion: never allow commerce.storefront on Dashboard Agent
    return namespace !== "commerce.storefront";
  }
  if (role === "builder") {
    return BUILDER_AGENT_NAMESPACES.includes(namespace);
  }
  return true;
}

export interface ToolAccessCheckInput {
  actor: AgentRuntimeActor;
  role?: AgentRole;
  profile?: StoreBusinessProfile | null;
  hasPermission: (permissionKey: string) => Promise<boolean>;
}

/**
 * Central Tool Registry supporting:
 * - Strict typed Zod schemas
 * - RBAC + store feature pre-filtering BEFORE sending schemas to any model
 * - Progressive/deferred namespace loading via `tools_discover` (cuts schema tokens ~70-85%)
 * - Canonical sorting for prompt prefix cache stability
 */
export class AgentToolRegistry {
  private byName = new Map<string, AgentToolDefinition>();
  private byFnName = new Map<string, AgentToolDefinition>();

  register<TIn extends z.ZodTypeAny, TOut extends z.ZodTypeAny>(
    tool: AgentToolDefinition<TIn, TOut>
  ): void {
    this.byName.set(tool.name, tool as AgentToolDefinition);
    this.byFnName.set(tool.fnName, tool as AgentToolDefinition);
  }

  registerMany(tools: AgentToolDefinition[]): void {
    for (const tool of tools) {
      this.register(tool);
    }
  }

  getByName(nameOrFnName: string): AgentToolDefinition | undefined {
    if (!nameOrFnName || typeof nameOrFnName !== "string") {
      return undefined;
    }
    return (
      this.byName.get(nameOrFnName) ||
      this.byFnName.get(nameOrFnName) ||
      this.byName.get(nameOrFnName.replace(/_/g, "."))
    );
  }

  listAll(): AgentToolDefinition[] {
    return Array.from(this.byName.values()).sort((a, b) =>
      a.fnName.localeCompare(b.fnName)
    );
  }

  listNamespaces(): ToolNamespace[] {
    const set = new Set<ToolNamespace>();
    for (const tool of this.byName.values()) {
      set.add(tool.namespace);
    }
    return Array.from(set).sort();
  }

  /**
   * Filters tools strictly by store features and actor RBAC permissions.
   * Note: Owners & SuperAdmins pass RBAC automatically; staff are checked per key.
   */
  async filterAccessibleTools(
    tools: AgentToolDefinition[],
    access: ToolAccessCheckInput
  ): Promise<AgentToolDefinition[]> {
    const enabledFeatures = new Set(access.profile?.enabledFeatures || []);
    const permissionCache = new Map<string, boolean>();

    const checkPerm = async (key: string): Promise<boolean> => {
      if (access.actor.isSuperAdmin || access.actor.isOwner) return true;
      if (permissionCache.has(key)) return permissionCache.get(key)!;
      const ok = await access.hasPermission(key);
      permissionCache.set(key, ok);
      return ok;
    };

    const allowed: AgentToolDefinition[] = [];
    for (const tool of tools) {
      // Partitioning Guard: verify tool namespace is permitted for this agent role
      if (!isNamespaceAllowedForRole(tool.namespace, access.role)) {
        continue;
      }

      if (tool.requiredFeatures && tool.requiredFeatures.length > 0 && access.profile) {
        const missingFeature = tool.requiredFeatures.some((f) => !enabledFeatures.has(f));
        if (missingFeature) continue;
      }

      let permOk = true;
      for (const perm of tool.requiredPermissions) {
        if (!(await checkPerm(perm))) {
          permOk = false;
          break;
        }
      }
      if (permOk) allowed.push(tool);
    }

    return allowed.sort((a, b) => a.fnName.localeCompare(b.fnName));
  }

  /**
   * Returns active tool schemas ONLY for the activated namespaces (plus "core").
   * Deterministic alphabetical ordering preserves provider prompt prefix caches.
   */
  async getActiveSchemasForModel(params: {
    activeNamespaces: ToolNamespace[];
    access: ToolAccessCheckInput;
  }): Promise<{ tools: AgentToolDefinition[]; schemas: ProviderToolSchema[] }> {
    const roleFiltered = params.activeNamespaces.filter((ns) =>
      isNamespaceAllowedForRole(ns, params.access.role)
    );
    const namespaceSet = new Set<ToolNamespace>(["core", ...roleFiltered]);
    const candidates = this.listAll().filter((t) => namespaceSet.has(t.namespace));
    const tools = await this.filterAccessibleTools(candidates, params.access);

    const schemas: ProviderToolSchema[] = tools.map((t) => ({
      name: t.fnName,
      description: t.description,
      jsonSchema: toProviderJsonSchema(t.inputSchema),
    }));

    return { tools, schemas };
  }

  /**
   * Compact catalog index used by `tools_discover` so the model can search and load
   * additional namespaces without pre-loading 50+ full JSON schemas.
   */
  async searchCatalog(params: {
    query?: string;
    namespace?: ToolNamespace;
    access: ToolAccessCheckInput;
  }): Promise<Array<{ name: string; fnName: string; namespace: ToolNamespace; description: string; riskLevel: string }>> {
    const allPermitted = await this.filterAccessibleTools(this.listAll(), params.access);
    const q = (params.query || "").trim().toLowerCase();

    return allPermitted
      .filter((t) => {
        if (params.namespace && t.namespace !== params.namespace) return false;
        if (!q) return true;
        const haystack = [
          t.name,
          t.fnName,
          t.namespace,
          t.description,
          ...(t.keywords || []),
        ]
          .join(" ")
          .toLowerCase();
        return q
          .split(/\s+/)
          .filter(Boolean)
          .some((tok) => haystack.includes(tok));
      })
      .map((t) => ({
        name: t.name,
        fnName: t.fnName,
        namespace: t.namespace,
        description: t.description,
        riskLevel: t.riskLevel,
      }));
  }
}

/**
 * Built-in progressive discovery tool allowing the model to inspect & activate
 * additional tool namespaces on demand within the same run.
 */
export function createToolsDiscoverTool(
  registry: AgentToolRegistry,
  accessProvider: (storeId: string, userId: string, isSuperAdmin: boolean, isOwner?: boolean, role?: AgentRole) => ToolAccessCheckInput
): AgentToolDefinition<any> {
  const inputSchema = z.object({
    query: z
      .string()
      .optional()
      .describe("Keyword to search permitted tools (e.g. 'refund', 'inventory', 'b2b', 'research', 'git')"),
    activateNamespaces: z
      .array(
        z.enum([
          "core",
          "commerce.store",
          "commerce.catalog",
          "commerce.inventory",
          "commerce.orders",
          "commerce.customers",
          "commerce.marketing",
          "commerce.storefront",
          "commerce.finance",
          "commerce.advanced",
          "research.web",
          "coding.repo",
          "mcp.external",
        ])
      )
      .optional()
      .describe("Namespaces to activate for subsequent turns in this run"),
  });

  const def: AgentToolDefinition<typeof inputSchema> = {
    name: "tools.discover",
    fnName: "tools_discover",
    namespace: "core",
    description:
      "Search permitted tools by keyword or activate additional tool namespaces (e.g. commerce.orders, commerce.catalog, research.web, coding.repo) for this run.",
    inputSchema,
    requiredPermissions: [],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 3000,
    auditPolicy: "none",
    keywords: ["tools", "discover", "search", "capabilities", "namespace"],
    handler: async (args, ctx) => {
      const role = (ctx.workingMemory?.agentRole as AgentRole | undefined) || undefined;
      const access = accessProvider(
        ctx.actor.storeId,
        ctx.actor.userId,
        ctx.actor.isSuperAdmin,
        ctx.actor.isOwner,
        role
      );
      const matches = await registry.searchCatalog({
        query: args.query,
        access,
      });

      const requested = (args.activateNamespaces || []).filter((ns) =>
        isNamespaceAllowedForRole(ns, role)
      );
      const discovered = matches.slice(0, 6).map((m) => m.namespace).filter((ns) =>
        isNamespaceAllowedForRole(ns, role)
      );

      const activated = Array.from(
        new Set<ToolNamespace>([
          ...requested,
          ...discovered,
        ])
      );

      if (ctx.workingMemory) {
        const existing = Array.isArray(ctx.workingMemory.activatedNamespaces)
          ? (ctx.workingMemory.activatedNamespaces as ToolNamespace[])
          : [];
        ctx.workingMemory.activatedNamespaces = Array.from(
          new Set<ToolNamespace>([...existing, ...activated])
        );
      }

      return {
        success: true,
        message: `Found ${matches.length} permitted tools. Activated namespaces: ${activated.join(", ") || "none"}.`,
        data: {
          activatedNamespaces: activated,
          matches: matches.slice(0, 20),
        },
      };
    },
  };

  return def;
}
