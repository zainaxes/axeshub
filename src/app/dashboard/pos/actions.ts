"use server";

import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { revalidatePath } from "next/cache";

export async function openRegisterSession(registerName: string = "Main Register", cashAtOpen: number = 0) {
  const ctx = await getCurrentStoreContext();
  if (!ctx) throw new Error("Unauthorized");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const { data, error } = await supabase
    .from("pos_register_sessions")
    .insert({
      store_id: ctx.storeId,
      register_name: registerName,
      opened_by_name: ctx.storeName + " Staff",
      cash_at_open: Number(cashAtOpen) || 0,
      cash_activity: 0,
      discrepancy: 0,
      status: "open",
    })
    .select()
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard/pos/register-sessions");
  revalidatePath("/dashboard/pos");
  return { success: true, session: data };
}

export async function closeRegisterSession(sessionId: string, cashAtClose: number) {
  const ctx = await getCurrentStoreContext();
  if (!ctx) throw new Error("Unauthorized");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Fetch session to calculate discrepancy
  const { data: session } = await supabase
    .from("pos_register_sessions")
    .select("cash_at_open, cash_activity")
    .eq("id", sessionId)
    .eq("store_id", ctx.storeId)
    .single();

  const expectedCash = (session ? Number(session.cash_at_open) + Number(session.cash_activity) : 0);
  const discrepancy = Number(cashAtClose) - expectedCash;

  const { error } = await supabase
    .from("pos_register_sessions")
    .update({
      cash_at_close: Number(cashAtClose),
      discrepancy,
      status: "closed",
      closed_at: new Date().toISOString(),
    })
    .eq("id", sessionId)
    .eq("store_id", ctx.storeId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard/pos/register-sessions");
  revalidatePath("/dashboard/pos");
  return { success: true };
}

export async function toggleReasonCodes(enabled: boolean) {
  const ctx = await getCurrentStoreContext();
  if (!ctx) throw new Error("Unauthorized");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const { error } = await supabase
    .from("pos_settings")
    .upsert({
      store_id: ctx.storeId,
      reason_codes_enabled: enabled,
      updated_at: new Date().toISOString(),
    });

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard/pos/settings/cash-management");
  return { success: true };
}

export async function addPosDevice(name: string, deviceType: "terminal" | "tablet" | "phone" = "terminal") {
  const ctx = await getCurrentStoreContext();
  if (!ctx) throw new Error("Unauthorized");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const { data, error } = await supabase
    .from("pos_devices")
    .insert({
      store_id: ctx.storeId,
      name,
      device_type: deviceType,
      status: "active",
      last_seen_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard/pos/devices");
  return { success: true, device: data };
}
