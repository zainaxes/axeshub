import { z } from "zod";
import { defineAgentTool } from "@/lib/agent/tools/registry";
import type {
  AgentToolDefinition,
  ToolExecutionContext,
  ToolPackId,
} from "@/lib/agent/types";
import type { ToolRegistry } from "@/lib/agent/tools/registry";

export function buildCoreTools(getRegistry: () => ToolRegistry): AgentToolDefinition[] {
  const discoverTools = defineAgentTool({
    name: "discover_tools",
    pack: "core",
    description:
      "Discover and activate specialized tool packs (catalog, orders_cod, discounts, theme_engine, seo_geo, analytics, automations, shopper, executive ops) matching a query. Always call this before claiming a capability is missing.",
    inputSchema: z.object({
      query: z
        .string()
        .min(1)
        .max(120)
        .describe("Keyword or pack name such as 'catalog', 'orders', 'cod', 'seo', 'theme', 'analytics'"),
    }),
    riskTier: 0,
    allowedModes: ["PUBLIC_SHOPPER", "PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    idempotent: true,
    execute: async (ctx: ToolExecutionContext, args: { query: string }) => {
      const registry = getRegistry();
      const result = registry.discoverTools(ctx.identity, args.query);
      for (const packId of result.activatedPacks) {
        ctx.activePacks.add(packId as ToolPackId);
        ctx.discoverPack?.(packId as ToolPackId);
      }

      const packNotes = result.packs
        .map((p) => `[${p.id}] ${p.jitInstructions}`)
        .join("\n");

      return {
        success: true,
        summary: `Activated ${result.activatedPacks.length} pack(s): ${result.tools.length} tool(s) ready.`,
        data: {
          activatedPacks: result.activatedPacks,
          tools: result.tools.map((t) => ({
            name: t.name,
            pack: t.pack,
            riskTier: t.riskTier,
            description: t.description,
          })),
        },
        jitInstructions: packNotes || undefined,
      };
    },
  });

  const askClarification = defineAgentTool({
    name: "ask_clarification",
    pack: "core",
    description:
      "Present a crisp clarifying question with 1-click decision chips when a request is ambiguous or conflicts with live store data (e.g., low-margin SKUs during a bulk discount).",
    inputSchema: z.object({
      question: z.string().min(4).max(400),
      options: z
        .array(
          z.object({
            id: z.string().min(1).max(64),
            label: z.string().min(1).max(80),
            promptValue: z.string().min(1).max(240),
            recommended: z.boolean().optional(),
          })
        )
        .min(2)
        .max(5),
    }),
    riskTier: 0,
    allowedModes: ["PUBLIC_SHOPPER", "PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    idempotent: true,
    uiComponentType: "clarification_chips",
    execute: async (_ctx, args) => ({
      success: true,
      summary: args.question,
      data: { question: args.question, options: args.options },
      uiComponentType: "clarification_chips",
      uiPayload: { question: args.question, options: args.options },
    }),
  });

  const getActiveContext = defineAgentTool({
    name: "get_active_context",
    pack: "core",
    description:
      "Inspect the verified server-side identity, active role mode, and store scope for the current session.",
    inputSchema: z.object({}),
    riskTier: 0,
    allowedModes: ["PUBLIC_SHOPPER", "PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    idempotent: true,
    execute: async (ctx) => ({
      success: true,
      summary: `Scope: ${ctx.identity.roleMode}${ctx.identity.storeName ? ` (${ctx.identity.storeName})` : ""}`,
      data: {
        roleMode: ctx.identity.roleMode,
        storeId: ctx.storeId,
        storeName: ctx.identity.storeName,
        storeSlug: ctx.identity.storeSlug,
        activePacks: Array.from(ctx.activePacks),
      },
    }),
  });

  const recallMemory = defineAgentTool({
    name: "recall_memory",
    pack: "core",
    description:
      "Recall saved workspace preferences, SOPs/playbooks, or persistent operational memories.",
    inputSchema: z.object({
      scope: z
        .enum(["store", "founder", "playbook", "preference", "all"])
        .default("all"),
      query: z.string().max(120).optional(),
      limit: z.number().int().min(1).max(20).default(10),
    }),
    riskTier: 0,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    idempotent: true,
    execute: async (ctx, args) => {
      let query = ctx.supabase
        .from("agent_memories")
        .select("id, scope, memory_key, title, trigger_slash, value_json, updated_at")
        .order("priority", { ascending: false })
        .order("updated_at", { ascending: false })
        .limit(args.limit);

      if (ctx.identity.roleMode !== "FOUNDER_OWNER") {
        if (!ctx.storeId) {
          return { success: false, summary: "Missing store context.", error: "Missing store context." };
        }
        query = query
          .eq("store_id", ctx.storeId)
          .in("scope", ["store", "catalog", "operations", "builder", "preference", "playbook"]);
      } else if (ctx.storeId) {
        query = query.or(`store_id.eq.${ctx.storeId},store_id.is.null`);
      }

      if (args.scope !== "all") {
        query = query.eq("scope", args.scope);
      }

      const { data, error } = await query;
      if (error) {
        return { success: false, summary: error.message, error: error.message };
      }

      const rows = (data || []).filter((row: Record<string, unknown>) => {
        if (!args.query?.trim()) return true;
        const q = args.query.trim().toLowerCase();
        return JSON.stringify(row).toLowerCase().includes(q);
      });

      return {
        success: true,
        summary: `Loaded ${rows.length} memory record(s).`,
        data: { memories: rows },
      };
    },
  });

  const saveMemory = defineAgentTool({
    name: "save_memory",
    pack: "core",
    description:
      "Save a durable preference, operating rule, or reusable playbook SOP to persistent memory.",
    inputSchema: z.object({
      memoryKey: z.string().min(2).max(80),
      scope: z.enum(["store", "founder", "playbook", "preference"]).default("store"),
      title: z.string().min(2).max(120),
      content: z.string().min(2).max(4000),
      triggerSlash: z.string().max(40).optional(),
      platformWide: z.boolean().default(false),
    }),
    riskTier: 1,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    idempotent: true,
    uiComponentType: "action_result",
    captureBeforeSnapshot: async (ctx, args) => {
      const targetStoreId =
        args.platformWide && ctx.identity.roleMode === "FOUNDER_OWNER"
          ? null
          : ctx.storeId;

      let query = ctx.supabase
        .from("agent_memories")
        .select("*")
        .eq("scope", args.scope)
        .eq("memory_key", args.memoryKey);

      query = targetStoreId ? query.eq("store_id", targetStoreId) : query.is("store_id", null);
      const { data } = await query.maybeSingle();

      return {
        entityType: "agent_memories",
        entityIds: data?.id ? [String(data.id)] : [],
        records: data ? [data as Record<string, unknown>] : [],
        capturedAt: new Date().toISOString(),
      };
    },
    applyRollback: async (ctx, snapshot, args) => {
      if (snapshot.records.length === 0) {
        const key = String(args.memoryKey || "");
        let del = ctx.supabase.from("agent_memories").delete().eq("memory_key", key);
        if (ctx.storeId) del = del.eq("store_id", ctx.storeId);
        await del;
        return { success: true, summary: `Removed saved memory "${key}".` };
      }
      const prev = snapshot.records[0];
      await ctx.supabase
        .from("agent_memories")
        .update({
          value_json: prev.value_json,
          title: prev.title,
          trigger_slash: prev.trigger_slash,
          updated_at: new Date().toISOString(),
        })
        .eq("id", prev.id);
      return { success: true, summary: `Restored previous memory "${String(prev.memory_key)}".` };
    },
    execute: async (ctx, args) => {
      const isFounderScope =
        ctx.identity.roleMode === "FOUNDER_OWNER" &&
        (args.platformWide || args.scope === "founder" || !ctx.storeId);

      const safeScope =
        ctx.identity.roleMode !== "FOUNDER_OWNER" && args.scope === "founder"
          ? "store"
          : args.scope;

      const targetStoreId = isFounderScope ? null : ctx.storeId;
      if (!targetStoreId && ctx.identity.roleMode !== "FOUNDER_OWNER") {
        return { success: false, summary: "Missing store scope.", error: "Missing store scope." };
      }

      const payload = {
        store_id: targetStoreId,
        owner_user_id: ctx.identity.userId,
        scope: safeScope,
        memory_key: args.memoryKey.trim(),
        title: args.title.trim(),
        trigger_slash: args.triggerSlash?.trim() || null,
        value_json: { content: args.content.trim(), updatedBy: ctx.identity.userEmail },
        source: "agent_verified",
        is_active: true,
        updated_at: new Date().toISOString(),
      };

      if (targetStoreId) {
        const { data, error } = await ctx.supabase
          .from("agent_memories")
          .upsert(payload, { onConflict: "store_id,scope,memory_key" })
          .select("id, memory_key, scope, title")
          .single();
        if (error) return { success: false, summary: error.message, error: error.message };
        return {
          success: true,
          summary: `Saved ${safeScope} memory "${args.title}".`,
          data: { memory: data },
          uiComponentType: "action_result",
          uiPayload: {
            title: `Memory saved: ${args.title}`,
            detail: args.memoryKey,
            status: "success",
          },
        };
      }

      const { data: existing } = await ctx.supabase
        .from("agent_memories")
        .select("id")
        .is("store_id", null)
        .eq("owner_user_id", ctx.identity.userId!)
        .eq("scope", safeScope)
        .eq("memory_key", args.memoryKey.trim())
        .maybeSingle();

      const res = existing?.id
        ? await ctx.supabase
            .from("agent_memories")
            .update(payload)
            .eq("id", existing.id)
            .select("id, memory_key, scope, title")
            .single()
        : await ctx.supabase
            .from("agent_memories")
            .insert(payload)
            .select("id, memory_key, scope, title")
            .single();

      if (res.error) return { success: false, summary: res.error.message, error: res.error.message };
      return {
        success: true,
        summary: `Saved founder ${safeScope} memory "${args.title}".`,
        data: { memory: res.data },
        uiComponentType: "action_result",
        uiPayload: {
          title: `Founder memory saved: ${args.title}`,
          detail: args.memoryKey,
          status: "success",
        },
      };
    },
  });

  return [discoverTools, askClarification, getActiveContext, recallMemory, saveMemory];
}
