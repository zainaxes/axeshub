import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { enforcePermission } from "@/lib/settings/rbac";
import { notFound, redirect } from "next/navigation";
import { OrderDetailView } from "./order-detail-view";
import type { CustomerIntelligence } from "@/lib/types";

export const dynamic = "force-dynamic";

interface OrderPageProps {
  params: Promise<{ id: string }>;
}

export default async function OrderPage({ params }: OrderPageProps) {
  const { id } = await params;
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  if (ctx.isSuperAdmin && !ctx.isManagingStore) {
    redirect("/dashboard/admin/stores");
  }

  const storeId = ctx.storeId;

  // Stage D: Enforce permission for reading PII (viewing order details)
  await enforcePermission(storeId, ctx.userId, "orders.manage_all_locations");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Fetch order
  const { data: order } = await supabase
    .from("orders")
    .select("*")
    .eq("id", id)
    .eq("store_id", storeId)
    .single();

  if (!order) {
    notFound();
  }

  // Parallelize secondary data fetching: items, store branding, and bounded customer intelligence
  const sanitizedPhone = order.customer_phone ? order.customer_phone.trim() : "";

  const [
    { data: items },
    { data: store },
    { data: customerHistory }
  ] = await Promise.all([
    supabase
      .from("order_items")
      .select("*")
      .eq("order_id", id)
      .eq("store_id", storeId)
      .order("created_at", { ascending: true }),
    supabase
      .from("stores")
      .select("name, whatsapp_number")
      .eq("id", storeId)
      .single(),
    sanitizedPhone
      ? supabase
          .from("orders")
          .select("id, total_price, fulfillment_status, payment_status, created_at")
          .eq("store_id", storeId)
          .eq("customer_phone", sanitizedPhone)
          .limit(100)
      : Promise.resolve({ data: [] }),
  ]);

  const totalOrders = customerHistory?.length || 1;
  const completedOrders = customerHistory?.filter((o) => o.fulfillment_status === "delivered").length || 0;
  const cancelledOrders = customerHistory?.filter((o) => o.fulfillment_status === "cancelled").length || 0;
  const totalSpent = customerHistory
    ?.filter((o) => o.fulfillment_status !== "cancelled")
    .reduce((sum, o) => sum + Number(o.total_price), 0) || Number(order.total_price);

  const customerIntelligence: CustomerIntelligence = {
    phone: order.customer_phone,
    name: order.customer_name,
    totalOrders,
    completedOrders,
    cancelledOrders,
    totalSpent,
    isVip: totalOrders >= 3 && cancelledOrders === 0,
    isHighRisk: cancelledOrders > 0,
  };

  return (
    <OrderDetailView
      order={order}
      items={items || []}
      storeName={store?.name || ctx.storeName || "Axes Hub Store"}
      storeWhatsapp={store?.whatsapp_number || null}
      intelligence={customerIntelligence}
    />
  );
}
