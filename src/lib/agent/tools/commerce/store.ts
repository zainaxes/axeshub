import { z } from "zod";
import { dispatchDomainEvent } from "@/lib/events/domain-events";
import type { AgentToolDefinition } from "../../types";

export function createStoreManagementTools(): AgentToolDefinition<any>[] {
  const readSettingsSchema = z.object({});
  const readSettings: AgentToolDefinition<typeof readSettingsSchema> = {
    name: "store.settings_read",
    fnName: "store_settings_read",
    namespace: "commerce.store",
    description:
      "Read store configuration: name, slug, currency, shipping fee, tax rate, enabled payment gateways, languages, and active policies.",
    inputSchema: readSettingsSchema,
    requiredPermissions: ["analytics.view_device_location"],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 8000,
    auditPolicy: "none",
    keywords: ["store", "settings", "currency", "shipping", "tax", "languages", "policies"],
    handler: async (_args, ctx) => {
      const [storeRes, gatewaysRes, policiesRes, checkoutRes, marketsRes] = await Promise.all([
        ctx.client
          .from("stores")
          .select("id, name, slug, currency, flat_shipping_fee, free_shipping_threshold, tax_rate, whatsapp_number, instagram_url, contact_number, theme_config")
          .eq("id", ctx.actor.storeId)
          .single(),
        ctx.client
          .from("store_payment_gateways")
          .select("id, provider, is_enabled")
          .eq("store_id", ctx.actor.storeId),
        ctx.client
          .from("store_policies")
          .select("policy_type, title, status, updated_at")
          .eq("store_id", ctx.actor.storeId),
        ctx.client
          .from("checkout_configurations")
          .select("id, name, contact_method, require_signin, email_marketing_enabled, sms_marketing_enabled")
          .eq("store_id", ctx.actor.storeId)
          .eq("is_active", true)
          .maybeSingle(),
        ctx.client
          .from("markets")
          .select("id, name, currency, countries, is_primary, is_active")
          .eq("store_id", ctx.actor.storeId),
      ]);

      if (storeRes.error || !storeRes.data) {
        return {
          success: false,
          errorCode: "NOT_FOUND",
          message: storeRes.error?.message || "Store settings not found.",
        };
      }

      const tc = (storeRes.data.theme_config || {}) as Record<string, unknown>;
      return {
        success: true,
        message: `Loaded settings for "${storeRes.data.name}" (${storeRes.data.currency || "PKR"}).`,
        data: {
          id: storeRes.data.id,
          name: storeRes.data.name,
          slug: storeRes.data.slug,
          currency: storeRes.data.currency || "PKR",
          flatShippingFee: Number(storeRes.data.flat_shipping_fee ?? 0),
          freeShippingThreshold: storeRes.data.free_shipping_threshold ?? null,
          taxRate: Number(storeRes.data.tax_rate ?? 0),
          whatsappNumber: storeRes.data.whatsapp_number,
          instagramUrl: storeRes.data.instagram_url,
          contactNumber: storeRes.data.contact_number,
          languages: Array.isArray(tc.languages) ? tc.languages : ["en"],
          shippingZones: Array.isArray(tc.shipping_zones) ? tc.shipping_zones : [],
          paymentGateways: gatewaysRes.data || [],
          policies: policiesRes.data || [],
          checkoutConfig: checkoutRes.data || null,
          markets: marketsRes.data || [],
        },
      };
    },
  };

  const updateSettingsSchema = z.object({
    name: z.string().min(2).max(120).optional(),
    currency: z.string().min(3).max(6).optional(),
    flatShippingFee: z.number().min(0).optional(),
    freeShippingThreshold: z.number().min(0).nullable().optional(),
    taxRate: z.number().min(0).max(100).optional(),
    whatsappNumber: z.string().max(40).optional(),
    contactNumber: z.string().max(40).optional(),
    instagramUrl: z.string().max(255).optional(),
    languages: z.array(z.string().min(2).max(12)).max(15).optional(),
    shippingZones: z
      .array(
        z.object({
          name: z.string().min(1),
          countries: z.array(z.string().min(2)),
          rate: z.number().min(0),
          freeOver: z.number().min(0).optional(),
        })
      )
      .optional(),
  });
  const updateSettings: AgentToolDefinition<typeof updateSettingsSchema> = {
    name: "store.settings_update",
    fnName: "store_settings_update",
    namespace: "commerce.store",
    description:
      "Update store settings including name, base currency, shipping fee/zones, tax rate, contact handles, and storefront languages.",
    inputSchema: updateSettingsSchema,
    requiredPermissions: ["settings.manage_other_payments"],
    riskLevel: "medium",
    idempotent: true,
    timeoutMs: 10000,
    auditPolicy: "mutations_only",
    keywords: ["store", "update", "shipping", "tax", "currency", "languages", "zones"],
    handler: async (args, ctx) => {
      const updatePayload: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (args.name !== undefined) updatePayload.name = args.name;
      if (args.currency !== undefined) updatePayload.currency = args.currency.toUpperCase();
      if (args.flatShippingFee !== undefined) updatePayload.flat_shipping_fee = args.flatShippingFee;
      if (args.freeShippingThreshold !== undefined) updatePayload.free_shipping_threshold = args.freeShippingThreshold;
      if (args.taxRate !== undefined) updatePayload.tax_rate = args.taxRate;
      if (args.whatsappNumber !== undefined) updatePayload.whatsapp_number = args.whatsappNumber;
      if (args.contactNumber !== undefined) updatePayload.contact_number = args.contactNumber;
      if (args.instagramUrl !== undefined) updatePayload.instagram_url = args.instagramUrl;

      if (args.languages || args.shippingZones) {
        const { data: existing } = await ctx.client
          .from("stores")
          .select("theme_config")
          .eq("id", ctx.actor.storeId)
          .single();
        const tc = { ...((existing?.theme_config || {}) as Record<string, unknown>) };
        if (args.languages) tc.languages = args.languages;
        if (args.shippingZones) tc.shipping_zones = args.shippingZones;
        updatePayload.theme_config = tc;
      }

      const { data, error } = await ctx.client
        .from("stores")
        .update(updatePayload)
        .eq("id", ctx.actor.storeId)
        .select("id, name, currency, flat_shipping_fee, tax_rate")
        .single();

      if (error) {
        return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
      }

      return {
        success: true,
        mutated: true,
        affectedEntity: { type: "store", id: ctx.actor.storeId, name: data?.name },
        message: `Updated store settings for "${data?.name || ctx.actor.storeName}".`,
        data,
      };
    },
  };

  const managePoliciesSchema = z.object({
    action: z.enum(["list", "upsert", "publish"]),
    policyType: z
      .enum([
        "return_refund",
        "privacy",
        "terms_of_service",
        "shipping",
        "contact_information",
        "legal_notice",
      ])
      .optional(),
    title: z.string().min(2).max(160).optional(),
    content: z.string().max(40000).optional(),
    showInFooter: z.boolean().optional(),
    showAtCheckout: z.boolean().optional(),
  });
  const managePolicies: AgentToolDefinition<typeof managePoliciesSchema> = {
    name: "store.policies_manage",
    fnName: "store_policies_manage",
    namespace: "commerce.store",
    description: "List, draft, or publish official store policies (return/refund, privacy, terms, shipping, legal notice).",
    inputSchema: managePoliciesSchema,
    requiredPermissions: ["settings.manage_receipt_settings"],
    riskLevel: "medium",
    idempotent: true,
    timeoutMs: 10000,
    auditPolicy: "mutations_only",
    keywords: ["policy", "policies", "refund policy", "privacy", "terms", "shipping policy"],
    handler: async (args, ctx) => {
      if (args.action === "list") {
        const { data, error } = await ctx.client
          .from("store_policies")
          .select("id, policy_type, title, status, show_in_footer, show_at_checkout, updated_at")
          .eq("store_id", ctx.actor.storeId);
        if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
        return {
          success: true,
          message: `Found ${(data || []).length} store policies.`,
          data: { policies: data || [] },
        };
      }

      if (!args.policyType) {
        return { success: false, errorCode: "VALIDATION_ERROR", message: "policyType is required to upsert or publish a policy." };
      }

      const status = args.action === "publish" ? "published" : "automated";
      const defaultTitles: Record<string, string> = {
        return_refund: "Refund & Return Policy",
        privacy: "Privacy Policy",
        terms_of_service: "Terms of Service",
        shipping: "Shipping Policy",
        contact_information: "Contact Information",
        legal_notice: "Legal Notice",
      };

      const payload: Record<string, unknown> = {
        store_id: ctx.actor.storeId,
        policy_type: args.policyType,
        title: args.title || defaultTitles[args.policyType],
        status,
        updated_at: new Date().toISOString(),
      };
      if (args.content !== undefined) payload.content = args.content;
      if (args.showInFooter !== undefined) payload.show_in_footer = args.showInFooter;
      if (args.showAtCheckout !== undefined) payload.show_at_checkout = args.showAtCheckout;

      const { data, error } = await ctx.client
        .from("store_policies")
        .upsert(payload, { onConflict: "store_id,policy_type" })
        .select("*")
        .single();

      if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };

      if (status === "published") {
        await dispatchDomainEvent({
          storeId: ctx.actor.storeId,
          storeName: ctx.actor.storeName,
          topic: "policies.published",
          metadata: { policyType: args.policyType },
        }).catch(() => {});
      }

      return {
        success: true,
        mutated: true,
        affectedEntity: { type: "store_policy", id: data.id, name: data.title },
        message: `${status === "published" ? "Published" : "Saved"} ${data.title}.`,
        data,
      };
    },
  };

  const checkoutConfigSchema = z.object({
    action: z.enum(["read", "update"]),
    contactMethod: z.enum(["phone_or_email", "email_only"]).optional(),
    requireSignin: z.boolean().optional(),
    nameRequirement: z.enum(["first_and_last_name", "only_last_name"]).optional(),
    companyNameBehavior: z.enum(["dont_include", "optional", "required"]).optional(),
    shippingPhoneBehavior: z.enum(["dont_include", "optional", "required"]).optional(),
    emailMarketingEnabled: z.boolean().optional(),
    smsMarketingEnabled: z.boolean().optional(),
  });
  const checkoutConfig: AgentToolDefinition<typeof checkoutConfigSchema> = {
    name: "store.checkout_config",
    fnName: "store_checkout_config",
    namespace: "commerce.store",
    description: "Inspect or update storefront checkout configuration (contact method, sign-in requirement, required fields, marketing opt-ins).",
    inputSchema: checkoutConfigSchema,
    requiredPermissions: ["settings.manage_required_checkout_info"],
    riskLevel: "medium",
    idempotent: true,
    timeoutMs: 8000,
    auditPolicy: "mutations_only",
    keywords: ["checkout", "config", "guest checkout", "phone", "email", "marketing opt-in"],
    handler: async (args, ctx) => {
      const { data: existing } = await ctx.client
        .from("checkout_configurations")
        .select("*")
        .eq("store_id", ctx.actor.storeId)
        .eq("is_active", true)
        .maybeSingle();

      if (args.action === "read") {
        return {
          success: true,
          message: existing ? "Loaded active checkout configuration." : "Store uses default checkout configuration.",
          data: existing || { store_id: ctx.actor.storeId, contact_method: "phone_or_email", require_signin: false },
        };
      }

      const patch: Record<string, unknown> = {
        store_id: ctx.actor.storeId,
        is_active: true,
      };
      if (args.contactMethod) patch.contact_method = args.contactMethod;
      if (args.requireSignin !== undefined) patch.require_signin = args.requireSignin;
      if (args.nameRequirement) patch.name_requirement = args.nameRequirement;
      if (args.companyNameBehavior) patch.company_name_behavior = args.companyNameBehavior;
      if (args.shippingPhoneBehavior) patch.shipping_phone_behavior = args.shippingPhoneBehavior;
      if (args.emailMarketingEnabled !== undefined) patch.email_marketing_enabled = args.emailMarketingEnabled;
      if (args.smsMarketingEnabled !== undefined) patch.sms_marketing_enabled = args.smsMarketingEnabled;

      const query = existing
        ? ctx.client.from("checkout_configurations").update(patch).eq("id", existing.id).eq("store_id", ctx.actor.storeId)
        : ctx.client.from("checkout_configurations").insert({ name: "Default Checkout", ...patch });

      const { data, error } = await query.select("*").single();
      if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };

      return {
        success: true,
        mutated: true,
        affectedEntity: { type: "checkout_configuration", id: data.id, name: data.name },
        message: "Updated active checkout configuration.",
        data,
      };
    },
  };

  return [readSettings, updateSettings, managePolicies, checkoutConfig];
}
