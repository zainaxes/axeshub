import { z } from "zod";
import { authorizePermission } from "@/lib/settings/rbac";
import { AgentEventManager } from "./events/stream";
import { SupabaseMemoryRepository } from "./memory/manager";
import { AgentOrchestrator } from "./orchestrator";
import { SupabaseAgentRepository } from "./persistence/repository";
import { createDefaultProviderRegistry, ProviderAdapterRegistry } from "./providers";
import { AgentPermissionEngine, normalizePermissionKey } from "./security/permissions";
import { createCodingTools } from "./coding";
import { createKnowledgeLookupTool } from "./knowledge";
import { createResearchTools } from "./research";
import { registerAllCommerceTools } from "./tools/commerce";
import { AgentToolRegistry, createToolsDiscoverTool } from "./tools/registry";
import type { AgentRuntimeActor, StoreBusinessProfile } from "./types";

// Process-wide event manager & active AbortControllers so SSE /events and /cancel work seamlessly across routes
const globalEventManager = new AgentEventManager();
const globalRunControllers = new Map<string, AbortController>();

export function getGlobalAgentEventManager(): AgentEventManager {
  return globalEventManager;
}

/**
 * Creates a request-scoped AgentOrchestrator wired to Supabase persistence,
 * RBAC permission engine, multi-provider BYOK adapters, and progressive tool discovery.
 */
export function createServerAgentRuntime(params: {
  client: any;
  providerRegistry?: ProviderAdapterRegistry;
  toolRegistry?: AgentToolRegistry;
}) {
  const repository = new SupabaseAgentRepository(params.client);
  const permissionEngine = new AgentPermissionEngine(authorizePermission);
  const registry = params.toolRegistry || buildCoreToolRegistry(permissionEngine);
  const providerRegistry = params.providerRegistry || createDefaultProviderRegistry();

  const orchestrator = new AgentOrchestrator({
    repository,
    providerRegistry,
    toolRegistry: registry,
    permissionEngine,
    eventManager: globalEventManager,
    memoryRepository: new SupabaseMemoryRepository(params.client),
    runControllers: globalRunControllers,
    accessBuilder: (actor: AgentRuntimeActor, profile?: StoreBusinessProfile | null, role?: any) => ({
      actor,
      profile,
      role,
      hasPermission: async (key: string) => {
        const res = await authorizePermission(
          actor.storeId,
          actor.userId,
          normalizePermissionKey(key)
        );
        return res.authorized;
      },
    }),
  });

  return {
    orchestrator,
    repository,
    toolRegistry: registry,
    providerRegistry,
    permissionEngine,
    eventManager: globalEventManager,
  };
}

export function buildCoreToolRegistry(permissionEngine: AgentPermissionEngine): AgentToolRegistry {
  const registry = new AgentToolRegistry();

  const accessProvider = (
    storeId: string,
    userId: string,
    isSuperAdmin: boolean,
    isOwner?: boolean,
    role?: any
  ) => ({
    actor: {
      storeId,
      storeName: "",
      storeSlug: "",
      userId,
      userEmail: "",
      isSuperAdmin,
      isOwner,
    },
    role,
    hasPermission: async (key: string) => {
      const check = await permissionEngine.checkToolPermission(
        { name: "tools.discover", requiredPermissions: [key] },
        {
          storeId,
          storeName: "",
          storeSlug: "",
          userId,
          userEmail: "",
          isSuperAdmin,
          isOwner,
        }
      );
      return check.authorized;
    },
  });

  registry.register(createToolsDiscoverTool(registry, accessProvider));
  registry.register(createKnowledgeLookupTool());
  registerAllCommerceTools(registry);
  registry.registerMany(createResearchTools());
  registry.registerMany(createCodingTools());

  // Core store snapshot tool (registered as an explicit tool, NOT blindly injected in systemPrompt)
  registry.register({
    name: "store.overview",
    fnName: "store_overview",
    namespace: "core",
    description: "Read current product, order, and customer counts for the active store.",
    inputSchema: z.object({}),
    requiredPermissions: ["analytics.view_device_location"],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 8000,
    auditPolicy: "none",
    keywords: ["overview", "summary", "counts", "store", "snapshot"],
    handler: async (_args, ctx) => {
      const [productsRes, ordersRes, customersRes] = await Promise.all([
        ctx.client
          .from("products")
          .select("id", { count: "exact", head: true })
          .eq("store_id", ctx.actor.storeId),
        ctx.client
          .from("orders")
          .select("id", { count: "exact", head: true })
          .eq("store_id", ctx.actor.storeId),
        ctx.client
          .from("customer_profiles")
          .select("id", { count: "exact", head: true })
          .eq("store_id", ctx.actor.storeId),
      ]);

      return {
        success: true,
        message: `Store "${ctx.actor.storeName}": ${productsRes.count ?? 0} products, ${ordersRes.count ?? 0} orders, ${customersRes.count ?? 0} customers.`,
        data: {
          productsCount: productsRes.count ?? 0,
          ordersCount: ordersRes.count ?? 0,
          customersCount: customersRes.count ?? 0,
        },
      };
    },
  });

  return registry;
}
