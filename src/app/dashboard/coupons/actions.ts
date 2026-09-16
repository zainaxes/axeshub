"use server";

import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { revalidatePath } from "next/cache";
import type { CouponDiscountType } from "@/lib/types";

export interface CreateCouponInput {
  code: string;
  discountType: CouponDiscountType;
  discountValue: number;
  minOrderAmount?: number;
  usageLimit?: number | null;
  expiresAt?: string | null;
}

export async function createCoupon(input: CreateCouponInput) {
  const ctx = await getCurrentStoreContext();
  if (!ctx) throw new Error("Unauthorized");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const cleanCode = input.code.trim().toUpperCase();

  const { error } = await supabase.from("coupons").insert({
    store_id: ctx.storeId,
    code: cleanCode,
    discount_type: input.discountType,
    discount_value: input.discountValue,
    min_order_amount: input.minOrderAmount || 0,
    usage_limit: input.usageLimit || null,
    expires_at: input.expiresAt || null,
    is_active: true,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard/coupons");
  return { success: true };
}

export async function toggleCouponActive(couponId: string, currentStatus: boolean) {
  const ctx = await getCurrentStoreContext();
  if (!ctx) throw new Error("Unauthorized");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const { error } = await supabase
    .from("coupons")
    .update({ is_active: !currentStatus })
    .eq("id", couponId)
    .eq("store_id", ctx.storeId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard/coupons");
  return { success: true };
}

export async function deleteCoupon(couponId: string) {
  const ctx = await getCurrentStoreContext();
  if (!ctx) throw new Error("Unauthorized");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const { error } = await supabase
    .from("coupons")
    .delete()
    .eq("id", couponId)
    .eq("store_id", ctx.storeId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard/coupons");
  return { success: true };
}
