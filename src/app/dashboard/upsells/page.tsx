import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { UpsellManager } from "./upsell-manager";
import type { UpsellOffer } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function UpsellsPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  if (ctx.isSuperAdmin && !ctx.isManagingStore) {
    redirect("/dashboard/admin/stores");
  }

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Fetch upsell offers with joined product names
  const { data: offersData } = await supabase
    .from("upsell_offers")
    .select(`
      id,
      store_id,
      title,
      description,
      offer_type,
      trigger_product_id,
      offer_product_id,
      discount_type,
      discount_value,
      is_active,
      impressions_count,
      conversions_count,
      created_at,
      updated_at,
      trigger_product:trigger_product_id ( id, name ),
      offer_product:offer_product_id ( id, name, price, sale_price )
    `)
    .eq("store_id", ctx.storeId)
    .order("created_at", { ascending: false });

  // Fetch all active products for the dropdown selectors
  const { data: productsData } = await supabase
    .from("products")
    .select("id, name, price, sale_price")
    .eq("store_id", ctx.storeId)
    .order("name", { ascending: true });

  const offers: UpsellOffer[] = (offersData as any) || [];
  const products = productsData || [];

  return (
    <div className="space-y-6">
      <UpsellManager offers={offers} products={products} />
    </div>
  );
}
