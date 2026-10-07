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

  const { data: deviceRows } = await supabase
    .from("pos_devices")
    .select("*")
    .eq("store_id", ctx.storeId)
    .order("created_at", { ascending: false });

  const devices: PosDevice[] = (deviceRows || []) as PosDevice[];

  return <DevicesClient initialDevices={devices} />;
}
