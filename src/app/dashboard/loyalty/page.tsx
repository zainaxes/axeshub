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

  // Fetch customers, store theme config, and real store orders in parallel
  const [customersRes, storeRes, ordersRes, transactionsRes] = await Promise.all([
    supabase
      .from("customer_profiles")
      .select("id, name, email, phone, created_at")
      .eq("store_id", ctx.storeId)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single(),
    supabase
      .from("orders")
      .select("total, customer_phone, customer_email")
      .eq("store_id", ctx.storeId)
      .limit(1000),
    supabase
      .from("loyalty_transactions")
      .select("id, points, reason, created_at, customer:customer_id ( id, name )")
      .eq("store_id", ctx.storeId)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const rawCustomers = customersRes.data || [];
  const tc = (storeRes.data?.theme_config as any) || {};
  const loyaltyMap: Record<string, { points: number; tier?: string }> = tc.customer_loyalty || {};

  // Aggregate spend per customer by phone or email
  const spendByPhone: Record<string, number> = {};
  const spendByEmail: Record<string, number> = {};
  for (const o of ordersRes.data || []) {
    const val = Number(o.total) || 0;
    if (o.customer_phone) {
      const p = o.customer_phone.replace(/[^0-9]/g, "");
      spendByPhone[p] = (spendByPhone[p] || 0) + val;
    }
    if (o.customer_email) {
      const e = o.customer_email.trim().toLowerCase();
      spendByEmail[e] = (spendByEmail[e] || 0) + val;
    }
  }

  // Merge customer loyalty profiles
  const customers: CustomerProfile[] = rawCustomers.map((c: any) => {
    const loyalty = loyaltyMap[c.id] || { points: 0 };
    const pKey = c.phone ? c.phone.replace(/[^0-9]/g, "") : "";
    const eKey = c.email ? c.email.trim().toLowerCase() : "";
    const totalSpent = Math.max(spendByPhone[pKey] || 0, spendByEmail[eKey] || 0);

    // Compute tier
    let vipTier = loyalty.tier || "Bronze";
    if (totalSpent >= 50000 || loyalty.points >= 5000) vipTier = "VIP";
    else if (totalSpent >= 25000 || loyalty.points >= 2500) vipTier = "Gold";
    else if (totalSpent >= 10000 || loyalty.points >= 1000) vipTier = "Silver";

    return {
      ...c,
      loyalty_points: loyalty.points || 0,
      vip_tier: vipTier,
      total_spent: totalSpent,
    };
  });

  // Determine transactions from primary table or theme_config ledger
  let rawTransactions = transactionsRes.data || [];
  if (transactionsRes.error || !rawTransactions.length) {
    rawTransactions = (tc.loyalty_ledger as any[]) || [];
  }

  const transactions = (rawTransactions || []).map((t: any) => ({
    id: t.id,
    points: Number(t.points) || 0,
    reason: t.reason || "",
    created_at: t.created_at || new Date().toISOString(),
    customer: Array.isArray(t.customer) ? t.customer[0] || null : t.customer || null,
  }));

  return (
    <div className="space-y-6">
      <LoyaltyManager customers={customers} transactions={transactions} />
    </div>
  );
}
