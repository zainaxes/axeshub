import { z } from "zod";
import { defineAgentTool } from "@/lib/agent/tools/registry";
import type { AgentToolDefinition } from "@/lib/agent/types";

const PROTECTED_SYSTEM_STORE_ID = "00000000-0000-0000-0000-000000000001";

export function buildFounderOpsTools(): AgentToolDefinition[] {
  const platformDigest = defineAgentTool({
    name: "founder_platform_digest",
    pack: "founder_ops",
    description:
      "Founder-only executive platform briefing: active store count, 24h order volume, gross platform GMV, unresolved critical errors, and pending HITL approvals.",
    inputSchema: z.object({
      hours: z.number().int().min(1).max(720).default(24),
    }),
    riskTier: 0,
    allowedModes: ["FOUNDER_OWNER"],
    idempotent: true,
    uiComponentType: "data_card",
    execute: async (ctx, args) => {
      const since = new Date(Date.now() - args.hours * 60 * 60 * 1000).toISOString();

      const [storesRes, ordersRes, errorsRes, approvalsRes] = await Promise.all([
        ctx.supabase.from("stores").select("id, name, slug, created_at").order("created_at", { ascending: false }),
        ctx.supabase
          .from("orders")
          .select("id, store_id, total_price, fulfillment_status, payment_method, created_at")
          .gte("created_at", since),
        ctx.supabase
          .from("store_errors")
          .select("id, store_slug, severity, is_resolved, created_at")
          .eq("is_resolved", false)
          .order("created_at", { ascending: false })
          .limit(50),
        ctx.supabase
          .from("agent_approvals")
          .select("id", { count: "exact", head: true })
          .eq("status", "PENDING"),
      ]);

      const stores = storesRes.data || [];
      const orders = ordersRes.data || [];
      const errors = errorsRes.data || [];
      const validOrders = orders.filter((o: Record<string, unknown>) => o.fulfillment_status !== "cancelled");
      const gmv = validOrders.reduce((s: number, o: Record<string, unknown>) => s + Number(o.total_price || 0), 0);
      const criticalErrors = errors.filter((e: Record<string, unknown>) => e.severity === "critical").length;
      const healthScore = Math.max(0, 100 - Math.min(100, criticalErrors * 15 + errors.length * 2));

      return {
        success: true,
        summary: `Platform (${args.hours}h): ${stores.length} stores, ${validOrders.length} orders (GMV ${gmv}), ${errors.length} unresolved errors (${criticalErrors} critical), health ${healthScore}/100.`,
        data: {
          windowHours: args.hours,
          totalStores: stores.length,
          recentOrdersCount: validOrders.length,
          recentGmv: gmv,
          unresolvedErrorsCount: errors.length,
          criticalErrorsCount: criticalErrors,
          pendingApprovalsCount: approvalsRes.count || 0,
          healthScore,
          newestStores: stores.slice(0, 5),
        },
        uiComponentType: "data_card",
        uiPayload: {
          title: `Platform Executive Digest (${args.hours}h)`,
          kpis: [
            { label: "Total Stores", value: stores.length },
            { label: `${args.hours}h Orders`, value: validOrders.length },
            { label: `${args.hours}h GMV`, value: gmv },
            { label: "Health Score", value: `${healthScore}/100` },
          ],
          columns: [
            { key: "name", label: "Store" },
            { key: "slug", label: "Slug" },
            { key: "created_at", label: "Created" },
          ],
          rows: stores.slice(0, 8),
        },
      };
    },
  });

  const listStores = defineAgentTool({
    name: "founder_list_stores",
    pack: "founder_ops",
    description: "List stores across Axes Hub with optional search query (Founder only).",
    inputSchema: z.object({
      query: z.string().max(100).optional(),
      limit: z.number().int().min(1).max(20).default(15),
    }),
    riskTier: 0,
    allowedModes: ["FOUNDER_OWNER"],
    idempotent: true,
    uiComponentType: "data_card",
    execute: async (ctx, args) => {
      let req = ctx.supabase
        .from("stores")
        .select("id, name, slug, contact_number, whatsapp_number, created_at")
        .order("created_at", { ascending: false })
        .limit(args.limit);

      if (args.query?.trim()) {
        const q = args.query.trim();
        req = req.or(`name.ilike.%${q}%,slug.ilike.%${q}%`);
      }

      const { data, error } = await req;
      if (error) return { success: false, summary: error.message, error: error.message };
      return {
        success: true,
        summary: `Listed ${(data || []).length} store(s).`,
        data: { stores: data || [] },
        uiComponentType: "data_card",
        uiPayload: {
          title: "Platform Stores",
          columns: [
            { key: "name", label: "Name" },
            { key: "slug", label: "Slug" },
            { key: "id", label: "ID" },
          ],
          rows: data || [],
        },
      };
    },
  });

  const listPlatformErrors = defineAgentTool({
    name: "founder_list_errors",
    pack: "founder_ops",
    description: "Inspect recent unresolved storefront/edge errors across all tenants (Founder only).",
    inputSchema: z.object({
      storeSlug: z.string().max(80).optional(),
      severity: z.enum(["critical", "warning", "info"]).optional(),
      limit: z.number().int().min(1).max(20).default(15),
    }),
    riskTier: 0,
    allowedModes: ["FOUNDER_OWNER"],
    idempotent: true,
    uiComponentType: "data_card",
    execute: async (ctx, args) => {
      let req = ctx.supabase
        .from("store_errors")
        .select("id, store_slug, severity, message, route, is_resolved, created_at")
        .eq("is_resolved", false)
        .order("created_at", { ascending: false })
        .limit(args.limit);

      if (args.storeSlug) req = req.eq("store_slug", args.storeSlug);
      if (args.severity) req = req.eq("severity", args.severity);

      const { data, error } = await req;
      if (error) return { success: false, summary: error.message, error: error.message };
      return {
        success: true,
        summary: `Found ${(data || []).length} unresolved error(s).`,
        data: { errors: data || [] },
        uiComponentType: "data_card",
        uiPayload: {
          title: "Unresolved Platform Errors",
          columns: [
            { key: "store_slug", label: "Store" },
            { key: "severity", label: "Severity" },
            { key: "message", label: "Error" },
          ],
          rows: (data || []).map((e: Record<string, unknown>) => ({
            id: e.id,
            store_slug: String(e.store_slug || ""),
            severity: String(e.severity || "warning"),
            message: String(e.message || "").slice(0, 100),
          })),
        },
      };
    },
  });

  const resolvePlatformErrors = defineAgentTool({
    name: "founder_resolve_errors",
    pack: "founder_ops",
    description: "Mark unresolved platform errors as resolved for a store slug or error IDs (Founder only).",
    inputSchema: z.object({
      errorIds: z.array(z.string().uuid()).min(1).max(25),
    }),
    riskTier: 1,
    allowedModes: ["FOUNDER_OWNER"],
    idempotent: true,
    captureBeforeSnapshot: async (ctx, args) => ({
      entityType: "store_errors",
      entityIds: args.errorIds,
      records: args.errorIds.map((id) => ({ id, is_resolved: false })),
      capturedAt: new Date().toISOString(),
    }),
    applyRollback: async (ctx, snapshot) => {
      await ctx.supabase
        .from("store_errors")
        .update({ is_resolved: false, resolved_at: null })
        .in("id", snapshot.entityIds);
      return { success: true, summary: `Reopened ${snapshot.entityIds.length} error(s).` };
    },
    execute: async (ctx, args) => {
      const { error } = await ctx.supabase
        .from("store_errors")
        .update({ is_resolved: true, resolved_at: new Date().toISOString() })
        .in("id", args.errorIds);
      if (error) return { success: false, summary: error.message, error: error.message };
      return {
        success: true,
        summary: `Resolved ${args.errorIds.length} platform error(s).`,
        data: { resolvedIds: args.errorIds },
        deepLink: "/dashboard/admin/errors",
      };
    },
  });

  const globalCodSweep = defineAgentTool({
    name: "founder_global_cod_sweep",
    pack: "founder_ops",
    description:
      "Cross-store COD fraud-shield sweep aggregating repeat cancelled phone hashes across ALL stores on Axes Hub (Founder only).",
    inputSchema: z.object({
      days: z.number().int().min(1).max(60).default(14),
      minCancelledCount: z.number().int().min(1).max(10).default(2),
    }),
    riskTier: 0,
    allowedModes: ["FOUNDER_OWNER"],
    idempotent: true,
    uiComponentType: "data_card",
    execute: async (ctx, args) => {
      const since = new Date(Date.now() - args.days * 24 * 60 * 60 * 1000).toISOString();
      const { data: orders, error } = await ctx.supabase
        .from("orders")
        .select("id, store_id, customer_phone, total_price, fulfillment_status, payment_method")
        .gte("created_at", since)
        .limit(1000);

      if (error) return { success: false, summary: error.message, error: error.message };

      const byPhone = new Map<
        string,
        { phoneTail: string; cancels: number; total: number; stores: Set<string>; gmvAtRisk: number }
      >();

      for (const o of orders || []) {
        const phone = String(o.customer_phone || "").replace(/\D/g, "").slice(-10);
        if (!phone) continue;
        const entry = byPhone.get(phone) || {
          phoneTail: `***${phone.slice(-4)}`,
          cancels: 0,
          total: 0,
          stores: new Set<string>(),
          gmvAtRisk: 0,
        };
        entry.total += 1;
        entry.stores.add(String(o.store_id));
        if (o.fulfillment_status === "cancelled") {
          entry.cancels += 1;
          entry.gmvAtRisk += Number(o.total_price || 0);
        }
        byPhone.set(phone, entry);
      }

      const offenders = Array.from(byPhone.values())
        .filter((e) => e.cancels >= args.minCancelledCount)
        .sort((a, b) => b.cancels - a.cancels)
        .slice(0, 20)
        .map((e) => ({
          phoneTail: e.phoneTail,
          cancelledOrders: e.cancels,
          totalOrders: e.total,
          storesAffected: e.stores.size,
          cancelledValue: e.gmvAtRisk,
        }));

      return {
        success: true,
        summary: `Global COD sweep (${args.days}d): analyzed ${(orders || []).length} orders; found ${offenders.length} repeat offender pattern(s).`,
        data: { offenders },
        uiComponentType: "data_card",
        uiPayload: {
          title: `Global COD Repeat Abusers (${offenders.length})`,
          columns: [
            { key: "phoneTail", label: "Phone" },
            { key: "cancelledOrders", label: "Cancelled" },
            { key: "storesAffected", label: "Stores" },
            { key: "cancelledValue", label: "Value" },
          ],
          rows: offenders,
        },
      };
    },
  });

  const purgeStoreDestructive = defineAgentTool({
    name: "founder_purge_store",
    pack: "founder_ops",
    description:
      "DESTRUCTIVE Tier 3 action: permanently delete a non-system client store and its catalog data. Requires typed confirmation + immutable audit log.",
    inputSchema: z.object({
      targetStoreId: z.string().uuid(),
      reason: z.string().min(5).max(300),
    }),
    riskTier: 3,
    allowedModes: ["FOUNDER_OWNER"],
    idempotent: false,
    buildDryRunDiff: async (ctx, args) => {
      const { data: st } = await ctx.supabase
        .from("stores")
        .select("id, name, slug")
        .eq("id", args.targetStoreId)
        .maybeSingle();
      const slug = String(st?.slug || args.targetStoreId);
      return {
        title: `DESTRUCTIVE: Purge Store "${String(st?.name || slug)}"`,
        description: `Permanently deletes store "${slug}". Reason: ${args.reason}`,
        affectedCount: 1,
        requiresTypedConfirmation: true,
        confirmationPhrase: `DELETE ${slug}`,
        items: [
          {
            targetId: args.targetStoreId,
            label: slug,
            before: (st as Record<string, unknown>) || { id: args.targetStoreId },
            after: { purged: true },
          },
        ],
      };
    },
    execute: async (ctx, args) => {
      if (args.targetStoreId === PROTECTED_SYSTEM_STORE_ID) {
        return {
          success: false,
          summary: "Protected system store cannot be deleted.",
          error: "Protected system store.",
        };
      }
      const { error } = await ctx.supabase
        .from("stores")
        .delete()
        .eq("id", args.targetStoreId);
      if (error) return { success: false, summary: error.message, error: error.message };
      return {
        success: true,
        summary: `Purged store ${args.targetStoreId}.`,
        data: { purgedStoreId: args.targetStoreId },
        deepLink: "/dashboard/admin/stores",
      };
    },
  });

  const inspectStore = defineAgentTool({
    name: "founder_inspect_store",
    pack: "founder_ops",
    description:
      "Deep diagnostic inspection of any client store by storeId or slug: settings, product count, recent orders, and unresolved errors (Founder only).",
    inputSchema: z.object({
      targetStoreId: z.string().uuid().optional(),
      slug: z.string().max(80).optional(),
    }),
    riskTier: 0,
    allowedModes: ["FOUNDER_OWNER"],
    idempotent: true,
    execute: async (ctx, args) => {
      let query = ctx.supabase.from("stores").select("id, name, slug, contact_number, whatsapp_number, seo_title, created_at, updated_at");
      if (args.targetStoreId) query = query.eq("id", args.targetStoreId);
      else if (args.slug) query = query.eq("slug", args.slug.trim().toLowerCase());
      else if (ctx.storeId) query = query.eq("id", ctx.storeId);
      else return { success: false, summary: "Provide targetStoreId or slug.", error: "Missing target" };

      const { data: store, error } = await query.maybeSingle();
      if (error || !store) return { success: false, summary: "Store not found.", error: error?.message || "Not found" };

      const [{ count: prodCount }, { count: ordCount }, { count: errCount }] = await Promise.all([
        ctx.supabase.from("products").select("id", { count: "exact", head: true }).eq("store_id", store.id),
        ctx.supabase.from("orders").select("id", { count: "exact", head: true }).eq("store_id", store.id),
        ctx.supabase
          .from("store_errors")
          .select("id", { count: "exact", head: true })
          .eq("store_slug", store.slug)
          .eq("is_resolved", false),
      ]);

      return {
        success: true,
        summary: `Store "${store.name}" (${store.slug}): ${prodCount || 0} products, ${ordCount || 0} orders, ${errCount || 0} open errors.`,
        data: {
          store,
          counts: { products: prodCount || 0, orders: ordCount || 0, openErrors: errCount || 0 },
        },
      };
    },
  });

  return [
    platformDigest,
    listStores,
    inspectStore,
    listPlatformErrors,
    resolvePlatformErrors,
    globalCodSweep,
    purgeStoreDestructive,
  ];
}
