import { NextResponse } from "next/server";
import { resolveMobileStoreContext } from "@/lib/mobile/auth";
import { enforcePermission } from "@/lib/settings/rbac";
import { CourierLogisticsService } from "@/lib/couriers/courier-service";
import { adjustProductStockAtomic } from "@/lib/inventory";
import { dispatchDomainEvent } from "@/lib/events/domain-events";
import type { CourierProvider } from "@/lib/couriers/types";

export const dynamic = "force-dynamic";

export async function GET(req: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { id } = await props.params;

    const [orderRes, itemsRes, notesRes] = await Promise.all([
      ctx.client.from("orders").select("*").eq("id", id).eq("store_id", ctx.storeId).maybeSingle(),
      ctx.client.from("order_items").select("*").eq("order_id", id).eq("store_id", ctx.storeId),
      ctx.client
        .from("order_notes")
        .select("id, author, note, created_at")
        .eq("order_id", id)
        .order("created_at", { ascending: false }),
    ]);

    if (orderRes.error || !orderRes.data) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const events = (notesRes.data || []).map((n: any) => ({
      id: n.id,
      event_type: n.author || "order_note",
      message: n.note,
      created_at: n.created_at,
    }));

    return NextResponse.json({
      order: orderRes.data,
      items: itemsRes.data || [],
      events,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed loading order" }, { status: 500 });
  }
}

export async function PATCH(req: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { id } = await props.params;
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const { data: order } = await ctx.client
      .from("orders")
      .select("*")
      .eq("id", id)
      .eq("store_id", ctx.storeId)
      .maybeSingle();

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (body.action === "cancel") {
      await enforcePermission(ctx.storeId, ctx.userId, "orders.cancel");
      if (order.fulfillment_status === "cancelled") {
        return NextResponse.json({ error: "Order is already cancelled" }, { status: 400 });
      }
      if (order.fulfillment_status === "shipped" || order.fulfillment_status === "delivered") {
        return NextResponse.json(
          { error: "Cannot cancel an order that has already been shipped or delivered" },
          { status: 400 }
        );
      }

      if (body.restock !== false) {
        const { data: items } = await ctx.client
          .from("order_items")
          .select("product_id, quantity")
          .eq("order_id", id)
          .eq("store_id", ctx.storeId);
        for (const it of items || []) {
          if (it.product_id) {
            await adjustProductStockAtomic(ctx.client, it.product_id, it.quantity);
          }
        }
      }

      const { error: updErr } = await ctx.client
        .from("orders")
        .update({ fulfillment_status: "cancelled" })
        .eq("id", id)
        .eq("store_id", ctx.storeId);
      if (updErr) return NextResponse.json({ error: updErr.message }, { status: 500 });

      await ctx.client.from("order_notes").insert({
        order_id: id,
        store_id: ctx.storeId,
        author: ctx.userEmail || "Staff",
        note: "Order cancelled via mobile app.",
        is_customer_note: false,
      });

      return NextResponse.json({ success: true });
    }

    if (body.action === "dispatch") {
      await enforcePermission(ctx.storeId, ctx.userId, "orders.fulfill_orders");
      const provider = (body.provider || "trax") as CourierProvider;
      const manualTracking = body.trackingNumber ? String(body.trackingNumber).trim() : undefined;

      const booking = await CourierLogisticsService.bookShipment({
        orderId: order.id,
        orderCode: order.order_code || String(order.order_number),
        customerName: order.customer_name,
        customerPhone: order.customer_phone,
        shippingAddress: order.shipping_address,
        city: order.city,
        codAmount: Number(order.total_price),
        provider,
        manualTrackingNumber: manualTracking,
      });

      if (!booking.success) {
        return NextResponse.json(
          { error: booking.error || booking.message || "Courier booking failed" },
          { status: 422 }
        );
      }

      const { error: updErr } = await ctx.client
        .from("orders")
        .update({
          fulfillment_status: "shipped",
          courier_name: provider.toUpperCase(),
          tracking_number: booking.trackingNumber,
          courier_booking_id: booking.courierBookingId || null,
        })
        .eq("id", id)
        .eq("store_id", ctx.storeId);
      if (updErr) return NextResponse.json({ error: updErr.message }, { status: 500 });

      await ctx.client.from("order_notes").insert({
        order_id: id,
        store_id: ctx.storeId,
        author: ctx.userEmail || "Staff",
        note: `Dispatched via ${provider.toUpperCase()} (${booking.trackingNumber})`,
        is_customer_note: false,
      });

      dispatchDomainEvent({
        storeId: ctx.storeId,
        topic: "orders.fulfilled",
        orderNumber: String(order.order_number),
        orderCode: order.order_code,
        customerName: order.customer_name,
        customerEmail: order.customer_email || undefined,
        customerPhone: order.customer_phone || undefined,
        totalPrice: Number(order.total_price),
        trackingNumber: booking.trackingNumber,
        courierName: provider.toUpperCase(),
      }).catch(() => {});

      return NextResponse.json({
        success: true,
        trackingNumber: booking.trackingNumber,
        trackingUrl: booking.trackingUrl,
      });
    }

    const updates: Record<string, any> = {};
    if (body.fulfillment_status) {
      await enforcePermission(ctx.storeId, ctx.userId, "orders.fulfill_orders");
      if (order.fulfillment_status === "cancelled") {
        return NextResponse.json({ error: "Cannot modify a cancelled order" }, { status: 400 });
      }
      updates.fulfillment_status = body.fulfillment_status;
    }
    if (body.payment_status) {
      await enforcePermission(ctx.storeId, ctx.userId, "orders.manage_all_locations");
      updates.payment_status = body.payment_status;
    }
    if (body.admin_notes !== undefined) {
      await enforcePermission(ctx.storeId, ctx.userId, "orders.manage_all_locations");
      updates.admin_notes = String(body.admin_notes).trim() || null;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No valid updates provided" }, { status: 400 });
    }

    const { error: updErr } = await ctx.client
      .from("orders")
      .update(updates)
      .eq("id", id)
      .eq("store_id", ctx.storeId);

    if (updErr) return NextResponse.json({ error: updErr.message }, { status: 500 });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    const status = String(err?.message || "").toLowerCase().includes("access denied") ? 403 : 500;
    return NextResponse.json({ error: err?.message || "Order update failed" }, { status });
  }
}
