import React from "react";
import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { DevicesClient } from "./devices-client";
import type { PosDevice } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PosDevicesPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const { data: deviceRows, error: devErr } = await supabase
    .from("pos_devices")
    .select("*")
    .eq("store_id", ctx.storeId)
    .order("created_at", { ascending: false });

  let devices: PosDevice[] = (deviceRows || []) as PosDevice[];

  if (devErr || !deviceRows) {
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (storeRow?.theme_config as any) || {};
    devices = (tc.pos_devices || []) as PosDevice[];
  }

  return <DevicesClient initialDevices={devices} />;
}
