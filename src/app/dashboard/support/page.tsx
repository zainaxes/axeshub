import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { SupportManager } from "./support-manager";
import type { SupportTicket } from "@/lib/types";

export const dynamic = "force-dynamic";

interface SearchParams {
  status?: string;
  priority?: string;
}

export default async function SupportDashboardPage(props: {
  searchParams: Promise<SearchParams>;
}) {
  const searchParams = await props.searchParams;
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  if (ctx.isSuperAdmin && !ctx.isManagingStore) {
    redirect("/dashboard/admin/stores");
  }

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  let query = supabase
    .from("support_tickets")
    .select("*")
    .eq("store_id", ctx.storeId)
    .order("created_at", { ascending: false });

  if (searchParams.status && searchParams.status !== "all") {
    query = query.eq("status", searchParams.status);
  }

  if (searchParams.priority && searchParams.priority !== "all") {
    query = query.eq("priority", searchParams.priority);
  }

  let tickets: SupportTicket[] = [];

  const { data: ticketsData, error: tableError } = await query;
  if (!tableError && ticketsData) {
    tickets = ticketsData as any;
  } else {
    // Fallback to store theme_config
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (storeRow?.theme_config as any) || {};
    let fallbackTickets: SupportTicket[] = Array.isArray(tc.support_tickets) ? tc.support_tickets : [];

    if (searchParams.status && searchParams.status !== "all") {
      fallbackTickets = fallbackTickets.filter((t) => t.status === searchParams.status);
    }
    if (searchParams.priority && searchParams.priority !== "all") {
      fallbackTickets = fallbackTickets.filter((t) => t.priority === searchParams.priority);
    }

    tickets = fallbackTickets;
  }

  return (
    <div className="space-y-6">
      <SupportManager
        tickets={tickets}
        currentStatus={searchParams.status || "all"}
        currentPriority={searchParams.priority || "all"}
        storeName={ctx.storeName}
      />
    </div>
  );
}
