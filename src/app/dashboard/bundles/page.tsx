import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { BundleManager } from "./bundle-manager";
import type { QuantityBreak } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function BundlesDashboardPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  if (ctx.isSuperAdmin && !ctx.isManagingStore) {
    redirect("/dashboard/admin/stores");
  }

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Fetch quantity breaks with product name join
  const [breaksRes, productsRes] = await Promise.all([
    supabase
      .from("quantity_breaks")
      .select(`
        id,
        store_id,
        product_id,
        min_quantity,
        discount_percentage,
        badge_label,
        is_active,
        created_at,
        updated_at,
        product:product_id ( id, name, price )
      `)
      .eq("store_id", ctx.storeId)
      .order("min_quantity", { ascending: true }),
    supabase
      .from("products")
      .select("id, name, price")
      .eq("store_id", ctx.storeId)
      .order("name", { ascending: true }),
  ]);

  const breaks: QuantityBreak[] = (breaksRes.data as any) || [];
  const products = productsRes.data || [];

  return (
    <div className="space-y-6">
      <BundleManager breaks={breaks} products={products} />
    </div>
  );
}
