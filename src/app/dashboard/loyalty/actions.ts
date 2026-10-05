"use server";

import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/types";

export async function adjustCustomerPoints(
  customerId: string,
  pointsDelta: number,
  reason: string
): Promise<ActionResult> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized" };

    if (!reason.trim()) {
      return { success: false, error: "Reason for point adjustment is required." };
    }

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    // Fetch current customer
    const { data: customer, error: fetchErr } = await supabase
      .from("customer_profiles")
      .select("id, loyalty_points, total_spent")
      .eq("id", customerId)
      .eq("store_id", ctx.storeId)
      .single();

    if (fetchErr || !customer) {
      return { success: false, error: "Customer profile not found." };
    }

    const newPoints = Math.max(0, (customer.loyalty_points || 0) + pointsDelta);

    // Determine tier based on points or total spend
    let newTier = "Bronze";
    const spent = Number(customer.total_spent) || 0;
    if (spent >= 50000 || newPoints >= 5000) newTier = "VIP";
    else if (spent >= 25000 || newPoints >= 2500) newTier = "Gold";
    else if (spent >= 10000 || newPoints >= 1000) newTier = "Silver";

    // Update customer profile
    const { error: updateErr } = await supabase
      .from("customer_profiles")
      .update({
        loyalty_points: newPoints,
        vip_tier: newTier,
        updated_at: new Date().toISOString(),
      })
      .eq("id", customerId)
      .eq("store_id", ctx.storeId);

    if (updateErr) return { success: false, error: updateErr.message };

    // Record ledger entry
    await supabase.from("loyalty_transactions").insert({
      store_id: ctx.storeId,
      customer_id: customerId,
      points: pointsDelta,
      reason: reason.trim(),
    });

    revalidatePath("/dashboard/customers");
    revalidatePath("/dashboard/loyalty");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to adjust points." };
  }
}
