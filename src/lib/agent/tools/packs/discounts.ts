import { z } from "zod";
import { defineAgentTool } from "@/lib/agent/tools/registry";
import type { AgentToolDefinition } from "@/lib/agent/types";

export function buildDiscountsTools(): AgentToolDefinition[] {
  const listDiscounts = defineAgentTool({
    name: "discounts_list",
    pack: "discounts",
    description: "List active and paused coupons and discount campaigns for the store.",
    inputSchema: z.object({
      limit: z.number().int().min(1).max(20).default(15),
    }),
    riskTier: 0,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    idempotent: true,
    uiComponentType: "data_card",
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      const [{ data: coupons }, { data: discounts }] = await Promise.all([
        ctx.supabase
          .from("coupons")
          .select("id, code, discount_type, discount_value, min_order_amount, times_used, is_active")
          .eq("store_id", ctx.storeId)
          .order("created_at", { ascending: false })
          .limit(args.limit),
        ctx.supabase
          .from("discounts")
          .select("id, title, code, value_type, value, is_active, used_count")
          .eq("store_id", ctx.storeId)
          .order("created_at", { ascending: false })
          .limit(args.limit),
      ]);

      return {
        success: true,
        summary: `Loaded ${(coupons || []).length} coupon(s) and ${(discounts || []).length} discount campaign(s).`,
        data: { coupons: coupons || [], discounts: discounts || [] },
        uiComponentType: "data_card",
        uiPayload: {
          title: "Store Coupons",
          columns: [
            { key: "code", label: "Code" },
            { key: "discount_type", label: "Type" },
            { key: "discount_value", label: "Value" },
            { key: "is_active", label: "Active" },
          ],
          rows: (coupons || []).map((c: Record<string, unknown>) => ({
            id: c.id,
            code: String(c.code || ""),
            discount_type: String(c.discount_type || ""),
            discount_value: Number(c.discount_value || 0),
            is_active: c.is_active ? "Active" : "Paused",
          })),
        },
      };
    },
  });

  const createCouponTool = defineAgentTool({
    name: "discounts_create_coupon",
    pack: "discounts",
    description: "Create a new promotional coupon code.",
    inputSchema: z.object({
      code: z.string().min(2).max(40),
      discountType: z.enum(["percentage", "fixed", "free_shipping"]).default("percentage"),
      discountValue: z.number().min(0),
      minOrderAmount: z.number().min(0).default(0),
      usageLimit: z.number().int().positive().nullable().optional(),
    }),
    riskTier: 1,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    requiredPermissions: ["discounts.codes"],
    idempotent: false,
    uiComponentType: "action_result",
    captureBeforeSnapshot: async () => ({
      entityType: "coupons_create",
      entityIds: [],
      records: [],
      capturedAt: new Date().toISOString(),
    }),
    applyRollback: async (ctx, _snap, args, afterSnapshot) => {
      const id =
        typeof afterSnapshot?.createdCouponId === "string"
          ? afterSnapshot.createdCouponId
          : typeof args.createdCouponId === "string"
          ? args.createdCouponId
          : "";
      if (!id || !ctx.storeId) return { success: false, summary: "Missing coupon ID.", error: "Missing id" };
      await ctx.supabase.from("coupons").delete().eq("id", id).eq("store_id", ctx.storeId);
      return { success: true, summary: "Removed newly created coupon." };
    },
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      const code = args.code.trim().toUpperCase();
      const { data, error } = await ctx.supabase
        .from("coupons")
        .insert({
          store_id: ctx.storeId,
          code,
          discount_type: args.discountType,
          discount_value: args.discountValue,
          min_order_amount: args.minOrderAmount,
          usage_limit: args.usageLimit ?? null,
          is_active: true,
        })
        .select("id, code, discount_type, discount_value, is_active")
        .single();

      if (error || !data) return { success: false, summary: error?.message || "Coupon failed.", error: error?.message };
      return {
        success: true,
        summary: `Created coupon ${data.code}.`,
        data: { coupon: data, createdCouponId: data.id },
        deepLink: "/dashboard/coupons",
        uiComponentType: "action_result",
        uiPayload: {
          title: `Coupon created: ${data.code}`,
          detail: `${data.discount_value} (${data.discount_type})`,
          deepLink: "/dashboard/coupons",
          status: "success",
        },
      };
    },
  });

  const toggleCouponTool = defineAgentTool({
    name: "discounts_toggle_coupon",
    pack: "discounts",
    description: "Enable or disable a store coupon by UUID.",
    inputSchema: z.object({
      couponId: z.string().uuid(),
      isActive: z.boolean(),
    }),
    riskTier: 1,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    requiredPermissions: ["discounts.codes"],
    idempotent: true,
    captureBeforeSnapshot: async (ctx, args) => {
      if (!ctx.storeId) return null;
      const { data } = await ctx.supabase
        .from("coupons")
        .select("id, code, is_active")
        .eq("id", args.couponId)
        .eq("store_id", ctx.storeId)
        .maybeSingle();
      if (!data) return null;
      return {
        entityType: "coupons",
        entityIds: [args.couponId],
        records: [data as Record<string, unknown>],
        capturedAt: new Date().toISOString(),
      };
    },
    applyRollback: async (ctx, snapshot) => {
      if (!ctx.storeId || snapshot.records.length === 0) return { success: false, summary: "Missing snapshot.", error: "No snapshot" };
      const prev = snapshot.records[0];
      await ctx.supabase
        .from("coupons")
        .update({ is_active: prev.is_active })
        .eq("id", prev.id)
        .eq("store_id", ctx.storeId);
      return { success: true, summary: `Restored coupon ${String(prev.code)} active=${String(prev.is_active)}.` };
    },
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      const { data, error } = await ctx.supabase
        .from("coupons")
        .update({ is_active: args.isActive })
        .eq("id", args.couponId)
        .eq("store_id", ctx.storeId)
        .select("id, code, is_active")
        .single();
      if (error || !data) return { success: false, summary: error?.message || "Toggle failed.", error: error?.message };
      return {
        success: true,
        summary: `Coupon ${data.code} is now ${data.is_active ? "active" : "paused"}.`,
        data: { coupon: data },
        deepLink: "/dashboard/coupons",
        uiComponentType: "action_result",
        uiPayload: {
          title: `Coupon ${data.code} ${data.is_active ? "enabled" : "paused"}`,
          detail: "Status updated",
          deepLink: "/dashboard/coupons",
          status: "success",
        },
      };
    },
  });

  const deleteCouponTool = defineAgentTool({
    name: "discounts_delete_coupon",
    pack: "discounts",
    description: "Delete a coupon permanently. Tier 2 approval required.",
    inputSchema: z.object({
      couponId: z.string().uuid(),
    }),
    riskTier: 2,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    requiredPermissions: ["discounts.custom"],
    idempotent: false,
    buildDryRunDiff: async (ctx, args) => {
      const { data } = await ctx.supabase
        .from("coupons")
        .select("id, code, discount_value")
        .eq("id", args.couponId)
        .eq("store_id", ctx.storeId!)
        .maybeSingle();
      return {
        title: `Delete Coupon ${String(data?.code || args.couponId)}`,
        description: "Removes coupon from active checkout validation.",
        affectedCount: 1,
        items: [
          {
            targetId: args.couponId,
            label: String(data?.code || args.couponId),
            before: (data as Record<string, unknown>) || { id: args.couponId },
            after: { deleted: true },
          },
        ],
      };
    },
    captureBeforeSnapshot: async (ctx, args) => {
      if (!ctx.storeId) return null;
      const { data } = await ctx.supabase
        .from("coupons")
        .select("*")
        .eq("id", args.couponId)
        .eq("store_id", ctx.storeId)
        .maybeSingle();
      if (!data) return null;
      return {
        entityType: "coupons",
        entityIds: [args.couponId],
        records: [data as Record<string, unknown>],
        capturedAt: new Date().toISOString(),
      };
    },
    applyRollback: async (ctx, snapshot) => {
      if (!snapshot.records.length) return { success: false, summary: "Missing snapshot.", error: "No snapshot" };
      await ctx.supabase.from("coupons").upsert(snapshot.records[0]);
      return { success: true, summary: `Restored coupon ${String(snapshot.records[0].code)}.` };
    },
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      const { error } = await ctx.supabase
        .from("coupons")
        .delete()
        .eq("id", args.couponId)
        .eq("store_id", ctx.storeId);
      if (error) return { success: false, summary: error.message, error: error.message };
      return {
        success: true,
        summary: `Deleted coupon ${args.couponId}.`,
        data: { deletedCouponId: args.couponId },
      };
    },
  });

  return [listDiscounts, createCouponTool, toggleCouponTool, deleteCouponTool];
}
