import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { CourierLogisticsService } from "@/lib/couriers/courier-service";
import type { CourierProvider } from "@/lib/couriers/types";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  props: { params: Promise<{ id: string }> }
) {
  const { id: orderId } = await props.params;

  let body: any = {};
  try {
    body = await req.json();
  } catch {
    // Body is optional; defaults to trax auto-booking
  }

  const provider: CourierProvider = (body.provider as CourierProvider) || "trax";
  const customTrackingNumber = body.trackingNumber ? String(body.trackingNumber).trim() : undefined;

  const supabase = createAdminClient();

  // Fetch target order
  const { data: order, error: fetchErr } = await supabase
    .from("orders")
    .select("*, stores(name)")
    .eq("id", orderId)
    .single();

  if (fetchErr || !order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  let trackingNumber = customTrackingNumber || "";
  let courierBookingId = "";
  let trackingUrl = "";

  if (trackingNumber) {
    trackingUrl = CourierLogisticsService.getTrackingUrl(provider, trackingNumber);
  } else {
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
      return NextResponse.json({ error: bookingRes.error || "Courier booking failed" }, { status: 500 });
    }

    trackingNumber = bookingRes.trackingNumber;
    courierBookingId = bookingRes.courierBookingId || "";
    trackingUrl = bookingRes.trackingUrl;
  }

  // Update order in Supabase
  const { error: updateErr } = await supabase
    .from("orders")
    .update({
      fulfillment_status: "shipped",
      courier_name: provider.toUpperCase(),
      tracking_number: trackingNumber,
      courier_booking_id: courierBookingId || null,
    })
    .eq("id", orderId);

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 });
  }

  const storeName = order.stores?.name || "ZedHub Store";
  const whatsappUrl = CourierLogisticsService.generateDispatchedWhatsAppUrl({
    customerName: order.customer_name,
    customerPhone: order.customer_phone,
    orderCode: order.order_code || String(order.order_number),
    storeName,
    courierName: provider.toUpperCase(),
    trackingNumber,
    totalAmount: Number(order.total_price),
  });

  return NextResponse.json({
    success: true,
    orderId,
    trackingNumber,
    trackingUrl,
    whatsappUrl,
    courierName: provider.toUpperCase(),
    spokenConfirmation: `Order ${order.order_code || order.order_number} has been dispatched with ${provider.toUpperCase()}. Tracking ID is ${trackingNumber}.`,
  });
}
