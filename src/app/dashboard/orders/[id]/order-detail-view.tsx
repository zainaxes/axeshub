"use client";

import { useState } from "react";
import { CURRENCY_SYMBOL } from "@/lib/constants";
import Link from "next/link";
import Image from "next/image";
import {
  updateFulfillmentStatus,
  updatePaymentStatus,
  cancelAndRestockOrder,
  dispatchOrderWithCourier,
} from "../actions";
import { useRouter } from "next/navigation";
import type { CustomerIntelligence } from "@/lib/types";
import { confirmDialog, showFeedback } from "@/components/ui/feedback";
import { CourierLogisticsService } from "@/lib/couriers/courier-service";
import type { CourierProvider } from "@/lib/couriers/types";
import {
  ArrowLeft,
  Printer,
  MessageSquare,
  Truck,
  CheckCircle2,
  Image as ImageIcon,
  ExternalLink,
} from "lucide-react";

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

  function cleanPhone(phone: string) {
    let p = phone.replace(/[^0-9]/g, "");
    if (p.startsWith("0")) {
      p = "92" + p.slice(1);
    }
    return p;
  }

  function getWhatsAppUrl() {
    const phone = cleanPhone(order.customer_phone);
    let msg = `Hi ${order.customer_name}! Thank you for ordering from ${storeName}.\n\n`;
    msg += `*Order Code:* ${order.order_code || "#" + order.order_number}\n`;
    msg += `*Items:* ${items.map((it) => `${it.quantity}x ${it.product_name}`).join(", ")}\n`;
    msg += `*Total Amount:* ${CURRENCY_SYMBOL} ${Number(order.total_price).toLocaleString()} (${order.payment_method.toUpperCase()})\n\n`;

    if (order.fulfillment_status === "shipped" && order.tracking_number) {
      msg += `Your parcel has been dispatched via *${order.courier_name || "Courier"}*.\n`;
      msg += `Tracking Number: *${order.tracking_number}*\n`;
    } else {
      msg += `We are preparing your parcel for delivery. We will update you once dispatched.`;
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

    const res = await dispatchOrderWithCourier(
      order.id,
      provider,
      customCn || trackingNumber || undefined
    );
    if (res.success) {
      setShowShipModal(false);
      if (res.whatsappUrl) {
        window.open(res.whatsappUrl, "_blank");
      }
    } else {
      showFeedback(res.error || "Failed to dispatch courier", "error", "Courier dispatch failed");
    }
    setLoading(false);
    router.refresh();
  }

  async function handleMarkDelivered() {
    const ok = await confirmDialog({
      title: "Mark order delivered",
      message: "Mark this order as delivered to the customer?",
      confirmLabel: "Mark delivered",
    });
    if (!ok) return;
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
    const confirmCancel = await confirmDialog({
      title: "Cancel & restock order",
      message: "Cancel this order and return items into product stock?",
      confirmLabel: "Cancel order",
      destructive: true,
    });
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
    <div className="space-y-6 text-[#000000]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-[#a59cb0] print:hidden">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/orders"
            className="inline-flex items-center gap-1.5 h-8 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3 text-xs font-medium text-[#000000] hover:bg-[#bbb4c4] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#1f1c24] stroke-[1.5]" />
            <span>Orders</span>
          </Link>
          <h1 className="text-2xl font-medium tracking-[-0.02em] font-mono tabular-nums text-[#000000]">
            Order {order.order_code || `#${order.order_number}`}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 h-9 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3 text-xs font-medium text-[#000000] hover:bg-[#bbb4c4] transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-[#1f1c24] stroke-[1.5]" />
            <span>Print courier label</span>
          </button>
          <a
            href={getWhatsAppUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 h-9 rounded-lg bg-[#bbb4c4] border border-[#968da3] px-3.5 text-xs font-medium text-[#000000] hover:bg-[#bbb4c4] transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#1f1c24] stroke-[1.5]" />
            <span>Customer WhatsApp</span>
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Status Banner */}
          <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5 space-y-4 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#a59cb0] pb-4">
              <div>
                <div className="text-xs text-[#3d3745]">Order status</div>
                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                  {order.fulfillment_status === "unfulfilled" && (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-[#c1d3c1] border border-[#87a987] px-2.5 py-1 text-xs font-medium text-[#1e3f20]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#b45309]" />
                      Needs packing and dispatch
                    </span>
                  )}
                  {order.fulfillment_status === "shipped" && (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-[#bbb4c4] border border-[#a59cb0] px-2.5 py-1 text-xs font-medium text-[#000000] font-mono tabular-nums">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#5c5952]" />
                      <span>
                        Dispatched ({order.courier_name || "Courier"} ·{" "}
                        {order.tracking_number || "Pending CN"})
                      </span>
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
                          className="ml-1 inline-flex items-center gap-0.5 underline text-[#1e3f20]"
                        >
                          <span>Track</span>
                          <ExternalLink className="w-3 h-3 stroke-[1.5]" />
                        </a>
                      )}
                    </span>
                  )}
                  {order.fulfillment_status === "delivered" && (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-[#c1d3c1] border border-[#87a987] px-2.5 py-1 text-xs font-medium text-[#1e3f20]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#1e3f20]" />
                      Delivered
                    </span>
                  )}
                  {order.fulfillment_status === "cancelled" && (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-[#dfc5cc] border border-[#b98390] px-2.5 py-1 text-xs font-medium text-[#7f1d1d]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#b91c1c]" />
                      Cancelled and restocked
                    </span>
                  )}

                  {order.payment_status === "paid" ? (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-[#c1d3c1] border border-[#87a987] px-2.5 py-1 text-xs font-medium text-[#1e3f20]">
                      Cash paid
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-[#c1d3c1] border border-[#87a987] px-2.5 py-1 text-xs font-medium text-[#1e3f20]">
                      COD unpaid
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {order.fulfillment_status === "unfulfilled" && (
                  <button
                    disabled={loading}
                    onClick={() => setShowShipModal(true)}
                    className="inline-flex items-center gap-1.5 h-9 rounded-lg bg-[#000000] px-3.5 text-xs font-medium text-[#e1dde7] hover:bg-[#1d1a22] transition-colors cursor-pointer"
                  >
                    <Truck className="w-3.5 h-3.5 stroke-[1.5]" />
                    <span>Dispatch with courier</span>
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
            className="inline-flex items-center gap-1.5 h-9 rounded-lg bg-[#bbb4c4] border border-[#968da3] px-3.5 text-xs font-medium text-[#000000] hover:bg-[#bbb4c4] transition-colors"
                  >
                    <MessageSquare className="w-3.5 h-3.5 stroke-[1.5]" />
                    <span>Send tracking via WhatsApp</span>
                  </a>
                )}

                {order.fulfillment_status === "shipped" && (
                  <button
                    disabled={loading}
                    onClick={handleMarkDelivered}
                    className="inline-flex items-center gap-1.5 h-9 rounded-lg bg-[#1e3f20] hover:bg-[#1e3f20] px-3.5 text-xs font-medium text-[#e1dde7] transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 stroke-[1.5]" />
                    <span>Mark delivered</span>
                  </button>
                )}

                <button
                  disabled={loading}
                  onClick={handleTogglePayment}
                  className="h-9 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3 text-xs font-medium text-[#000000] hover:bg-[#bbb4c4] transition-colors cursor-pointer"
                >
                  {order.payment_status === "paid" ? "Mark unpaid" : "Mark paid"}
                </button>
              </div>
            </div>

            {showShipModal && (
              <form
                onSubmit={handleMarkShipped}
                className="rounded-xl border border-[#a59cb0] bg-[#c8c2cf] p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="text-xs font-medium text-[#000000]">
                    Select courier and consignment ID
                  </div>
                  <span className="text-xs font-mono text-[#1e3f20]">Auto AWB ready</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-[#1f1c24] block mb-1">
                      Courier partner
                    </label>
                    <select
                      value={courierName}
                      onChange={(e) => setCourierName(e.target.value)}
                      className="w-full h-9 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3 text-xs text-[#000000] focus:outline-none focus:border-[#000000]"
                    >
                      <option value="Trax">Trax Logistics (Auto AWB)</option>
                      <option value="PostEx">PostEx Express (Auto AWB)</option>
                      <option value="TCS">TCS Express (Auto AWB)</option>
                      <option value="Leopard">Leopard Courier (Auto AWB)</option>
                      <option value="M&P">M&amp;P Logistics</option>
                      <option value="DHL">DHL Express</option>
                      <option value="Rider">Rider Delivery</option>
                      <option value="Self Delivery">In-house rider</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#1f1c24] block mb-1">
                      Airway bill / CN (optional)
                    </label>
                    <input
                      type="text"
                      value={trackingNumber}
                      onChange={(e) => setTrackingNumber(e.target.value)}
                      placeholder="Auto-generated if empty"
                      className="w-full h-9 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3 text-xs font-mono text-[#000000] placeholder:text-[#3d3745] focus:outline-none focus:border-[#000000]"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#a59cb0]">
                  <button
                    type="button"
                    onClick={() => setShowShipModal(false)}
                    className="h-8 px-3 text-xs font-medium text-[#1f1c24] hover:text-[#000000] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleAutoDispatchCourier()}
                      className="h-8 rounded-lg bg-[#000000] px-3.5 text-xs font-medium text-[#e1dde7] hover:bg-[#1d1a22] transition-colors cursor-pointer"
                    >
                      Generate AWB and dispatch
                    </button>
                    {trackingNumber.trim() && (
                      <button
                        type="submit"
                        disabled={loading}
                        className="h-8 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3.5 text-xs font-medium text-[#000000] hover:bg-[#bbb4c4] transition-colors cursor-pointer"
                      >
                        Save custom CN
                      </button>
                    )}
                  </div>
                </div>
              </form>
            )}
          </div>

          {/* Line Items */}
          <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5 space-y-4">
            <h2 className="text-sm font-medium text-[#000000]">
              Items ({items.length})
            </h2>

            <div className="divide-y divide-[#a59cb0]">
              {items.map((it) => (
                <div key={it.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="relative w-12 h-12 rounded-lg bg-[#c8c2cf] border border-[#a59cb0] overflow-hidden shrink-0">
                      {it.image_url ? (
                        <Image
                          src={it.image_url}
                          alt={it.product_name}
                          fill
                          className="object-contain p-1"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#3d3745]">
                          <ImageIcon className="w-4 h-4 stroke-[1.5]" />
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-medium text-[#000000]">{it.product_name}</div>
                      {it.variant_name && (
                        <div className="text-[11px] text-[#3d3745]">Option: {it.variant_name}</div>
                      )}
                      <div className="text-[11px] font-mono text-[#3d3745] mt-0.5 tabular-nums">
                        {CURRENCY_SYMBOL} {Number(it.price).toLocaleString()} × {it.quantity}
                      </div>
                    </div>
                  </div>

                  <div className="text-right font-mono text-xs font-medium text-[#000000] tabular-nums">
                    {CURRENCY_SYMBOL}{" "}
                    {Number(it.line_total || it.price * it.quantity).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-[#a59cb0] pt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between text-[#1f1c24]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">
                  {CURRENCY_SYMBOL} {Number(order.subtotal || order.total_price).toLocaleString()}
                </span>
              </div>
              {order.discount_amount > 0 && (
                <div className="flex items-center justify-between text-[#1e3f20]">
                  <span>Discount ({order.coupon_code || "Coupon"})</span>
                  <span className="font-mono tabular-nums">
                    -{CURRENCY_SYMBOL} {Number(order.discount_amount).toLocaleString()}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-[#1f1c24]">
                <span>Shipping</span>
                <span className="font-mono tabular-nums">
                  {order.shipping_fee > 0
                    ? `${CURRENCY_SYMBOL} ${order.shipping_fee}`
                    : "Free delivery"}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm font-medium text-[#000000] pt-2 border-t border-[#a59cb0]">
                <span>Total to collect</span>
                <span className="font-mono tabular-nums">
                  {CURRENCY_SYMBOL} {Number(order.total_price).toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {order.fulfillment_status !== "cancelled" && (
            <div className="rounded-xl border border-[#b98390] bg-[#dfc5cc] p-4 flex items-center justify-between gap-4 print:hidden">
              <div>
                <div className="text-xs font-medium text-[#7f1d1d]">Cancel order</div>
                <div className="text-xs text-[#7f1d1d] mt-0.5">
                  Marks order cancelled and returns items to product inventory.
                </div>
              </div>
              <button
                onClick={handleCancelOrder}
                disabled={loading}
                className="h-8 rounded-lg border border-[#b98390] bg-[#d6d1dc] px-3 text-xs font-medium text-[#7f1d1d] hover:bg-[#fee2e2] transition-colors shrink-0 cursor-pointer"
              >
                Cancel and restock
              </button>
            </div>
          )}
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5 space-y-4 print:hidden">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium text-[#000000]">Customer profile</h2>
              {intelligence.isVip ? (
                <span className="rounded-md bg-[#c1d3c1] border border-[#87a987] px-2 py-0.5 text-[11px] font-medium text-[#1e3f20]">
                  VIP buyer
                </span>
              ) : intelligence.isHighRisk ? (
                <span className="rounded-md bg-[#dfc5cc] border border-[#b98390] px-2 py-0.5 text-[11px] font-medium text-[#7f1d1d]">
                  High return risk
                </span>
              ) : (
                <span className="rounded-md bg-[#c1d3c1] border border-[#87a987] px-2 py-0.5 text-[11px] font-medium text-[#1e3f20]">
                  New buyer
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#a59cb0] text-xs">
              <div className="rounded-lg bg-[#c8c2cf] border border-[#a59cb0] p-3">
                <div className="text-[11px] text-[#3d3745]">Lifetime orders</div>
                <div className="text-lg font-medium font-mono tabular-nums text-[#000000] mt-0.5">
                  {intelligence.totalOrders}
                </div>
                <div className="text-[11px] text-[#3d3745] tabular-nums">
                  {intelligence.completedOrders} delivered
                </div>
              </div>
              <div className="rounded-lg bg-[#c8c2cf] border border-[#a59cb0] p-3">
                <div className="text-[11px] text-[#3d3745]">Lifetime spend</div>
                <div className="text-lg font-medium font-mono tabular-nums text-[#000000] mt-0.5">
                  {CURRENCY_SYMBOL} {Number(intelligence.totalSpent).toLocaleString()}
                </div>
                <div className="text-[11px] text-[#3d3745]">Store total</div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5 space-y-4">
            <h2 className="text-sm font-medium text-[#000000]">Delivery details</h2>

            <div className="space-y-3 text-xs">
              <div>
                <div className="text-[#3d3745]">Name</div>
                <div className="text-sm font-medium text-[#000000] mt-0.5">
                  {order.customer_name}
                </div>
              </div>

              <div>
                <div className="text-[#3d3745]">Phone</div>
                <div className="flex items-center gap-3 mt-0.5">
                  <span className="font-mono font-medium text-[#000000] text-sm tabular-nums">
                    {order.customer_phone}
                  </span>
                  <a
                    href={`tel:${order.customer_phone}`}
                    className="text-xs text-[#1e3f20] hover:underline"
                  >
                    Call
                  </a>
                </div>
              </div>

              {order.customer_email && (
                <div>
                  <div className="text-[#3d3745]">Email</div>
                  <div className="text-[#000000] mt-0.5">{order.customer_email}</div>
                </div>
              )}

              <div className="border-t border-[#a59cb0] pt-3">
                <div className="text-[#3d3745]">Address</div>
                <div className="text-[#000000] mt-0.5 leading-relaxed">
                  {order.shipping_address}
                </div>
                <div className="font-medium text-[#000000] mt-1">
                  {order.city}
                  {order.province ? `, ${order.province}` : ""}
                </div>
              </div>

              {order.order_notes && (
                <div className="rounded-lg bg-[#c8c2cf] border border-[#a59cb0] p-3 text-xs text-[#1f1c24]">
                  <span className="font-medium text-[#000000] block mb-0.5">Notes</span>
                  {order.order_notes}
                </div>
              )}

              <div className="border-t border-[#a59cb0] pt-3">
                <div className="text-[#3d3745]">Payment method</div>
                <div className="font-medium text-[#000000] mt-0.5">
                  {order.payment_method === "cod"
                    ? "Cash on delivery (COD)"
                    : order.payment_method}
                </div>
              </div>
            </div>
          </div>

          {/* Printable 4x6 Thermal Airway Bill */}
          <div className="hidden print:block border-2 border-black p-4 text-black bg-[#d6d1dc] rounded font-mono text-xs">
            <div className="border-b-2 border-black pb-2 mb-2 flex justify-between items-center">
              <div>
                <div className="text-lg font-medium">{storeName}</div>
                <div className="text-[10px]">Standard courier airway bill</div>
              </div>
              <div className="text-right">
                <div className="text-sm font-medium">{order.courier_name || "Express COD"}</div>
                <div className="text-[10px]">Track: {order.tracking_number || "Pending"}</div>
              </div>
            </div>

            <div className="py-2 text-center border-b border-black mb-2">
              <svg className="w-full h-10 mx-auto" viewBox="0 0 200 40">
                {[10, 16, 22, 30, 34, 42, 52, 58, 66, 72, 80, 85, 94, 102, 108, 116, 122, 130, 140, 146, 156, 164, 174, 180].map(
                  (x, idx) => (
                    <rect
                      key={x}
                      x={x}
                      y="0"
                      width={idx % 3 === 0 ? 4 : 2}
                      height="35"
                      fill="black"
                    />
                  )
                )}
              </svg>
              <div className="text-[10px] font-medium mt-1">
                {order.order_code || "#" + order.order_number}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 border-b border-black pb-2 mb-2">
              <div>
                <span className="text-[10px] block">Collect COD:</span>
                <span className="text-base font-medium">
                  {CURRENCY_SYMBOL} {Number(order.total_price).toLocaleString()}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] block">Destination city:</span>
                <span className="text-sm font-medium">{order.city}</span>
              </div>
            </div>

            <div className="border-b border-black pb-2 mb-2">
              <span className="text-[10px] block">Ship to:</span>
              <div className="font-medium">{order.customer_name}</div>
              <div>{order.customer_phone}</div>
              <div className="mt-0.5">
                {order.shipping_address}, {order.city}
              </div>
            </div>

            <div className="text-[10px]">
              <span className="font-medium block mb-0.5">Contents:</span>
              {items.map((it) => (
                <div key={it.id} className="flex justify-between">
                  <span>
                    {it.quantity}x {it.product_name}{" "}
                    {it.variant_name ? `(${it.variant_name})` : ""}
                  </span>
                  <span>
                    {CURRENCY_SYMBOL} {it.line_total}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
