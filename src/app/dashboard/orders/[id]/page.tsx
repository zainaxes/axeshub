import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { notFound, redirect } from "next/navigation";
import { OrderDetailView } from "./order-detail-view";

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

  // Fetch order items
  const { data: items } = await supabase
    .from("order_items")
    .select("*")
    .eq("order_id", id)
    .eq("store_id", storeId)
    .order("created_at", { ascending: true });

  // Fetch store info for branding & WhatsApp contact
  const { data: store } = await supabase
    .from("stores")
    .select("name, whatsapp_number")
    .eq("id", storeId)
    .single();

  return (
    <OrderDetailView
      order={order}
      items={items || []}
      storeName={store?.name || ctx.storeName || "Zedwix Store"}
      storeWhatsapp={store?.whatsapp_number || null}
    />
  );
}
