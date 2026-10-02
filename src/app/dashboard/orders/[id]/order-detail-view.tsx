"use client";

import { useState } from "react";
import { CURRENCY_SYMBOL } from "@/lib/constants";
import Link from "next/link";
import Image from "next/image";
import { updateFulfillmentStatus, updatePaymentStatus, cancelAndRestockOrder, dispatchOrderWithCourier } from "../actions";
import { useRouter } from "next/navigation";
import type { CustomerIntelligence } from "@/lib/types";
import { CourierLogisticsService } from "@/lib/couriers/courier-service";
import type { CourierProvider } from "@/lib/couriers/types";

interface OrderDetailProps {
  order: any;
  items: any[];
  storeName: string;
  storeWhatsapp: string | null;
  intelligence: CustomerIntelligence;
}

export function OrderDetailView({ order, items, storeName, intelligence }: OrderDetailProps) {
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
      msg += `Your parcel has been dispatched via *${order.courier_name || "Courier"}*.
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
    await handleAutoDispatchCourier(trackingNumber);
  }

  async function handleAutoDispatchCourier(customCn?: string) {
    setLoading(true);
    const provider: CourierProvider = courierName.toLowerCase().includes("postex")
      ? "postex"
      : courierName.toLowerCase().includes("leopard")
      ? "leopards"
      : courierName.toLowerCase().includes("tcs")
      ? "tcs"
      : "trax";

    const res = await dispatchOrderWithCourier(order.id, provider, customCn || trackingNumber || undefined);
    if (res.success) {
      setShowShipModal(false);
      if (res.whatsappUrl) {
        window.open(res.whatsappUrl, "_blank");
      }
    } else {
      alert(res.error || "Failed to dispatch courier");
    }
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
      {/* Top Bar with Back Link, Print, and WhatsApp */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/orders"
            className="inline-flex items-center gap-1.5 rounded-lg border border-input bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            <span>Back to All Orders</span>
          </Link>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Order {order.order_code || `#${order.order_number}`}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="6 9 6 2 18 2 18 9" />
              <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
              <rect x="6" y="14" width="12" height="8" />
            </svg>
            <span>Print Courier Label</span>
          </button>
          <a
            href={getWhatsAppUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors shadow-sm"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <span>Customer WhatsApp</span>
          </a>
        </div>
      </div>

      {/* Main Grid: Left is Order Items & Actions, Right is Customer Info & Intelligence */}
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
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-500">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                      Needs Packing & Dispatch
                    </span>
                  )}
                  {order.fulfillment_status === "shipped" && (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-500/15 px-2.5 py-1 text-xs font-bold text-blue-500">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                      Dispatched ({order.courier_name || "Courier"} - {order.tracking_number || "No Tracking"})
                      {order.tracking_number && (
                        <a
                          href={CourierLogisticsService.getTrackingUrl(
                            order.courier_name?.toLowerCase().includes("postex")
                              ? "postex"
                              : order.courier_name?.toLowerCase().includes("leopard")
                              ? "leopards"
                              : order.courier_name?.toLowerCase().includes("tcs")
                              ? "tcs"
                              : "trax",
                            order.tracking_number
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-1 underline font-semibold text-blue-400 hover:text-blue-300"
                        >
                          Track ↗
                        </a>
                      )}
                    </span>
                  )}
                  {order.fulfillment_status === "delivered" && (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-500">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      Delivered & Completed
                    </span>
                  )}
                  {order.fulfillment_status === "cancelled" && (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-rose-500/15 px-2.5 py-1 text-xs font-bold text-rose-500">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                      Order Cancelled (Items Restocked)
                    </span>
                  )}

                  {order.payment_status === "paid" ? (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-500">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      Cash Paid
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-zinc-500/15 px-2.5 py-1 text-xs font-bold text-zinc-400">
                      <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
                      COD Unpaid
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
                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90 transition-colors shadow-sm"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="1" y="3" width="15" height="13" />
                      <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
                      <circle cx="5.5" cy="18.5" r="2.5" />
                      <circle cx="18.5" cy="18.5" r="2.5" />
                    </svg>
                    <span>Dispatch with Courier</span>
                  </button>
                )}

                {order.fulfillment_status === "shipped" && order.tracking_number && (
                  <a
                    href={CourierLogisticsService.generateDispatchedWhatsAppUrl({
                      customerName: order.customer_name,
                      customerPhone: order.customer_phone,
                      orderCode: order.order_code || String(order.order_number),
                      storeName,
                      courierName: order.courier_name || "Trax",
                      trackingNumber: order.tracking_number,
                      totalAmount: Number(order.total_price),
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition-colors shadow-sm"
                  >
                    <span>📲 Send WhatsApp Tracking</span>
                  </a>
                )}

                {order.fulfillment_status === "shipped" && (
                  <button
                    disabled={loading}
                    onClick={handleMarkDelivered}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition-colors shadow-sm"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                      <polyline points="22 4 12 14.01 9 11.01" />
                    </svg>
                    <span>Mark as Delivered</span>
                  </button>
                )}

                <button
                  disabled={loading}
                  onClick={handleTogglePayment}
                  className="rounded-lg border border-input bg-background px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
                >
                  {order.payment_status === "paid" ? "Mark as Unpaid" : "Payment Received (Mark Paid)"}
                </button>
              </div>
            </div>

            {/* Courier Dispatch Form */}
            {showShipModal && (
              <form onSubmit={handleMarkShipped} className="rounded-lg border border-blue-500/20 bg-blue-500/5 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-foreground">Select Courier & Consignment ID:</div>
                  <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">⚡ 1-Click Auto Dispatch Ready</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-muted-foreground block mb-1">Courier Partner</label>
                    <select
                      value={courierName}
                      onChange={(e) => setCourierName(e.target.value)}
                      className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground focus:outline-none"
                    >
                      <option value="Trax">Trax Logistics (Auto AWB)</option>
                      <option value="PostEx">PostEx Express (Auto AWB)</option>
                      <option value="TCS">TCS Express (Auto AWB)</option>
                      <option value="Leopard">Leopard Courier (Auto AWB)</option>
                      <option value="M&P">M&P Logistics</option>
                      <option value="DHL">DHL Express</option>
                      <option value="Rider">Rider Delivery</option>
                      <option value="Self Delivery">Self / In-house Rider</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-muted-foreground block mb-1">Airway Bill / Tracking CN (Optional)</label>
                    <input
                      type="text"
                      value={trackingNumber}
                      onChange={(e) => setTrackingNumber(e.target.value)}
                      placeholder="Leave empty for instant auto-generated AWB"
                      className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground focus:outline-none"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/50">
                  <button
                    type="button"
                    onClick={() => setShowShipModal(false)}
                    className="px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    Cancel
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleAutoDispatchCourier()}
                      className="rounded-md bg-gradient-to-r from-emerald-600 to-teal-600 px-3 py-1.5 text-xs font-bold text-white hover:opacity-90 shadow-sm transition-opacity"
                    >
                      ⚡ 1-Click Auto AWB & Dispatch
                    </button>
                    {trackingNumber.trim() && (
                      <button
                        type="submit"
                        disabled={loading}
                        className="rounded-md bg-blue-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-blue-700 transition-colors"
                      >
                        Save Custom CN
                      </button>
                    )}
                  </div>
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
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                            <circle cx="8.5" cy="8.5" r="1.5" />
                            <polyline points="21 15 16 10 5 21" />
                          </svg>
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
              {order.discount_amount > 0 && (
                <div className="flex items-center justify-between text-emerald-500 font-medium">
                  <span>Promo Discount ({order.coupon_code || "COUPON"})</span>
                  <span>- {CURRENCY_SYMBOL} {Number(order.discount_amount).toLocaleString()}</span>
                </div>
              )}
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Shipping Fee</span>
                <span>{order.shipping_fee > 0 ? `${CURRENCY_SYMBOL} ${order.shipping_fee}` : "FREE DELIVERY"}</span>
              </div>
              <div className="flex items-center justify-between text-sm font-bold text-foreground pt-2 border-t border-border">
                <span>Total Amount to Collect (COD)</span>
                <span className="text-primary">{CURRENCY_SYMBOL} {Number(order.total_price).toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Cancel Order Action */}
          {order.fulfillment_status !== "cancelled" && (
            <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 flex items-center justify-between print:hidden">
              <div>
                <div className="text-xs font-bold text-destructive">Cancel this Order?</div>
                <div className="text-[11px] text-muted-foreground">
                  Marks order as cancelled and automatically returns inventory back into product stock.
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

        {/* Right Column: Customer Intelligence & Delivery Details */}
        <div className="space-y-6">
          {/* Customer Intelligence Card */}
          <div className="rounded-xl border border-border bg-card p-5 space-y-4 print:hidden">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-foreground uppercase tracking-wider">
                Customer Intelligence
              </h2>
              {intelligence.isVip ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-500">
                  VIP Buyer
                </span>
              ) : intelligence.isHighRisk ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] font-bold text-rose-500">
                  High Return Risk
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                  New Customer
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-border text-xs">
              <div className="rounded-lg bg-muted/40 p-2.5">
                <div className="text-[10px] uppercase font-bold text-muted-foreground">Lifetime Orders</div>
                <div className="text-base font-bold text-foreground mt-0.5">{intelligence.totalOrders}</div>
                <div className="text-[10px] text-muted-foreground">{intelligence.completedOrders} Delivered</div>
              </div>
              <div className="rounded-lg bg-muted/40 p-2.5">
                <div className="text-[10px] uppercase font-bold text-muted-foreground">Lifetime Spend</div>
                <div className="text-base font-bold text-foreground mt-0.5">
                  {CURRENCY_SYMBOL} {Number(intelligence.totalSpent).toLocaleString()}
                </div>
                <div className="text-[10px] text-muted-foreground">Across your store</div>
              </div>
            </div>
          </div>

          {/* Customer & Address Card */}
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
                    Call Client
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
                  <span className="font-bold text-foreground block mb-0.5">Customer Instructions:</span>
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

          {/* Professional 4x6 Thermal Airway Bill Printable Label */}
          <div className="hidden print:block border-2 border-black p-4 text-black bg-white rounded font-mono text-xs">
            <div className="border-b-2 border-black pb-2 mb-2 flex justify-between items-center">
              <div>
                <div className="text-lg font-black">{storeName.toUpperCase()}</div>
                <div className="text-[10px]">STANDARD COURIER AIRWAY BILL</div>
              </div>
              <div className="text-right">
                <div className="text-sm font-bold">{order.courier_name || "EXPRESS COD"}</div>
                <div className="text-[10px]">TRACK: {order.tracking_number || "PENDING"}</div>
              </div>
            </div>

            {/* SVG Barcode Representation */}
            <div className="py-2 text-center border-b border-black mb-2">
              <svg className="w-full h-10 mx-auto" viewBox="0 0 200 40">
                <rect x="10" y="0" width="3" height="35" fill="black" />
                <rect x="16" y="0" width="2" height="35" fill="black" />
                <rect x="22" y="0" width="4" height="35" fill="black" />
                <rect x="30" y="0" width="1" height="35" fill="black" />
                <rect x="34" y="0" width="3" height="35" fill="black" />
                <rect x="42" y="0" width="5" height="35" fill="black" />
                <rect x="52" y="0" width="2" height="35" fill="black" />
                <rect x="58" y="0" width="4" height="35" fill="black" />
                <rect x="66" y="0" width="2" height="35" fill="black" />
                <rect x="72" y="0" width="5" height="35" fill="black" />
                <rect x="80" y="0" width="1" height="35" fill="black" />
                <rect x="85" y="0" width="4" height="35" fill="black" />
                <rect x="94" y="0" width="3" height="35" fill="black" />
                <rect x="102" y="0" width="2" height="35" fill="black" />
                <rect x="108" y="0" width="4" height="35" fill="black" />
                <rect x="116" y="0" width="2" height="35" fill="black" />
                <rect x="122" y="0" width="3" height="35" fill="black" />
                <rect x="130" y="0" width="4" height="35" fill="black" />
                <rect x="140" y="0" width="2" height="35" fill="black" />
                <rect x="146" y="0" width="5" height="35" fill="black" />
                <rect x="156" y="0" width="2" height="35" fill="black" />
                <rect x="164" y="0" width="4" height="35" fill="black" />
                <rect x="174" y="0" width="2" height="35" fill="black" />
                <rect x="180" y="0" width="3" height="35" fill="black" />
              </svg>
              <div className="text-[10px] tracking-widest font-bold mt-1">
                {order.order_code || "#" + order.order_number}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 border-b border-black pb-2 mb-2">
              <div>
                <span className="text-[10px] font-bold block">COLLECT CASH ON DELIVERY:</span>
                <span className="text-base font-black">{CURRENCY_SYMBOL} {Number(order.total_price).toLocaleString()}</span>
              </div>
              <div className="text-right">
                <span className="text-[10px] font-bold block">DESTINATION CITY:</span>
                <span className="text-sm font-black">{order.city.toUpperCase()}</span>
              </div>
            </div>

            <div className="border-b border-black pb-2 mb-2">
              <span className="text-[10px] font-bold block">SHIP TO (CONSIGNEE):</span>
              <div className="font-bold">{order.customer_name}</div>
              <div>{order.customer_phone}</div>
              <div className="mt-0.5">{order.shipping_address}, {order.city}</div>
            </div>

            <div className="text-[10px]">
              <span className="font-bold block mb-0.5">PARCEL CONTENTS:</span>
              {items.map((it) => (
                <div key={it.id} className="flex justify-between">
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
