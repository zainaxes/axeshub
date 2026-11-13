import { z } from "zod";
import type { AgentToolDefinition } from "../../types";
import { slugifyValue } from "./helpers";

export function createAdvancedCommerceTools(): AgentToolDefinition<any>[] {
  const b2bWholesaleSchema = z.object({
    action: z.enum(["list_companies", "create_company", "upsert_catalog"]),
    companyId: z.string().uuid().optional(),
    companyName: z.string().min(2).max(160).optional(),
    paymentTerms: z.enum(["due_on_fulfillment", "net_15", "net_30", "net_60"]).optional(),
    taxId: z.string().max(80).optional(),
    catalogName: z.string().max(120).optional(),
    discountPercentage: z.number().min(0).max(95).optional(),
    customPrices: z.record(z.string(), z.number().min(0)).optional(),
  });
  const b2bWholesale: AgentToolDefinition<typeof b2bWholesaleSchema> = {
    name: "advanced.b2b_wholesale",
    fnName: "advanced_b2b_wholesale",
    namespace: "commerce.advanced",
    description: "Manage B2B wholesale companies, Net-15/30/60 payment terms, tax IDs, and custom company price-list catalogs.",
    inputSchema: b2bWholesaleSchema,
    requiredPermissions: ["orders.draft_orders"],
    riskLevel: "medium",
    idempotent: false,
    timeoutMs: 10000,
    auditPolicy: "mutations_only",
    keywords: ["b2b", "wholesale", "net terms", "company", "price list", "catalog"],
    handler: async (args, ctx) => {
      if (args.action === "list_companies") {
        const [compRes, catRes] = await Promise.all([
          ctx.client.from("b2b_companies").select("*").eq("store_id", ctx.actor.storeId),
          ctx.client.from("b2b_catalogs").select("*").eq("store_id", ctx.actor.storeId),
        ]);
        if (compRes.error) return { success: false, errorCode: "INTERNAL_ERROR", message: compRes.error.message };
        return {
          success: true,
          message: `Loaded ${(compRes.data || []).length} B2B companies and ${(catRes.data || []).length} wholesale catalogs.`,
          data: { companies: compRes.data || [], catalogs: catRes.data || [] },
        };
      }

      if (args.action === "create_company") {
        if (!args.companyName) return { success: false, errorCode: "VALIDATION_ERROR", message: "companyName is required." };
        const { data, error } = await ctx.client
          .from("b2b_companies")
          .insert({
            store_id: ctx.actor.storeId,
            name: args.companyName,
            payment_terms: args.paymentTerms || "net_30",
            tax_id: args.taxId || null,
            status: "active",
          })
          .select("*")
          .single();
        if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
        return { success: true, mutated: true, affectedEntity: { type: "b2b_company", id: data.id, name: data.name }, message: `Created B2B company "${data.name}" (${data.payment_terms}).`, data };
      }

      if (!args.companyId || !args.catalogName) {
        return { success: false, errorCode: "VALIDATION_ERROR", message: "companyId and catalogName are required." };
      }
      const { data, error } = await ctx.client
        .from("b2b_catalogs")
        .insert({
          store_id: ctx.actor.storeId,
          company_id: args.companyId,
          name: args.catalogName,
          discount_percentage: args.discountPercentage ?? 0,
          custom_prices: args.customPrices || {},
        })
        .select("*")
        .single();
      if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
      return { success: true, mutated: true, affectedEntity: { type: "b2b_catalog", id: data.id, name: data.name }, message: `Saved B2B catalog "${data.name}".`, data };
    },
  };

  const posOperationsSchema = z.object({
    action: z.enum(["list_sessions_and_devices", "open_shift", "close_shift", "cash_drawer_log"]),
    registerName: z.string().max(80).optional(),
    sessionId: z.string().uuid().optional(),
    cashAmount: z.number().min(0).optional(),
    reason: z.string().max(200).optional(),
  });
  const posOperations: AgentToolDefinition<typeof posOperationsSchema> = {
    name: "advanced.pos_operations",
    fnName: "advanced_pos_operations",
    namespace: "commerce.advanced",
    description: "Inspect POS devices and register sessions, open/close cash register shifts, or log cash drawer events.",
    inputSchema: posOperationsSchema,
    requiredPermissions: ["register.start_end_sessions"],
    riskLevel: "medium",
    requiresApproval: (args) => args.action === "close_shift" || args.action === "cash_drawer_log",
    idempotent: false,
    timeoutMs: 10000,
    auditPolicy: "always",
    keywords: ["pos", "register", "cash drawer", "shift", "retail", "z report"],
    handler: async (args, ctx) => {
      if (args.action === "list_sessions_and_devices") {
        const [devicesRes, sessionsRes] = await Promise.all([
          ctx.client.from("pos_devices").select("*").eq("store_id", ctx.actor.storeId),
          ctx.client
            .from("pos_register_sessions")
            .select("*")
            .eq("store_id", ctx.actor.storeId)
            .order("opened_at", { ascending: false })
            .limit(20),
        ]);
        return {
          success: true,
          message: `Found ${(devicesRes.data || []).length} POS devices and ${(sessionsRes.data || []).length} register sessions.`,
          data: { devices: devicesRes.data || [], sessions: sessionsRes.data || [] },
        };
      }

      if (args.action === "open_shift") {
        const { data, error } = await ctx.client
          .from("pos_register_sessions")
          .insert({
            store_id: ctx.actor.storeId,
            register_name: args.registerName || "Main Register",
            opened_by_user_id: ctx.actor.userId,
            opened_by_name: ctx.actor.userEmail,
            cash_at_open: args.cashAmount ?? 0,
            status: "open",
          })
          .select("*")
          .single();
        if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
        return { success: true, mutated: true, message: `Opened POS register shift "${data.register_name}" with float ${data.cash_at_open}.`, data };
      }

      if (!args.sessionId) return { success: false, errorCode: "VALIDATION_ERROR", message: "sessionId is required." };

      if (args.action === "close_shift") {
        const { data: session } = await ctx.client
          .from("pos_register_sessions")
          .select("*")
          .eq("id", args.sessionId)
          .eq("store_id", ctx.actor.storeId)
          .maybeSingle();
        if (!session) return { success: false, errorCode: "NOT_FOUND", message: "POS shift session not found." };

        const expected = Number(session.cash_at_open || 0) + Number(session.cash_activity || 0);
        const counted = args.cashAmount ?? expected;
        const discrepancy = Number((counted - expected).toFixed(2));

        const { data: closed, error } = await ctx.client
          .from("pos_register_sessions")
          .update({
            cash_at_close: counted,
            discrepancy,
            status: "closed",
            closed_at: new Date().toISOString(),
          })
          .eq("id", session.id)
          .select("*")
          .single();
        if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
        return { success: true, mutated: true, message: `Closed POS shift (counted=${counted}, discrepancy=${discrepancy}).`, data: closed };
      }

      const { data: log, error } = await ctx.client
        .from("pos_cash_logs")
        .insert({
          session_id: args.sessionId,
          amount: args.cashAmount ?? 0,
          reason: args.reason || "agent_cash_adjustment",
          staff_name: ctx.actor.userEmail,
        })
        .select("*")
        .single();
      if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
      return { success: true, mutated: true, message: `Recorded POS cash drawer log entry.`, data: log };
    },
  };

  const marketsManageSchema = z.object({
    action: z.enum(["list", "upsert"]),
    name: z.string().min(2).max(120).optional(),
    currency: z.string().min(3).max(6).optional(),
    countries: z.array(z.string().min(2).max(4)).optional(),
    priceAdjustmentType: z.enum(["percentage", "fixed"]).optional(),
    priceAdjustmentValue: z.number().optional(),
  });
  const marketsManage: AgentToolDefinition<typeof marketsManageSchema> = {
    name: "advanced.markets_multicurrency",
    fnName: "advanced_markets_multicurrency",
    namespace: "commerce.advanced",
    description: "List or configure international selling markets, target countries, localized currencies, and market price adjustments.",
    inputSchema: marketsManageSchema,
    requiredPermissions: ["settings.manage_other_payments"],
    riskLevel: "medium",
    idempotent: false,
    timeoutMs: 8000,
    auditPolicy: "mutations_only",
    keywords: ["markets", "international", "cross border", "multi currency", "countries"],
    handler: async (args, ctx) => {
      if (args.action === "list") {
        const { data, error } = await ctx.client.from("markets").select("*").eq("store_id", ctx.actor.storeId);
        if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
        return { success: true, message: `Loaded ${(data || []).length} international markets.`, data: { markets: data || [] } };
      }

      if (!args.name || !args.currency) {
        return { success: false, errorCode: "VALIDATION_ERROR", message: "name and currency are required." };
      }
      const { data, error } = await ctx.client
        .from("markets")
        .insert({
          store_id: ctx.actor.storeId,
          name: args.name,
          currency: args.currency.toUpperCase(),
          countries: (args.countries || ["US"]).map((c) => c.toUpperCase()),
          price_adjustment_type: args.priceAdjustmentType || "percentage",
          price_adjustment_value: args.priceAdjustmentValue ?? 0,
          is_active: true,
        })
        .select("*")
        .single();
      if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
      return { success: true, mutated: true, affectedEntity: { type: "market", id: data.id, name: data.name }, message: `Created international market "${data.name}" (${data.currency}).`, data };
    },
  };

  const metaobjectsAdvancedSchema = z.object({
    domainType: z.enum(["subscription_plan", "booking_service", "vendor_profile", "dropship_supplier"]),
    action: z.enum(["list", "upsert"]),
    handle: z.string().min(2).max(80).optional(),
    fields: z.record(z.string(), z.unknown()).optional(),
  });
  const metaobjectsAdvanced: AgentToolDefinition<typeof metaobjectsAdvancedSchema> = {
    name: "advanced.commerce_models_metaobjects",
    fnName: "advanced_commerce_models_metaobjects",
    namespace: "commerce.advanced",
    description:
      "Manage structured metaobject records for bookings, vendor profiles, dropship suppliers, or subscription plan definitions. Explicitly flags when automated recurring billing requires an active payment gateway webhook.",
    inputSchema: metaobjectsAdvancedSchema,
    requiredPermissions: ["checkout.custom_sales"],
    riskLevel: "medium",
    idempotent: true,
    timeoutMs: 10000,
    auditPolicy: "mutations_only",
    keywords: ["subscriptions", "booking", "appointments", "vendor", "marketplace", "dropshipping", "metaobjects"],
    handler: async (args, ctx) => {
      const defType = `axes_${args.domainType}`;

      if (args.domainType === "subscription_plan" && args.action === "upsert") {
        // Verify whether an online card gateway is actually active before promising automated billing
        const { data: gateways } = await ctx.client
          .from("store_payment_gateways")
          .select("id, provider, is_enabled")
          .eq("store_id", ctx.actor.storeId)
          .eq("is_enabled", true);
        if (!gateways || gateways.length === 0) {
          return {
            success: false,
            errorCode: "FEATURE_UNSUPPORTED",
            message:
              "Cannot activate automated recurring billing: store has zero enabled online payment gateways (Stripe/PayFast/PayPal). Enable a recurring-capable payment gateway first.",
          };
        }
      }

      if (args.action === "list") {
        const { data, error } = await ctx.client
          .from("metaobject_entries")
          .select("*")
          .eq("store_id", ctx.actor.storeId)
          .eq("definition_type", defType)
          .limit(50);
        if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
        return {
          success: true,
          message: `Loaded ${(data || []).length} ${args.domainType} records.`,
          data: { entries: data || [] },
        };
      }

      const handle = slugifyValue(args.handle || `${args.domainType}-${Date.now()}`);
      const { data, error } = await ctx.client
        .from("metaobject_entries")
        .upsert(
          {
            store_id: ctx.actor.storeId,
            definition_type: defType,
            handle,
            fields: args.fields || {},
            updated_at: new Date().toISOString(),
          },
          { onConflict: "store_id,definition_type,handle" }
        )
        .select("*")
        .single();

      if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
      return {
        success: true,
        mutated: true,
        affectedEntity: { type: defType, id: data.id, name: handle },
        message: `Saved ${args.domainType} record "${handle}".`,
        data,
      };
    },
  };

  return [b2bWholesale, posOperations, marketsManage, metaobjectsAdvanced];
}
