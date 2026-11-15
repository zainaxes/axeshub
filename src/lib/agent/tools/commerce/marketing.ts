import { z } from "zod";
import { formatRecordsForModel } from "./helpers";
import type { AgentToolDefinition } from "../../types";

export function createMarketingTools(): AgentToolDefinition<any>[] {
  const manageDiscountsSchema = z.object({
    action: z.enum(["list", "create", "toggle"]),
    discountId: z.string().uuid().optional(),
    title: z.string().min(2).max(120).optional(),
    code: z.string().min(2).max(40).optional(),
    discountType: z
      .enum(["amount_off_product", "buy_x_get_y", "amount_off_order", "free_shipping"])
      .optional(),
    valueType: z.enum(["percentage", "fixed_amount", "free"]).optional(),
    value: z.number().min(0).optional(),
    method: z.enum(["code", "automatic"]).optional(),
    minimumAmount: z.number().min(0).optional(),
    usageLimitTotal: z.number().int().min(1).optional(),
    buyXGetYConfig: z
      .object({
        buyQuantity: z.number().int().min(1),
        getQuantity: z.number().int().min(1),
        getDiscountPct: z.number().min(0).max(100),
      })
      .optional(),
    isActive: z.boolean().optional(),
  });
  const manageDiscounts: AgentToolDefinition<typeof manageDiscountsSchema> = {
    name: "marketing.discounts_manage",
    fnName: "marketing_discounts_manage",
    namespace: "commerce.marketing",
    description: "List, create, or activate/deactivate discount codes, automatic order promotions, free shipping, or BOGO (Buy X Get Y) offers.",
    inputSchema: manageDiscountsSchema,
    requiredPermissions: ["discounts.custom"],
    riskLevel: "medium",
    idempotent: false,
    timeoutMs: 10000,
    auditPolicy: "mutations_only",
    keywords: ["discount", "coupon", "promo", "bogo", "free shipping", "promotion"],
    handler: async (args, ctx) => {
      if (args.action === "list") {
        const { data, error } = await ctx.client
          .from("discounts")
          .select("*")
          .eq("store_id", ctx.actor.storeId)
          .order("created_at", { ascending: false })
          .limit(40);
        if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
        return { success: true, message: `Loaded ${(data || []).length} discounts/promotions.`, data: formatRecordsForModel(data || [], "discounts") };
      }

      if (args.action === "toggle") {
        if (!args.discountId) return { success: false, errorCode: "VALIDATION_ERROR", message: "discountId is required." };
        const { data, error } = await ctx.client
          .from("discounts")
          .update({ is_active: args.isActive ?? false })
          .eq("id", args.discountId)
          .eq("store_id", ctx.actor.storeId)
          .select("*")
          .maybeSingle();
        if (error || !data) return { success: false, errorCode: "NOT_FOUND", message: error?.message || "Discount not found." };
        return { success: true, mutated: true, message: `${data.is_active ? "Activated" : "Paused"} discount "${data.title}".`, data };
      }

      if (!args.title) return { success: false, errorCode: "VALIDATION_ERROR", message: "title is required to create a promotion." };
      const { data, error } = await ctx.client
        .from("discounts")
        .insert({
          store_id: ctx.actor.storeId,
          title: args.title,
          code: args.method === "automatic" ? null : (args.code || args.title.replace(/\s+/g, "").slice(0, 12)).toUpperCase(),
          discount_type: args.discountType || "amount_off_order",
          method: args.method || "code",
          value_type: args.discountType === "free_shipping" ? "free" : args.valueType || "percentage",
          value: args.discountType === "free_shipping" ? 0 : args.value ?? 10,
          minimum_requirement_type: args.minimumAmount ? "min_amount" : "none",
          minimum_requirement_value: args.minimumAmount ?? 0,
          usage_limit_total: args.usageLimitTotal ?? null,
          buy_x_get_y_config: args.buyXGetYConfig || {},
          is_active: true,
        })
        .select("*")
        .single();

      if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
      return {
        success: true,
        mutated: true,
        affectedEntity: { type: "discount", id: data.id, name: data.title },
        message: `Created ${data.discount_type} promotion "${data.title}"${data.code ? ` (code: ${data.code})` : ""}.`,
        data,
      };
    },
  };

  const seoAuditUpdateSchema = z.object({
    action: z.enum(["audit_catalog", "update_product_seo"]),
    productId: z.string().uuid().optional(),
    metaTitle: z.string().max(160).optional(),
    metaDescription: z.string().max(320).optional(),
    description: z.string().max(10000).optional(),
  });
  const seoAuditUpdate: AgentToolDefinition<typeof seoAuditUpdateSchema> = {
    name: "marketing.seo_manage",
    fnName: "marketing_seo_manage",
    namespace: "commerce.marketing",
    description: "Audit catalog SEO metadata completeness or update a product's meta_title, meta_description, and product copy.",
    inputSchema: seoAuditUpdateSchema,
    requiredPermissions: ["checkout.custom_sales"],
    riskLevel: "medium",
    idempotent: true,
    timeoutMs: 10000,
    auditPolicy: "mutations_only",
    keywords: ["seo", "meta title", "meta description", "audit", "copywriting"],
    handler: async (args, ctx) => {
      if (args.action === "audit_catalog") {
        const { data, error } = await ctx.client
          .from("products")
          .select("id, name, slug, description, meta_title, meta_description")
          .eq("store_id", ctx.actor.storeId)
          .eq("is_published", true)
          .limit(100);
        if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };

        const issues = (data || [])
          .filter((p: any) => !p.meta_title || !p.meta_description || (p.description || "").length < 60)
          .map((p: any) => ({
            id: p.id,
            name: p.name,
            missingMetaTitle: !p.meta_title,
            missingMetaDescription: !p.meta_description,
            thinDescription: (p.description || "").length < 60,
          }));

        return {
          success: true,
          message: `SEO audit checked ${(data || []).length} published products; ${issues.length} have missing metadata or thin descriptions.`,
          data: { checkedCount: (data || []).length, issueCount: issues.length, issues: issues.slice(0, 25) },
        };
      }

      if (!args.productId) return { success: false, errorCode: "VALIDATION_ERROR", message: "productId is required." };
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (args.metaTitle !== undefined) patch.meta_title = args.metaTitle;
      if (args.metaDescription !== undefined) patch.meta_description = args.metaDescription;
      if (args.description !== undefined) patch.description = args.description;

      const { data, error } = await ctx.client
        .from("products")
        .update(patch)
        .eq("id", args.productId)
        .eq("store_id", ctx.actor.storeId)
        .select("id, name, meta_title, meta_description")
        .maybeSingle();
      if (error || !data) return { success: false, errorCode: "NOT_FOUND", message: error?.message || "Product not found." };
      return { success: true, mutated: true, affectedEntity: { type: "product", id: data.id, name: data.name }, message: `Updated SEO fields for "${data.name}".`, data };
    },
  };

  const segmentsAnalysisSchema = z.object({
    lookbackDays: z.number().int().min(7).max(365).optional(),
  });
  const segmentsAnalysis: AgentToolDefinition<typeof segmentsAnalysisSchema> = {
    name: "marketing.segments_analyze",
    fnName: "marketing_segments_analyze",
    namespace: "commerce.marketing",
    description: "Analyze customer segments (VIP repeat buyers, one-time buyers, abandoned checkouts) and discount redemption performance.",
    inputSchema: segmentsAnalysisSchema,
    requiredPermissions: ["analytics.view_device_location"],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 10000,
    auditPolicy: "none",
    keywords: ["segments", "abandoned cart", "vip customers", "campaign performance"],
    handler: async (args, ctx) => {
      const sinceIso = new Date(Date.now() - (args.lookbackDays ?? 60) * 86400_000).toISOString();
      const [ordersRes, abandonedRes, discountsRes] = await Promise.all([
        ctx.client
          .from("orders")
          .select("customer_email, customer_phone, total_price, status")
          .eq("store_id", ctx.actor.storeId)
          .gte("created_at", sinceIso),
        ctx.client
          .from("abandoned_checkouts")
          .select("id, customer_email, total_price, created_at")
          .eq("store_id", ctx.actor.storeId)
          .gte("created_at", sinceIso),
        ctx.client
          .from("discounts")
          .select("id, title, code, total_usage_count, is_active")
          .eq("store_id", ctx.actor.storeId),
      ]);

      const spendByCustomer = new Map<string, { orders: number; spend: number }>();
      for (const o of ordersRes.data || []) {
        if (o.status === "cancelled") continue;
        const key = String(o.customer_email || o.customer_phone || "guest");
        const entry = spendByCustomer.get(key) || { orders: 0, spend: 0 };
        entry.orders += 1;
        entry.spend += Number(o.total_price || 0);
        spendByCustomer.set(key, entry);
      }

      const cohorts = Array.from(spendByCustomer.values());
      const repeatBuyers = cohorts.filter((c) => c.orders >= 2).length;
      const singleBuyers = cohorts.filter((c) => c.orders === 1).length;

      return {
        success: true,
        message: `Analyzed ${cohorts.length} buyers (${repeatBuyers} repeat, ${singleBuyers} one-time) and ${(abandonedRes.data || []).length} abandoned checkouts.`,
        data: {
          repeatBuyers,
          singleBuyers,
          abandonedCheckoutsCount: (abandonedRes.data || []).length,
          activeDiscounts: (discountsRes.data || []).filter((d: any) => d.is_active),
        },
      };
    },
  };

  return [manageDiscounts, seoAuditUpdate, segmentsAnalysis];
}
