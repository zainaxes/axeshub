import React from "react";
import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { CashManagementClient } from "./cash-management-client";

export const dynamic = "force-dynamic";

export default async function CashManagementPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const { data: settings } = await supabase
    .from("pos_settings")
    .select("*")
    .eq("store_id", ctx.storeId)
    .single();

  return (
    <CashManagementClient 
      initialReasonCodesEnabled={settings?.reason_codes_enabled ?? false} 
    />
  );
}
