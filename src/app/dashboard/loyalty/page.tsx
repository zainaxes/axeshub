import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { LoyaltyManager } from "./loyalty-manager";
import type { CustomerProfile, LoyaltyTransaction } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function LoyaltyDashboardPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  if (ctx.isSuperAdmin && !ctx.isManagingStore) {
    redirect("/dashboard/admin/stores");
  }

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Fetch customers with loyalty points
  const [customersRes, transactionsRes] = await Promise.all([
    supabase
      .from("customer_profiles")
      .select("id, name, email, phone, loyalty_points, vip_tier, total_spent, created_at")
      .eq("store_id", ctx.storeId)
      .order("loyalty_points", { ascending: false })
      .limit(100),
    supabase
      .from("loyalty_transactions")
      .select("id, points, reason, created_at, customer:customer_id ( id, name )")
      .eq("store_id", ctx.storeId)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const customers: CustomerProfile[] = (customersRes.data as any) || [];
  const transactions = (transactionsRes.data as any) || [];

  return (
    <div className="space-y-6">
      <LoyaltyManager customers={customers} transactions={transactions} />
    </div>
  );
}
