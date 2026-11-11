"use server";

import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { revalidatePath } from "next/cache";
import type { FulfillmentStatus, PaymentStatus } from "@/lib/types";
import { CourierLogisticsService } from "@/lib/couriers/courier-service";
import type { CourierProvider } from "@/lib/couriers/types";
import { enforcePermission } from "@/lib/settings/rbac";
import { dispatchDomainEvent } from "@/lib/events/domain-events";
import { adjustProductStockAtomic } from "@/lib/inventory";

async function logOrderEventSafely(supabase: any, eventData: any) {
  try {
    const { error } = await supabase.from("order_events").insert(eventData);
    if (error && error.code !== "PGRST205") {
      console.warn("Order event logging warning:", error.message);
    }
  } catch {
    // Gracefully handle unapplied cloud migrations
  }
}

export async function updateFulfillmentStatus(
  orderId: string,
  fulfillmentStatus: FulfillmentStatus,
  courierName?: string,
  trackingNumber?: string
) {
  const ctx = await getCurrentStoreContext();
  if (!ctx) throw new Error("Unauthorized");

  // Task 81: Enforce RBAC permission server-side
  await enforcePermission(ctx.storeId, ctx.userId, "orders.fulfill_orders");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Stage C: Verify state transition
  const { data: order, error: fetchErr } = await supabase
    .from("orders")
    .select("fulfillment_status, order_number, order_code, customer_name, customer_email, customer_phone, total_price")
    .eq("id", orderId)
    .eq("store_id", ctx.storeId)
    .single();

  if (fetchErr || !order) return { success: false, error: "Order not found" };

  if (order.fulfillment_status === "cancelled") {
    return { success: false, error: "Cannot change fulfillment status of a cancelled order" };
  }
  if (order.fulfillment_status === fulfillmentStatus) {
    return { success: true };
  }

  const updates: Record<string, any> = {
    fulfillment_status: fulfillmentStatus,
  };

  if (courierName !== undefined) updates.courier_name = courierName.trim() || null;
  if (trackingNumber !== undefined) updates.tracking_number = trackingNumber.trim() || null;

  // Apply Task 06 & Task 88: Auto-archive order if fulfillment is completed and store enables auto-archive
  if (fulfillmentStatus === "fulfilled") {
    const { data: store } = await supabase
      .from("stores")
      .select("auto_archive_orders")
      .eq("id", ctx.storeId)
      .single();

    if (store?.auto_archive_orders) {
      updates.status = "archived";
    }
  }

  const { error } = await supabase
    .from("orders")
    .update(updates)
    .eq("id", orderId)
    .eq("store_id", ctx.storeId);

  if (error) {
    console.error("Error updating fulfillment status:", error);
    return { success: false, error: error.message };
  }

  // Stage C: Record chronological event
  await logOrderEventSafely(supabase, {
    order_id: orderId,
    event_type: "fulfillment_status_updated",
    actor_type: "STAFF",
    actor_id: ctx.userId,
    message: `Fulfillment status changed from ${order.fulfillment_status} to ${fulfillmentStatus}`,
    metadata: { previous: order.fulfillment_status, current: fulfillmentStatus }
  });

  // Task 83: Dispatch orders.fulfilled event
  if (fulfillmentStatus === "fulfilled" || fulfillmentStatus === "shipped") {
    dispatchDomainEvent({
      storeId: ctx.storeId,
      topic: "orders.fulfilled",
      orderNumber: String(order.order_number),
      orderCode: order.order_code,
      customerName: order.customer_name,
      customerEmail: order.customer_email || undefined,
      customerPhone: order.customer_phone || undefined,
      totalPrice: Number(order.total_price),
      trackingNumber: trackingNumber || undefined,
      courierName: courierName || undefined,
    }).catch(() => {});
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

  // Stage D: Enforce permission for recording payment
  await enforcePermission(ctx.storeId, ctx.userId, "orders.manage_all_locations");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Stage C: Verify state transition
  const { data: order, error: fetchErr } = await supabase
    .from("orders")
    .select("payment_status, order_number, order_code, customer_name, customer_email, customer_phone, total_price")
    .eq("id", orderId)
    .eq("store_id", ctx.storeId)
    .single();

  if (fetchErr || !order) return { success: false, error: "Order not found" };

  if (order.payment_status === paymentStatus) {
    return { success: true };
  }

  const { error } = await supabase
    .from("orders")
    .update({ payment_status: paymentStatus })
    .eq("id", orderId)
    .eq("store_id", ctx.storeId);

  if (error) {
    console.error("Error updating payment status:", error);
    return { success: false, error: error.message };
  }

  // Stage C: Record chronological event
  await logOrderEventSafely(supabase, {
    order_id: orderId,
    event_type: "payment_status_updated",
    actor_type: "STAFF",
    actor_id: ctx.userId,
    message: `Payment status changed from ${order.payment_status} to ${paymentStatus}`,
    metadata: { previous: order.payment_status, current: paymentStatus }
  });

  // Task 83: Dispatch payments.confirmed event
  if (paymentStatus === "paid") {
    dispatchDomainEvent({
      storeId: ctx.storeId,
      topic: "payments.confirmed",
      orderNumber: String(order.order_number),
      orderCode: order.order_code,
      customerName: order.customer_name,
      customerEmail: order.customer_email || undefined,
      customerPhone: order.customer_phone || undefined,
      totalPrice: Number(order.total_price),
    }).catch(() => {});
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

  // Task 81: Enforce RBAC permission server-side
  await enforcePermission(ctx.storeId, ctx.userId, "orders.cancel");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Stage C: Verify state transition
  const { data: order, error: fetchErr } = await supabase
    .from("orders")
    .select("fulfillment_status, order_number, order_code, customer_name, customer_email, customer_phone, total_price")
    .eq("id", orderId)
    .eq("store_id", ctx.storeId)
    .single();

  if (fetchErr || !order) return { success: false, error: "Order not found" };

  if (order.fulfillment_status === "cancelled") {
    return { success: false, error: "Order is already cancelled" };
  }
  if (order.fulfillment_status === "shipped" || order.fulfillment_status === "delivered") {
    return { success: false, error: "Cannot cancel an order that has already been shipped or delivered" };
  }

  if (shouldRestock) {
    const { data: items } = await supabase
      .from("order_items")
      .select("product_id, quantity")
      .eq("order_id", orderId)
      .eq("store_id", ctx.storeId);

    if (items && items.length > 0) {
      const productIds = Array.from(new Set(items.map((it) => it.product_id).filter(Boolean)));
      if (productIds.length > 0) {
        const { data: products } = await supabase
          .from("products")
          .select("id, stock_tracking_enabled")
          .in("id", productIds)
          .eq("store_id", ctx.storeId);

        const trackingEnabledMap = new Map(
          products?.map((p) => [p.id, Boolean(p.stock_tracking_enabled)]) || []
        );

        const restockPayload = items
          .filter((item) => item.product_id && trackingEnabledMap.get(item.product_id))
          .map((item) => ({
            product_id: item.product_id,
            quantity: item.quantity,
          }));

        for (const item of restockPayload) {
          await adjustProductStockAtomic(supabase, item.product_id, item.quantity);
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

  // Stage C: Record chronological event
  await logOrderEventSafely(supabase, {
    order_id: orderId,
    event_type: "order_cancelled",
    actor_type: "STAFF",
    actor_id: ctx.userId,
    message: `Order cancelled by staff. Restock requested: ${shouldRestock}`,
    metadata: { restocked: shouldRestock }
  });

  // Task 83: Dispatch orders.cancelled event
  dispatchDomainEvent({
    storeId: ctx.storeId,
    topic: "orders.cancelled",
    orderNumber: String(order.order_number),
    orderCode: order.order_code,
    customerName: order.customer_name,
    customerEmail: order.customer_email || undefined,
    customerPhone: order.customer_phone || undefined,
    totalPrice: Number(order.total_price),
  }).catch(() => {});

  revalidatePath("/dashboard/orders");
  revalidatePath(`/dashboard/orders/${orderId}`);
  return { success: true };
}

export async function updateAdminNotes(orderId: string, notes: string) {
  const ctx = await getCurrentStoreContext();
  if (!ctx) throw new Error("Unauthorized");

  // Stage D: Enforce permission for editing admin notes
  await enforcePermission(ctx.storeId, ctx.userId, "orders.manage_all_locations");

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

export async function dispatchOrderWithCourier(
  orderId: string,
  provider: CourierProvider = "trax",
  customTrackingNumber?: string
) {
  const ctx = await getCurrentStoreContext();
  if (!ctx) throw new Error("Unauthorized");

  // Task 81: Enforce RBAC permission server-side
  await enforcePermission(ctx.storeId, ctx.userId, "orders.fulfill_orders");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Fetch full order data for booking
  const { data: order, error: fetchErr } = await supabase
    .from("orders")
    .select("*, stores(name)")
    .eq("id", orderId)
    .eq("store_id", ctx.storeId)
    .single();

  if (fetchErr || !order) {
    return { success: false, error: "Order not found" };
  }

  let trackingNumber = customTrackingNumber?.trim() || "";
  let courierBookingId = "";
  let trackingUrl = "";

  if (trackingNumber) {
    trackingUrl = CourierLogisticsService.getTrackingUrl(provider, trackingNumber);
  } else {
    // Automated 1-Click Airway Bill booking
    const bookingRes = await CourierLogisticsService.bookShipment({
      orderId: order.id,
      orderCode: order.order_code || String(order.order_number),
      customerName: order.customer_name,
      customerPhone: order.customer_phone,
      shippingAddress: order.shipping_address,
      city: order.city,
      codAmount: Number(order.total_price),
      provider,
    });

    if (!bookingRes.success) {
      return { success: false, error: bookingRes.error || "Courier booking failed" };
    }

    trackingNumber = bookingRes.trackingNumber;
    courierBookingId = bookingRes.courierBookingId || "";
    trackingUrl = bookingRes.trackingUrl;
  }

  const { error: updateErr } = await supabase
    .from("orders")
    .update({
      fulfillment_status: "shipped",
      courier_name: provider.toUpperCase(),
      tracking_number: trackingNumber,
      courier_booking_id: courierBookingId || null,
    })
    .eq("id", orderId)
    .eq("store_id", ctx.storeId);

  if (updateErr) {
    return { success: false, error: updateErr.message };
  }

  // Stage C: Record chronological event
  await logOrderEventSafely(supabase, {
    order_id: orderId,
    event_type: "fulfillment_status_updated",
    actor_type: "STAFF",
    actor_id: ctx.userId,
    message: `Order shipped via ${provider.toUpperCase()} with tracking number ${trackingNumber}`,
    metadata: { previous: order.fulfillment_status, current: "shipped", trackingNumber, provider }
  });

  // Task 83: Dispatch orders.fulfilled event
  dispatchDomainEvent({
    storeId: ctx.storeId,
    topic: "orders.fulfilled",
    orderNumber: String(order.order_number),
    orderCode: order.order_code,
    customerName: order.customer_name,
    customerEmail: order.customer_email || undefined,
    customerPhone: order.customer_phone || undefined,
    totalPrice: Number(order.total_price),
    trackingNumber: trackingNumber,
    courierName: provider.toUpperCase(),
    trackingUrl: trackingUrl,
  }).catch(() => {});

  const storeName = order.stores?.name || "Axes Hub Store";
  const whatsappUrl = CourierLogisticsService.generateDispatchedWhatsAppUrl({
    customerName: order.customer_name,
    customerPhone: order.customer_phone,
    orderCode: order.order_code || String(order.order_number),
    storeName,
    courierName: provider.toUpperCase(),
    trackingNumber,
    totalAmount: Number(order.total_price),
  });

  revalidatePath("/dashboard/orders");
  revalidatePath(`/dashboard/orders/${orderId}`);

  return {
    success: true,
    trackingNumber,
    trackingUrl,
    whatsappUrl,
    courierName: provider.toUpperCase(),
  };
}
