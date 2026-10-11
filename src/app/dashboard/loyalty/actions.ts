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

    // Fetch customer to verify tenant ownership
    const { data: customer, error: fetchErr } = await supabase
      .from("customer_profiles")
      .select("id, name, email, phone")
      .eq("id", customerId)
      .eq("store_id", ctx.storeId)
      .single();

    if (fetchErr || !customer) {
      return { success: false, error: "Customer profile not found." };
    }

    // Read store theme_config for loyalty state
    const { data: storeRow, error: storeFetchErr } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    if (storeFetchErr || !storeRow) {
      return { success: false, error: "Store not found." };
    }

    const tc = (storeRow.theme_config as any) || {};
    const loyaltyMap = { ...(tc.customer_loyalty || {}) };
    const currentPoints = Number(loyaltyMap[customerId]?.points) || 0;
    const newPoints = Math.max(0, currentPoints + pointsDelta);

    let newTier = "Bronze";
    if (newPoints >= 5000) newTier = "VIP";
    else if (newPoints >= 2500) newTier = "Gold";
    else if (newPoints >= 1000) newTier = "Silver";

    loyaltyMap[customerId] = {
      points: newPoints,
      tier: newTier,
      updated_at: new Date().toISOString(),
    };

    const newTx = {
      id: crypto.randomUUID(),
      customer_id: customerId,
      customer: { id: customer.id, name: customer.name },
      points: pointsDelta,
      reason: reason.trim(),
      created_at: new Date().toISOString(),
    };

    const ledger = [newTx, ...(Array.isArray(tc.loyalty_ledger) ? tc.loyalty_ledger : [])].slice(0, 100);

    tc.customer_loyalty = loyaltyMap;
    tc.loyalty_ledger = ledger;

    const { error: updateErr } = await supabase
      .from("stores")
      .update({ theme_config: tc, updated_at: new Date().toISOString() })
      .eq("id", ctx.storeId);

    if (updateErr) return { success: false, error: updateErr.message };

    // Also attempt write to loyalty_transactions table if available
    try {
      await supabase.from("loyalty_transactions").insert({
        store_id: ctx.storeId,
        customer_id: customerId,
        points: pointsDelta,
        reason: reason.trim(),
      });
    } catch {
      // Ignore if table is unapplied
    }

    revalidatePath("/dashboard/customers");
    revalidatePath("/dashboard/loyalty");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to adjust points." };
  }
}
