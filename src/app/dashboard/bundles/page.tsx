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

  // 1. Fetch store products
  const { data: productsData } = await supabase
    .from("products")
    .select("id, name, price")
    .eq("store_id", ctx.storeId)
    .order("name", { ascending: true });

  const products = productsData || [];
  const productMap = new Map(products.map((p) => [p.id, p]));

  // 2. Fetch quantity breaks with product name join
  let breaks: QuantityBreak[] = [];

  const { data: breaksData, error } = await supabase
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
    .order("min_quantity", { ascending: true });

  if (!error && breaksData) {
    breaks = breaksData as any;
  } else {
    // Graceful fallback to theme_config.quantity_breaks
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (storeRow?.theme_config as any) || {};
    if (Array.isArray(tc.quantity_breaks)) {
      breaks = tc.quantity_breaks.map((b: any) => {
        const prod = b.product_id ? productMap.get(b.product_id) : null;
        return {
          ...b,
          product: prod ? { id: prod.id, name: prod.name, price: prod.price } : null,
        };
      });
      breaks.sort((a, b) => a.min_quantity - b.min_quantity);
    }
  }

  return (
    <div className="space-y-6">
      <BundleManager breaks={breaks} products={products} />
    </div>
  );
}
