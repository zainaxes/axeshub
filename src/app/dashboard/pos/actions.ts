"use server";

import crypto from "node:crypto";
import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { revalidatePath } from "next/cache";
import type { PosDevice, PosRegisterSession } from "@/lib/types";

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

  let session: PosRegisterSession | null = data as PosRegisterSession | null;

  if (error || !session) {
    // Graceful fallback to stores.theme_config.pos_register_sessions
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (storeRow?.theme_config as any) || {};
    const list = Array.isArray(tc.pos_register_sessions) ? [...tc.pos_register_sessions] : [];

    session = {
      id: crypto.randomUUID(),
      store_id: ctx.storeId,
      register_name: registerName,
      opened_by_user_id: ctx.userId,
      opened_by_name: ctx.storeName + " Staff",
      cash_at_open: Number(cashAtOpen) || 0,
      cash_at_close: null,
      cash_activity: 0,
      discrepancy: 0,
      status: "open",
      opened_at: new Date().toISOString(),
      closed_at: null,
    };

    list.unshift(session);
    tc.pos_register_sessions = list;

    const { error: storeUpdateErr } = await supabase
      .from("stores")
      .update({ theme_config: tc })
      .eq("id", ctx.storeId);

    if (storeUpdateErr) {
      return { success: false, error: storeUpdateErr.message };
    }
  }

  revalidatePath("/dashboard/pos/register-sessions");
  revalidatePath("/dashboard/pos");
  return { success: true, session };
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
    // Graceful fallback to stores.theme_config.pos_register_sessions
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (storeRow?.theme_config as any) || {};
    const list = Array.isArray(tc.pos_register_sessions) ? [...tc.pos_register_sessions] : [];
    const idx = list.findIndex((s: any) => s.id === sessionId);

    if (idx !== -1) {
      const current = list[idx];
      const fallbackExpected = Number(current.cash_at_open || 0) + Number(current.cash_activity || 0);
      const fallbackDiscrepancy = Number(cashAtClose) - fallbackExpected;

      list[idx] = {
        ...current,
        cash_at_close: Number(cashAtClose),
        discrepancy: fallbackDiscrepancy,
        status: "closed",
        closed_at: new Date().toISOString(),
      };

      tc.pos_register_sessions = list;

      const { error: storeUpdateErr } = await supabase
        .from("stores")
        .update({ theme_config: tc })
        .eq("id", ctx.storeId);

      if (storeUpdateErr) {
        return { success: false, error: storeUpdateErr.message };
      }
    } else {
      return { success: false, error: "Session not found." };
    }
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
    // Graceful fallback to stores.theme_config.pos_settings
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (storeRow?.theme_config as any) || {};
    tc.pos_settings = {
      ...(tc.pos_settings || {}),
      reason_codes_enabled: enabled,
      updated_at: new Date().toISOString(),
    };

    const { error: storeUpdateErr } = await supabase
      .from("stores")
      .update({ theme_config: tc })
      .eq("id", ctx.storeId);

    if (storeUpdateErr) {
      return { success: false, error: storeUpdateErr.message };
    }
  }

  revalidatePath("/dashboard/pos/settings/cash-management");
  revalidatePath("/dashboard/pos/settings");
  return { success: true };
}

export async function addPosDevice(name: string, deviceType: "terminal" | "tablet" | "phone" = "terminal") {
  const ctx = await getCurrentStoreContext();
  if (!ctx) throw new Error("Unauthorized");

  const supabase = await getScopedClient(ctx.isSuperAdmin);
  const pairingCode = String(crypto.randomInt(100000, 999999));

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

  let device: PosDevice | null = data as PosDevice | null;

  if (error || !device) {
    // Graceful fallback to stores.theme_config.pos_devices
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (storeRow?.theme_config as any) || {};
    const list = Array.isArray(tc.pos_devices) ? [...tc.pos_devices] : [];

    device = {
      id: crypto.randomUUID(),
      store_id: ctx.storeId,
      name,
      device_type: deviceType,
      status: "active",
      last_seen_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
    };

    list.unshift(device);
    tc.pos_devices = list;

    const { error: storeUpdateErr } = await supabase
      .from("stores")
      .update({ theme_config: tc })
      .eq("id", ctx.storeId);

    if (storeUpdateErr) {
      return { success: false, error: storeUpdateErr.message };
    }
  }

  await supabase.from("store_notifications").insert({
    store_id: ctx.storeId,
    type: "info",
    title: `POS Register Registered: ${name}`,
    message: `Pairing code ${pairingCode.slice(0, 3)} ${pairingCode.slice(3)} issued for ${deviceType} register.`,
  });

  revalidatePath("/dashboard/pos/devices");
  return { success: true, device, pairingCode: `${pairingCode.slice(0, 3)} ${pairingCode.slice(3)}` };
}

export async function deletePosDevice(deviceId: string) {
  const ctx = await getCurrentStoreContext();
  if (!ctx) throw new Error("Unauthorized");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const { error } = await supabase
    .from("pos_devices")
    .delete()
    .eq("id", deviceId)
    .eq("store_id", ctx.storeId);

  if (error) {
    // Graceful fallback to stores.theme_config.pos_devices
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (storeRow?.theme_config as any) || {};
    const list = Array.isArray(tc.pos_devices) ? [...tc.pos_devices] : [];
    tc.pos_devices = list.filter((d: any) => d.id !== deviceId);

    await supabase
      .from("stores")
      .update({ theme_config: tc })
      .eq("id", ctx.storeId);
  }

  revalidatePath("/dashboard/pos/devices");
  return { success: true };
}
