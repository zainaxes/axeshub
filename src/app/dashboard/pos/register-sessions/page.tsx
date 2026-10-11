import React from "react";
import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { RegisterSessionsClient } from "./sessions-client";
import type { PosRegisterSession } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function RegisterSessionsPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const { data: sessionRows, error: sessErr } = await supabase
    .from("pos_register_sessions")
    .select("*")
    .eq("store_id", ctx.storeId)
    .order("opened_at", { ascending: false });

  let sessions: PosRegisterSession[] = (sessionRows || []) as PosRegisterSession[];

  if (sessErr || !sessionRows) {
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (storeRow?.theme_config as any) || {};
    sessions = (tc.pos_register_sessions || []) as PosRegisterSession[];
  }

  return <RegisterSessionsClient initialSessions={sessions} />;
}
