"use server";

import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { revalidatePath } from "next/cache";
import type { 
  Discount, 
  DiscountType, 
  DiscountMethod, 
  DiscountValueType, 
  DiscountAppliesTo, 
  DiscountEligibility, 
  DiscountMinimumRequirement,
  BuyXGetYConfig,
  DiscountCombinations
} from "@/lib/types";

export interface CreateDiscountInput {
  title: string;
  code?: string | null;
  discountType: DiscountType;
  method: DiscountMethod;
  valueType: DiscountValueType;
  value: number;
  appliesTo: DiscountAppliesTo;
  targetIds?: string[];
  buyXGetYConfig?: BuyXGetYConfig;
  eligibility: DiscountEligibility;
  eligibleCustomerIds?: string[];
  minimumRequirementType: DiscountMinimumRequirement;
  minimumRequirementValue?: number;
  usageLimitTotal?: number | null;
  usageLimitPerCustomer?: boolean;
  combinations?: DiscountCombinations;
  startsAt: string;
  endsAt?: string | null;
  salesChannelAccess?: string[];
  tags?: string[];
}

export async function createDiscount(input: CreateDiscountInput) {
  const ctx = await getCurrentStoreContext();
  if (!ctx) throw new Error("Unauthorized");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const cleanCode = input.method === "code" && input.code 
    ? input.code.trim().toUpperCase() 
    : null;

  if (input.method === "code" && !cleanCode) {
    return { success: false, error: "Discount code is required when method is 'Discount code'" };
  }

  // Check code uniqueness within store
  if (cleanCode) {
    const { data: existing } = await supabase
      .from("discounts")
      .select("id")
      .eq("store_id", ctx.storeId)
      .ilike("code", cleanCode)
      .maybeSingle();

    if (existing) {
      return { success: false, error: `Discount code '${cleanCode}' already exists for this store.` };
    }
  }

  const combinationsData = input.combinations || {
    product_discounts: false,
    order_discounts: false,
    shipping_discounts: false,
  };

  const salesChannelAccess = input.salesChannelAccess && input.salesChannelAccess.length > 0
    ? input.salesChannelAccess
    : ["online_store", "point_of_sale"];

  const { data: newDiscount, error } = await supabase
    .from("discounts")
    .insert({
      store_id: ctx.storeId,
      title: input.title.trim() || (cleanCode || "Untitled Discount"),
      code: cleanCode,
      discount_type: input.discountType,
      method: input.method,
      value_type: input.valueType,
      value: Number(input.value) || 0,
      applies_to: input.appliesTo,
      target_ids: input.targetIds || [],
      buy_x_get_y_config: input.buyXGetYConfig || {},
      eligibility: input.eligibility,
      eligible_customer_ids: input.eligibleCustomerIds || [],
      minimum_requirement_type: input.minimumRequirementType,
      minimum_requirement_value: Number(input.minimumRequirementValue) || 0,
      usage_limit_total: input.usageLimitTotal || null,
      usage_limit_per_customer: !!input.usageLimitPerCustomer,
      total_usage_count: 0,
      combinations: combinationsData,
      starts_at: input.startsAt || new Date().toISOString(),
      ends_at: input.endsAt || null,
      is_active: true,
      sales_channel_access: salesChannelAccess,
      tags: input.tags || [],
    })
    .select()
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  // Backwards compatibility with legacy coupons table
  if (cleanCode && (input.discountType === "amount_off_order" || input.discountType === "amount_off_product")) {
    try {
      await supabase.from("coupons").insert({
        store_id: ctx.storeId,
        code: cleanCode,
        discount_type: input.valueType === "percentage" ? "percentage" : "fixed",
        discount_value: Number(input.value) || 0,
        min_order_amount: Number(input.minimumRequirementValue) || 0,
        usage_limit: input.usageLimitTotal || null,
        expires_at: input.endsAt || null,
        is_active: true,
      });
    } catch {
      // Non-fatal if legacy coupons fails
    }
  }

  revalidatePath("/dashboard/discounts");
  revalidatePath("/dashboard/coupons");
  return { success: true, discountId: newDiscount?.id };
}

export async function toggleDiscountActive(discountId: string, currentStatus: boolean) {
  const ctx = await getCurrentStoreContext();
  if (!ctx) throw new Error("Unauthorized");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const { error } = await supabase
    .from("discounts")
    .update({ 
      is_active: !currentStatus,
      updated_at: new Date().toISOString()
    })
    .eq("id", discountId)
    .eq("store_id", ctx.storeId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard/discounts");
  return { success: true };
}

export async function deleteDiscount(discountId: string) {
  const ctx = await getCurrentStoreContext();
  if (!ctx) throw new Error("Unauthorized");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const { error } = await supabase
    .from("discounts")
    .delete()
    .eq("id", discountId)
    .eq("store_id", ctx.storeId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard/discounts");
  return { success: true };
}
