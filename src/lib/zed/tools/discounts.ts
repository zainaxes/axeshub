import type { ZedCommand } from "../types";
import { ZedEntityResolver } from "../entity-resolver";
import { createDiscount, toggleDiscountActive } from "@/app/dashboard/discounts/actions";
import { revalidatePath } from "next/cache";

export const discountSearchCommand: ZedCommand = {
  id: "discounts.search",
  name: "Search Discounts",
  description: "View active and scheduled discount codes and automatic promotions.",
  category: "discounts",
  aliases: ["show discounts", "list discounts", "get discounts", "view discounts", "coupons"],
  requiredPermissions: ["discounts.codes"],
  parameters: [
    {
      name: "query",
      type: "string",
      description: "Discount code or title",
      required: false,
    },
    {
      name: "activeOnly",
      type: "boolean",
      description: "Only show active discounts",
      required: false,
      defaultValue: false,
    },
  ],
  riskLevel: "low",
  handler: async (ctx, params) => {
    let query = ctx.client
      .from("discounts")
      .select("id, title, code, discount_type, value_type, value, is_active, total_usage_count, starts_at, ends_at")
      .eq("store_id", ctx.storeId)
      .order("created_at", { ascending: false });

    if (params.query) {
      query = query.or(`title.ilike.%${params.query}%,code.ilike.%${params.query}%`);
    }

    if (params.activeOnly) {
      query = query.eq("is_active", true);
    }

    let discountsList: any[] = [];
    const { data: discounts, error } = await query.limit(10);

    if (!error && discounts && discounts.length > 0) {
      discountsList = discounts;
    } else {
      // Fallback to coupons table if discounts migration is pending
      let couponQuery = ctx.client
        .from("coupons")
        .select("id, code, discount_type, discount_value, is_active, times_used, created_at, expires_at")
        .eq("store_id", ctx.storeId)
        .order("created_at", { ascending: false });

      if (params.query) {
        couponQuery = couponQuery.ilike("code", `%${params.query}%`);
      }
      if (params.activeOnly) {
        couponQuery = couponQuery.eq("is_active", true);
      }

      const { data: coupons } = await couponQuery.limit(10);
      if (coupons && coupons.length > 0) {
        discountsList = coupons.map((c) => ({
          id: c.id,
          title: c.code,
          code: c.code,
          discount_type: "amount_off_order",
          value_type: c.discount_type === "percentage" ? "percentage" : "fixed_amount",
          value: Number(c.discount_value) || 0,
          is_active: c.is_active,
          total_usage_count: Number(c.times_used) || 0,
          starts_at: c.created_at,
          ends_at: c.expires_at || null,
        }));
      }
    }

    if (!discountsList || discountsList.length === 0) {
      return {
        success: true,
        data: [],
        message: params.query
          ? `No discounts found matching "${params.query}".`
          : "No discounts currently found in your store.",
      };
    }

    const lines = discountsList.map((d) => {
      const codeBadge = d.code ? `Code: \`${d.code}\`` : "Automatic";
      const val = d.value_type === "percentage" ? `${d.value}%` : `Rs. ${Number(d.value).toLocaleString()}`;
      const statusBadge = d.is_active ? "● Active" : "○ Inactive";
      return `• **${d.title}** (${codeBadge}) — ${val} off | ${statusBadge} | ${d.total_usage_count} uses`;
    });

    return {
      success: true,
      data: discountsList,
      message: `Found ${discountsList.length} discount${discountsList.length > 1 ? "s" : ""}:\n${lines.join("\n")}`,
    };
  },
};

export const discountCreateCommand: ZedCommand = {
  id: "discounts.create",
  name: "Create Discount Code",
  description: "Create a promotional discount code with custom percentage or fixed amount.",
  category: "discounts",
  aliases: [
    "create discount",
    "add discount",
    "new discount",
    "make discount",
    "create coupon",
  ],
  requiredPermissions: ["discounts.custom"],
  parameters: [
    {
      name: "code",
      type: "string",
      description: "Promo code uppercase string (e.g. SAVE20, EIDSALE)",
      required: true,
    },
    {
      name: "value",
      type: "number",
      description: "Discount value (e.g. 20 for 20% or 500 for Rs. 500)",
      required: true,
    },
    {
      name: "valueType",
      type: "enum",
      description: "percentage or fixed_amount",
      required: false,
      enumValues: ["percentage", "fixed_amount"],
      defaultValue: "percentage",
    },
    {
      name: "title",
      type: "string",
      description: "Descriptive promotion title",
      required: false,
    },
    {
      name: "minAmount",
      type: "number",
      description: "Minimum order spend required (in PKR)",
      required: false,
      defaultValue: 0,
    },
  ],
  riskLevel: "medium",
  requiresConfirmation: false,
  handler: async (ctx, params) => {
    const code = params.code.trim().toUpperCase();
    const value = Number(params.value);
    const valueType = params.valueType || "percentage";
    const title = params.title?.trim() || `${code} (${valueType === "percentage" ? `${value}% off` : `Rs. ${value} off`})`;

    const result = await createDiscount({
      title,
      code,
      discountType: "amount_off_order",
      method: "code",
      valueType,
      value,
      appliesTo: "all",
      eligibility: "all",
      minimumRequirementType: params.minAmount ? "min_amount" : "none",
      minimumRequirementValue: params.minAmount || 0,
      startsAt: new Date().toISOString(),
    });

    if (!result.success) {
      return { success: false, message: `Could not create discount: ${result.error}` };
    }

    return {
      success: true,
      affectedEntity: { type: "discount", id: result.discountId || "", name: code },
      message: `Discount code **${code}** successfully created for **${valueType === "percentage" ? `${value}%` : `Rs. ${value.toLocaleString()}`} off**! Customers can now apply it at checkout.`,
    };
  },
};

export const discountToggleCommand: ZedCommand = {
  id: "discounts.toggle_active",
  name: "Toggle Discount Status",
  description: "Activate or deactivate a discount code.",
  category: "discounts",
  aliases: ["enable discount", "disable discount", "activate discount", "deactivate discount"],
  requiredPermissions: ["discounts.custom"],
  parameters: [
    {
      name: "identifier",
      type: "string",
      description: "Discount code or title",
      required: true,
    },
    {
      name: "active",
      type: "boolean",
      description: "true to activate, false to deactivate",
      required: true,
    },
  ],
  riskLevel: "medium",
  requiresConfirmation: false,
  handler: async (ctx, params) => {
    const resolver = new ZedEntityResolver(ctx.client, ctx.storeId);
    const resolved = await resolver.resolveDiscount(params.identifier);

    if (resolved.status === "not_found") {
      return { success: false, message: `Discount "${params.identifier}" not found.` };
    }
    if (resolved.status === "ambiguous") {
      return {
        success: false,
        message: `Multiple discounts matched "${params.identifier}". Please pick one.`,
        data: resolved.ambiguous,
      };
    }

    const result = await toggleDiscountActive(resolved.entity.id, !params.active);

    if (!result.success) {
      return { success: false, message: `Failed to update discount: ${result.error}` };
    }

    return {
      success: true,
      affectedEntity: { type: "discount", id: resolved.entity.id, name: resolved.entity.name },
      message: `Discount **${resolved.entity.name}** is now **${params.active ? "ACTIVE" : "INACTIVE"}**.`,
    };
  },
};
