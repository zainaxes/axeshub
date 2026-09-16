"use server";

import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { revalidatePath } from "next/cache";
import type { FulfillmentStatus, PaymentStatus } from "@/lib/types";

export async function updateFulfillmentStatus(
  orderId: string,
  fulfillmentStatus: FulfillmentStatus,
  courierName?: string,
  trackingNumber?: string
) {
  const ctx = await getCurrentStoreContext();
  if (!ctx) throw new Error("Unauthorized");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const updates: Record<string, any> = {
    fulfillment_status: fulfillmentStatus,
  };

  if (courierName !== undefined) updates.courier_name = courierName.trim() || null;
  if (trackingNumber !== undefined) updates.tracking_number = trackingNumber.trim() || null;

  const { error } = await supabase
    .from("orders")
    .update(updates)
    .eq("id", orderId)
    .eq("store_id", ctx.storeId);

  if (error) {
    console.error("Error updating fulfillment status:", error);
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard/orders");
  revalidatePath(`/dashboard/orders/${orderId}`);
  return { success: true };
}

export async function updatePaymentStatus(
  orderId: string,
  paymentStatus: PaymentStatus
) {
  const ctx = await getCurrentStoreContext();
  if (!ctx) throw new Error("Unauthorized");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const { error } = await supabase
    .from("orders")
    .update({ payment_status: paymentStatus })
    .eq("id", orderId)
    .eq("store_id", ctx.storeId);

  if (error) {
    console.error("Error updating payment status:", error);
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard/orders");
  revalidatePath(`/dashboard/orders/${orderId}`);
  return { success: true };
}

export async function cancelAndRestockOrder(
  orderId: string,
  shouldRestock: boolean = true
) {
  const ctx = await getCurrentStoreContext();
  if (!ctx) throw new Error("Unauthorized");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // If restock requested, query items first
  if (shouldRestock) {
    const { data: items } = await supabase
      .from("order_items")
      .select("product_id, quantity")
      .eq("order_id", orderId)
      .eq("store_id", ctx.storeId);

    if (items && items.length > 0) {
      for (const item of items) {
        if (!item.product_id) continue;
        const { data: prod } = await supabase
          .from("products")
          .select("stock_quantity, stock_tracking_enabled")
          .eq("id", item.product_id)
          .single();

        if (prod && prod.stock_tracking_enabled) {
          await supabase
            .from("products")
            .update({ stock_quantity: prod.stock_quantity + item.quantity })
            .eq("id", item.product_id);
        }
      }
    }
  }

  const { error } = await supabase
    .from("orders")
    .update({ fulfillment_status: "cancelled" })
    .eq("id", orderId)
    .eq("store_id", ctx.storeId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard/orders");
  revalidatePath(`/dashboard/orders/${orderId}`);
  return { success: true };
}

export async function updateAdminNotes(orderId: string, notes: string) {
  const ctx = await getCurrentStoreContext();
  if (!ctx) throw new Error("Unauthorized");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const { error } = await supabase
    .from("orders")
    .update({ admin_notes: notes.trim() || null })
    .eq("id", orderId)
    .eq("store_id", ctx.storeId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath(`/dashboard/orders/${orderId}`);
  return { success: true };
}
