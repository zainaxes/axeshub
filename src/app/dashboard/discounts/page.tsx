import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { DiscountsClient } from "./components/discounts-client";
import type { Discount } from "@/lib/types";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Discounts",
  description: "Create and manage promotional discount codes and automatic offers.",
};

export const dynamic = "force-dynamic";

export default async function DiscountsPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  if (ctx.isSuperAdmin && !ctx.isManagingStore) {
    redirect("/dashboard/admin/stores");
  }

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Fetch from discounts table
  let discounts: Discount[] = [];

  const { data: discountRows, error } = await supabase
    .from("discounts")
    .select("*")
    .eq("store_id", ctx.storeId)
    .order("created_at", { ascending: false });

  if (!error && discountRows) {
    discounts = discountRows as Discount[];
  } else {
    // Graceful fallback to legacy coupons table if discounts migration is pending
    const { data: couponRows } = await supabase
      .from("coupons")
      .select("*")
      .eq("store_id", ctx.storeId)
      .order("created_at", { ascending: false });

    if (couponRows) {
      discounts = couponRows.map((c) => ({
        id: c.id,
        store_id: c.store_id,
        title: c.code,
        code: c.code,
        discount_type: "amount_off_order",
        method: "code",
        value_type: c.discount_type === "percentage" ? "percentage" : "fixed_amount",
        value: Number(c.discount_value) || 0,
        applies_to: "all",
        target_ids: [],
        eligibility: "all",
        eligible_customer_ids: [],
        minimum_requirement_type: c.min_order_amount > 0 ? "min_amount" : "none",
        minimum_requirement_value: Number(c.min_order_amount) || 0,
        usage_limit_total: c.usage_limit || null,
        usage_limit_per_customer: false,
        total_usage_count: Number(c.times_used) || 0,
        combinations: {
          product_discounts: false,
          order_discounts: false,
          shipping_discounts: false,
        },
        starts_at: c.created_at,
        ends_at: c.expires_at || null,
        is_active: c.is_active,
        sales_channel_access: ["online_store", "point_of_sale"],
        tags: [],
        created_at: c.created_at,
        updated_at: c.updated_at || c.created_at,
      }));
    }
  }

  return <DiscountsClient discounts={discounts} />;
}
