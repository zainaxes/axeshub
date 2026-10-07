import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { ReturnManager } from "./return-manager";
import type { OrderReturn } from "@/lib/types";

export const dynamic = "force-dynamic";

interface SearchParams {
  status?: string;
  type?: string;
}

export default async function ReturnsDashboardPage(props: {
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
    .from("order_returns")
    .select("*")
    .eq("store_id", ctx.storeId)
    .order("created_at", { ascending: false });

  if (searchParams.status && searchParams.status !== "all") {
    query = query.eq("status", searchParams.status);
  }

  if (searchParams.type && searchParams.type !== "all") {
    query = query.eq("request_type", searchParams.type);
  }

  const { data: returnsData } = await query;
  const returns: OrderReturn[] = (returnsData as any) || [];

  return (
    <div className="space-y-6">
      <ReturnManager
        returns={returns}
        currentStatus={searchParams.status || "all"}
        currentType={searchParams.type || "all"}
        storeName={ctx.storeName}
        storeSlug={ctx.storeSlug}
      />
    </div>
  );
}
