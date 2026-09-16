"use client";

import { useState } from "react";
import { CURRENCY_SYMBOL } from "@/lib/constants";
import Link from "next/link";
import Image from "next/image";
import { updateFulfillmentStatus, updatePaymentStatus, cancelAndRestockOrder } from "../actions";
import { useRouter } from "next/navigation";

interface OrderDetailProps {
  order: any;
  items: any[];
  storeName: string;
  storeWhatsapp: string | null;
}

export function OrderDetailView({ order, items, storeName }: OrderDetailProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [courierName, setCourierName] = useState(order.courier_name || "Trax");
  const [trackingNumber, setTrackingNumber] = useState(order.tracking_number || "");
  const [showShipModal, setShowShipModal] = useState(false);

  // Format clean customer phone for WhatsApp (e.g. 0321... -> 92321...)
  function cleanPhone(phone: string) {
    let p = phone.replace(/[^0-9]/g, "");
    if (p.startsWith("0")) {
      p = "92" + p.slice(1);
    }
    return p;
  }

  // 1-Click WhatsApp customer message
  function getWhatsAppUrl() {
    const phone = cleanPhone(order.customer_phone);
    let msg = `Hi ${order.customer_name}! Thank you for ordering from ${storeName}.

`;
    msg += `*Order Code:* ${order.order_code || "#" + order.order_number}
`;
    msg += `*Items:* ${items.map((it) => `${it.quantity}x ${it.product_name}`).join(", ")}
`;
    msg += `*Total Amount:* ${CURRENCY_SYMBOL} ${Number(order.total_price).toLocaleString()} (${order.payment_method.toUpperCase()})

`;

    if (order.fulfillment_status === "shipped" && order.tracking_number) {
      msg += `🚚 Your parcel has been dispatched via *${order.courier_name || "Courier"}*!
`;
      msg += `Tracking Number: *${order.tracking_number}*
`;
    } else {
      msg += `We are preparing your parcel for delivery. We will update you once dispatched!`;
    }

    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  }

  async function handleMarkShipped(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    await updateFulfillmentStatus(order.id, "shipped", courierName, trackingNumber);
    setShowShipModal(false);
    setLoading(false);
    router.refresh();
  }

  async function handleMarkDelivered() {
    if (!confirm("Mark this order as delivered to customer?")) return;
    setLoading(true);
    await updateFulfillmentStatus(order.id, "delivered");
    setLoading(false);
    router.refresh();
  }

  async function handleTogglePayment() {
    const nextStatus = order.payment_status === "paid" ? "unpaid" : "paid";
    setLoading(true);
    await updatePaymentStatus(order.id, nextStatus);
    setLoading(false);
    router.refresh();
  }

  async function handleCancelOrder() {
    const confirmCancel = confirm(
      "Are you sure you want to cancel this order? Items will automatically be returned back into product stock."
    );
    if (!confirmCancel) return;
    setLoading(true);
    await cancelAndRestockOrder(order.id, true);
    setLoading(false);
    router.refresh();
  }

  function handlePrint() {
    window.print();
  }

  return (
    <div className="space-y-6">
      {/* Top Bar with Back Link and Quick Print */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/orders"
            className="inline-flex items-center gap-1.5 rounded-lg border border-input bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
          >
            ← Back to All Orders
          </Link>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Order {order.order_code || `#${order.order_number}`}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-lg border border-input bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
          >
            🖨️ Print Courier Slip
          </button>
          <a
            href={getWhatsAppUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors shadow-sm"
          >
            💬 Message Customer on WhatsApp
          </a>
        </div>
      </div>

      {/* Main Grid: Left is Order Items & Actions, Right is Customer Info */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: 2 Spans */}
        <div className="lg:col-span-2 space-y-6">
          {/* Order Status Action Banner */}
          <div className="rounded-xl border border-border bg-card p-5 space-y-4 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
              <div>
                <div className="text-xs font-semibold uppercase text-muted-foreground">Order Status</div>
                <div className="flex items-center gap-2 mt-1">
                  {order.fulfillment_status === "unfulfilled" && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-500">
                      🟡 Needs Packing & Dispatch
                    </span>
                  )}
                  {order.fulfillment_status === "shipped" && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-blue-500/15 px-2.5 py-1 text-xs font-bold text-blue-500">
                      🚚 Dispatched ({order.courier_name || "Courier"} - {order.tracking_number || "No Tracking"})
                    </span>
                  )}
                  {order.fulfillment_status === "delivered" && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-500">
                      ✅ Delivered & Completed
                    </span>
                  )}
                  {order.fulfillment_status === "cancelled" && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/15 px-2.5 py-1 text-xs font-bold text-rose-500">
                      ❌ Order Cancelled (Items Restocked)
                    </span>
                  )}

                  {order.payment_status === "paid" ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-500">
                      💵 Cash Paid
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-md bg-zinc-500/15 px-2.5 py-1 text-xs font-bold text-zinc-400">
                      💵 COD Unpaid
                    </span>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                {order.fulfillment_status === "unfulfilled" && (
                  <button
                    disabled={loading}
                    onClick={() => setShowShipModal(true)}
                    className="rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90 transition-colors shadow-sm"
                  >
                    🚚 Mark as Shipped with Courier
                  </button>
                )}

                {order.fulfillment_status === "shipped" && (
                  <button
                    disabled={loading}
                    onClick={handleMarkDelivered}
                    className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition-colors shadow-sm"
                  >
                    ✅ Mark as Delivered
                  </button>
                )}

                <button
                  disabled={loading}
                  onClick={handleTogglePayment}
                  className="rounded-lg border border-input bg-background px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
                >
                  {order.payment_status === "paid" ? "Mark as Unpaid" : "💵 Cash Received (Mark Paid)"}
                </button>
              </div>
            </div>

            {/* Courier Dispatch Modal / Expandable Form */}
            {showShipModal && (
              <form onSubmit={handleMarkShipped} className="rounded-lg border border-blue-500/20 bg-blue-500/5 p-4 space-y-3">
                <div className="text-xs font-bold text-foreground">Enter Courier Details:</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-muted-foreground block mb-1">Courier Service</label>
                    <select
                      value={courierName}
                      onChange={(e) => setCourierName(e.target.value)}
                      className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground focus:outline-none"
                    >
                      <option value="Trax">Trax Logistics</option>
                      <option value="TCS">TCS Express</option>
                      <option value="Leopard">Leopard Courier</option>
                      <option value="M&P">M&P Courier</option>
                      <option value="DHL">DHL Express</option>
                      <option value="Rider">Rider Delivery</option>
                      <option value="Self Delivery">Self / Hand Delivery</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-muted-foreground block mb-1">Tracking ID / CN Number</label>
                    <input
                      type="text"
                      value={trackingNumber}
                      onChange={(e) => setTrackingNumber(e.target.value)}
                      placeholder="e.g. TRX-982341"
                      className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground focus:outline-none"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowShipModal(false)}
                    className="px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="rounded-md bg-blue-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-blue-700 transition-colors"
                  >
                    Confirm Shipment
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Items Purchased Card */}
          <div className="rounded-xl border border-border bg-card p-5 space-y-4">
            <h2 className="text-sm font-bold text-foreground uppercase tracking-wider">
              Items in this Order ({items.length})
            </h2>

            <div className="divide-y divide-border">
              {items.map((it) => (
                <div key={it.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="relative w-12 h-14 rounded bg-muted/50 border border-border overflow-hidden flex-shrink-0">
                      {it.image_url ? (
                        <Image
                          src={it.image_url}
                          alt={it.product_name}
                          fill
                          className="object-contain p-1"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-muted-foreground">
                          📦
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-foreground">{it.product_name}</div>
                      {it.variant_name && (
                        <div className="text-[11px] text-muted-foreground">Option: {it.variant_name}</div>
                      )}
                      <div className="text-[11px] text-muted-foreground mt-0.5">
                        {CURRENCY_SYMBOL} {Number(it.price).toLocaleString()} × {it.quantity}
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-xs font-bold text-foreground">
                      {CURRENCY_SYMBOL} {Number(it.line_total || it.price * it.quantity).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Financial Summary */}
            <div className="border-t border-border pt-3 space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span>{CURRENCY_SYMBOL} {Number(order.subtotal || order.total_price).toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Shipping / Courier Fee</span>
                <span>{order.shipping_fee > 0 ? `${CURRENCY_SYMBOL} ${order.shipping_fee}` : "FREE"}</span>
              </div>
              <div className="flex items-center justify-between text-sm font-bold text-foreground pt-2 border-t border-border">
                <span>Total Amount to Collect</span>
                <span className="text-primary">{CURRENCY_SYMBOL} {Number(order.total_price).toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Cancel Order Action (if not cancelled yet) */}
          {order.fulfillment_status !== "cancelled" && (
            <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 flex items-center justify-between print:hidden">
              <div>
                <div className="text-xs font-bold text-destructive">Cancel this Order?</div>
                <div className="text-[11px] text-muted-foreground">
                  This will mark the order as cancelled and put all items back in stock.
                </div>
              </div>
              <button
                onClick={handleCancelOrder}
                disabled={loading}
                className="rounded-lg border border-destructive/30 bg-background px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive hover:text-destructive-foreground transition-colors"
              >
                Cancel & Restock Items
              </button>
            </div>
          )}
        </div>

        {/* Right Column: Customer & Delivery Info */}
        <div className="space-y-6">
          {/* Customer Card */}
          <div className="rounded-xl border border-border bg-card p-5 space-y-4">
            <h2 className="text-sm font-bold text-foreground uppercase tracking-wider">
              Customer Details
            </h2>

            <div className="space-y-3 text-xs">
              <div>
                <div className="text-muted-foreground text-[11px]">Customer Name</div>
                <div className="text-sm font-bold text-foreground mt-0.5">{order.customer_name}</div>
              </div>

              <div>
                <div className="text-muted-foreground text-[11px]">Phone Number</div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="font-semibold text-foreground text-sm">{order.customer_phone}</span>
                  <a
                    href={`tel:${order.customer_phone}`}
                    className="text-[11px] text-primary hover:underline"
                  >
                    📞 Call
                  </a>
                </div>
              </div>

              {order.customer_email && (
                <div>
                  <div className="text-muted-foreground text-[11px]">Email</div>
                  <div className="font-medium text-foreground">{order.customer_email}</div>
                </div>
              )}

              <div className="border-t border-border pt-3">
                <div className="text-muted-foreground text-[11px]">Delivery Address</div>
                <div className="font-semibold text-foreground mt-0.5 leading-relaxed">
                  {order.shipping_address}
                </div>
                <div className="font-bold text-foreground mt-1">
                  {order.city} {order.province ? `, ${order.province}` : ""}
                </div>
              </div>

              {order.order_notes && (
                <div className="rounded-lg bg-muted/60 p-2.5 text-[11px] text-muted-foreground">
                  <span className="font-bold text-foreground block mb-0.5">Customer Note:</span>
                  "{order.order_notes}"
                </div>
              )}

              <div className="border-t border-border pt-3">
                <div className="text-muted-foreground text-[11px]">Payment Method</div>
                <div className="font-bold uppercase text-foreground mt-0.5">
                  {order.payment_method === "cod" ? "Cash on Delivery (COD)" : order.payment_method}
                </div>
              </div>
            </div>
          </div>

          {/* Printable Courier Packing Label Card (Appears formatted when printing) */}
          <div className="hidden print:block border-2 border-black p-4 text-black bg-white rounded-lg">
            <div className="text-center border-b-2 border-black pb-2 mb-3">
              <h2 className="text-xl font-bold uppercase">{storeName}</h2>
              <div className="text-xs">PARCEL PACKING SLIP & COURIER DISPATCH</div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs mb-3">
              <div>
                <strong>Order:</strong> {order.order_code || `#${order.order_number}`}<br />
                <strong>Date:</strong> {new Date(order.created_at).toLocaleDateString()}<br />
                <strong>Payment:</strong> {order.payment_method.toUpperCase()} ({order.payment_status.toUpperCase()})
              </div>
              <div className="text-right">
                <strong>Total Amount:</strong><br />
                <span className="text-base font-bold">{CURRENCY_SYMBOL} {Number(order.total_price).toLocaleString()}</span>
              </div>
            </div>
            <div className="border-t border-b border-black py-2 mb-3 text-xs">
              <strong>DELIVERY TO:</strong><br />
              <div className="text-sm font-bold">{order.customer_name}</div>
              <div>{order.customer_phone}</div>
              <div className="mt-1">{order.shipping_address}, {order.city}</div>
            </div>
            <div className="text-xs">
              <strong>ITEMS:</strong>
              {items.map((it) => (
                <div key={it.id} className="flex justify-between py-0.5">
                  <span>{it.quantity}x {it.product_name} {it.variant_name ? `(${it.variant_name})` : ""}</span>
                  <span>{CURRENCY_SYMBOL} {it.line_total}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
