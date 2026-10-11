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

  // 1. Fetch all store products for dropdowns and join resolution
  const { data: productsData } = await supabase
    .from("products")
    .select("id, name, price, sale_price")
    .eq("store_id", ctx.storeId)
    .order("name", { ascending: true });

  const products = productsData || [];
  const productMap = new Map(products.map((p) => [p.id, p]));

  // 2. Fetch upsell offers with joined product names
  let offers: UpsellOffer[] = [];

  const { data: offersData, error } = await supabase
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

  if (!error && offersData) {
    offers = offersData as any;
  } else {
    // Graceful fallback to stores.theme_config.upsell_offers
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (storeRow?.theme_config as any) || {};
    if (Array.isArray(tc.upsell_offers)) {
      offers = tc.upsell_offers.map((o: any) => {
        const trigger = o.trigger_product_id ? productMap.get(o.trigger_product_id) : null;
        const offer = productMap.get(o.offer_product_id);
        return {
          ...o,
          trigger_product: trigger ? { id: trigger.id, name: trigger.name } : null,
          offer_product: offer
            ? { id: offer.id, name: offer.name, price: offer.price, sale_price: offer.sale_price }
            : null,
        };
      });
    }
  }

  return (
    <div className="space-y-6">
      <UpsellManager offers={offers} products={products} />
    </div>
  );
}
