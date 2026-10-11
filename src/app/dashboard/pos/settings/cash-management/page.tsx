import React from "react";
import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { CashManagementClient } from "./cash-management-client";

export const dynamic = "force-dynamic";

export default async function CashManagementPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const { data: settingsRow, error: setErr } = await supabase
    .from("pos_settings")
    .select("*")
    .eq("store_id", ctx.storeId)
    .maybeSingle();

  let settings = settingsRow;

  if (setErr || !settingsRow) {
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (storeRow?.theme_config as any) || {};
    settings = tc.pos_settings || { reason_codes_enabled: false };
  }

  return (
    <CashManagementClient 
      initialReasonCodesEnabled={settings?.reason_codes_enabled ?? false} 
    />
  );
}
