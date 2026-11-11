"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Trash2, ArrowRight, ShieldCheck, ShoppingBag, ArrowLeft, Tag, Truck } from "lucide-react";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";
import { CommerceContext } from "@/lib/theme-engine/bindings";
import { CartItem } from "../cart-drawer";

interface CartPageSectionProps {
  sectionId: string;
  type: string;
  settings: Record<string, any>;
  globalSettings: GlobalThemeSettings;
  commerce: CommerceContext;
  items?: CartItem[];
  onUpdateQuantity?: (productId: string, delta: number, variantId?: string) => void;
  onRemoveItem?: (productId: string, variantId?: string) => void;
}

export function CartPageSection({
  settings,
  globalSettings,
  commerce,
  items = [],
  onUpdateQuantity,
  onRemoveItem,
}: CartPageSectionProps) {
  const storeSlug = commerce.store.slug;
  const storeName = commerce.store.name;
  const storeWhatsapp = (commerce.store as any).whatsappNumber;
  const currency = commerce.store.currency || "PKR";
  const shippingCfg = commerce.store.shipping || {
    deliveryFee: 250,
    freeShippingEnabled: true,
    freeShippingThreshold: 3000,
    estimatedDays: "2-4 Business Days",
  };

  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountType: string;
    discountAmount: number;
  } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [orderNote, setOrderNote] = useState("");

  const subtotal = items.reduce((acc, item) => {
    const price = item.product.salePrice || item.product.price;
    return acc + price * item.quantity;
  }, 0);

  const freeShippingThreshold =
    shippingCfg.freeShippingEnabled && shippingCfg.freeShippingThreshold !== null
      ? Number(shippingCfg.freeShippingThreshold)
      : 0;
  const baseShippingFee =
    shippingCfg.freeShippingEnabled &&
    shippingCfg.freeShippingThreshold !== null &&
    subtotal >= Number(shippingCfg.freeShippingThreshold)
      ? 0
      : Number(shippingCfg.deliveryFee ?? 0);
  const estimatedShipping =
    appliedCoupon?.discountType === "free_shipping" ? 0 : baseShippingFee;
  const discountAmount = appliedCoupon ? Number(appliedCoupon.discountAmount || 0) : 0;
  const finalTotal = Math.max(0, subtotal - discountAmount) + estimatedShipping;
  const amountToFreeShipping =
    freeShippingThreshold > 0 ? Math.max(0, freeShippingThreshold - subtotal) : 0;

  async function handleApplyCoupon() {
    const clean = couponCode.trim().toUpperCase();
    if (!clean) {
      setCouponError("Please enter a promo code.");
      return;
    }
    setCouponError(null);
    setValidatingCoupon(true);
    try {
      const res = await fetch(`/api/public/${storeSlug}/coupons/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: clean, subtotal }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        setAppliedCoupon(null);
        setCouponError(data.error || "Invalid or expired promo code.");
      } else {
        setAppliedCoupon({
          code: data.code || clean,
          discountType: data.discountType || "fixed",
          discountAmount: Number(data.discountAmount || 0),
        });
      }
    } catch {
      setCouponError("Unable to validate promo code right now.");
    } finally {
      setValidatingCoupon(false);
    }
  }

  // WhatsApp checkout builder
  const buildWhatsAppOrderUrl = () => {
    const phone = (storeWhatsapp || "").replace(/[^0-9]/g, "");
    const itemsText = items
      .map(
        (i, idx) =>
          `${idx + 1}. ${i.product.name}${i.variantName ? ` (${i.variantName})` : ""} x ${i.quantity} = ${currency} ${((i.product.salePrice || i.product.price) * i.quantity).toLocaleString()}`
      )
      .join("\n");

    const message = `*NEW ORDER CONFIRMATION — ${storeName}*\n\n${itemsText}\n\n*Subtotal: ${currency} ${subtotal.toLocaleString()}*${discountAmount > 0 ? `\n*Discount: -${currency} ${discountAmount.toLocaleString()}*` : ""}\n*Shipping: ${estimatedShipping === 0 ? "FREE" : `${currency} ${estimatedShipping.toLocaleString()}`}*\n*Total Payable: ${currency} ${finalTotal.toLocaleString()}*${orderNote ? `\n*Note:* ${orderNote}` : ""}\n\nPlease confirm availability and dispatch.`;
    return phone ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}` : `/s/${storeSlug}/checkout`;
  };

  if (items.length === 0) {
    return (
      <section className="w-full py-20 sm:py-32 bg-[#fdfcf9]">
        <div
          className="mx-auto px-4 sm:px-6 lg:px-8 text-center"
          style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
        >
          <div className="w-16 h-16 mx-auto rounded-full bg-[#efeee8] border border-[#e4e2da] flex items-center justify-center text-[#5c5952] mb-6">
            <ShoppingBag className="w-8 h-8" strokeWidth={1.5} />
          </div>
          <h1 className="text-3xl font-semibold text-[#1a1917] tracking-tight">
            Your cart is currently empty
          </h1>
          <p className="mt-2 text-sm text-[#5c5952] max-w-md mx-auto">
            You haven&apos;t selected any pieces yet. Explore our latest collection or seasonal drops to begin.
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <Link
              href={`/s/${storeSlug}/products`}
              className="px-6 py-2.5 rounded-md bg-[#1a1917] text-[#fdfcf9] text-xs font-medium hover:bg-[#2c2a27] transition-colors"
            >
              Explore products
            </Link>
            <Link
              href={`/s/${storeSlug}/shop`}
              className="px-6 py-2.5 rounded-md border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] text-xs font-medium hover:bg-[#efeee8] transition-colors"
            >
              Browse shop hub
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="w-full py-12 sm:py-20 bg-[#fdfcf9]">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8"
        style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 pb-4 border-b border-[#e4e2da] gap-4">
          <div>
            <span
              className="text-xs font-medium block mb-1"
              style={{ color: globalSettings.colors.accent }}
            >
              Checkout preview
            </span>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#1a1917] tabular-nums">
              Shopping cart ({items.length})
            </h1>
          </div>
          <Link
            href={`/s/${storeSlug}/products`}
            className="text-xs font-medium text-[#5c5952] hover:text-[#1a1917] flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Continue shopping</span>
          </Link>
        </div>

        {/* Free Shipping Alert Strip */}
        <div className="mb-8 p-4 rounded-lg bg-[#f7f6f2] border border-[#e4e2da] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className="w-8 h-8 rounded-md flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${globalSettings.colors.accent}15`, color: globalSettings.colors.accent }}
            >
              <Truck className="w-4 h-4" strokeWidth={1.5} />
            </div>
            <div>
              <p className="text-xs font-medium text-[#1a1917]">
                {amountToFreeShipping > 0
                  ? `Add ${currency} ${amountToFreeShipping.toLocaleString()} more to unlock complimentary express delivery`
                  : "You qualify for complimentary express delivery"}
              </p>
              <div className="w-48 sm:w-64 h-1.5 bg-[#e4e2da] rounded-full mt-1.5 overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width] duration-300"
                  style={{
                    width: `${
                      freeShippingThreshold > 0
                        ? Math.min(100, Math.round((subtotal / freeShippingThreshold) * 100))
                        : 100
                    }%`,
                    backgroundColor: globalSettings.colors.accent,
                  }}
                />
              </div>
            </div>
          </div>
          {freeShippingThreshold > 0 && (
            <span className="text-[11px] font-mono tabular-nums text-[#5c5952] hidden sm:inline">
              Free shipping threshold: {currency} {freeShippingThreshold.toLocaleString()}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          {/* Cart Items List */}
          <div className="lg:col-span-8 space-y-4">
            {items.map((item) => {
              const price = item.product.salePrice || item.product.price;
              const lineTotal = price * item.quantity;
              return (
                <div
                  key={`${item.product.id}-${item.variantId || "default"}`}
                  className="p-4 sm:p-5 rounded-lg bg-[#fdfcf9] border border-[#e4e2da] flex gap-4 sm:gap-6 items-center"
                >
                  <div className="w-20 h-24 sm:w-24 sm:h-28 rounded-md overflow-hidden bg-[#efeee8] border border-[#e4e2da] shrink-0">
                    {item.product.images?.[0]?.url ? (
                      <img
                        src={item.product.images[0].url}
                        alt={item.product.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#68645b]">
                        <ShoppingBag className="w-6 h-6" strokeWidth={1.5} />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm sm:text-base font-semibold text-[#1a1917] truncate">
                      {item.product.name}
                    </h3>
                    {item.variantName && (
                      <p className="text-xs text-[#5c5952] mt-0.5 font-mono">
                        Variant: {item.variantName}
                      </p>
                    )}
                    <div className="mt-2 text-xs sm:text-sm font-medium font-mono tabular-nums text-[#1a1917]">
                      PKR {price.toLocaleString()}
                    </div>

                    {/* Quantity controls */}
                    <div className="mt-3 flex items-center gap-3">
                      <div className="flex items-center border border-[#dcd9cf] rounded-md overflow-hidden bg-[#f7f6f2]">
                        <button
                          onClick={() => onUpdateQuantity && onUpdateQuantity(item.product.id, -1, item.variantId)}
                          className="px-2.5 py-1 text-xs text-[#5c5952] hover:bg-[#efeee8] transition-colors"
                        >
                          -
                        </button>
                        <span className="px-3 py-1 text-xs font-medium font-mono tabular-nums text-[#1a1917]">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => onUpdateQuantity && onUpdateQuantity(item.product.id, 1, item.variantId)}
                          className="px-2.5 py-1 text-xs text-[#5c5952] hover:bg-[#efeee8] transition-colors"
                        >
                          +
                        </button>
                      </div>

                      <button
                        onClick={() => onRemoveItem && onRemoveItem(item.product.id, item.variantId)}
                        className="text-[#68645b] hover:text-[#991b1b] transition-colors p-1"
                        title="Remove item"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-sm sm:text-base font-semibold font-mono tabular-nums text-[#1a1917]">
                      {currency} {lineTotal.toLocaleString()}
                    </span>
                  </div>
                </div>
              );
            })}

            {/* Order Note */}
            <div className="mt-6 p-4 rounded-lg border border-[#e4e2da] bg-[#f7f6f2]">
              <label className="block text-xs font-medium text-[#1a1917] mb-1.5">
                Special delivery instructions or size notes
              </label>
              <textarea
                value={orderNote}
                onChange={(e) => setOrderNote(e.target.value)}
                placeholder="E.g. Call before delivery or specify custom sizing requirements..."
                className="w-full p-2.5 bg-[#fdfcf9] border border-[#dcd9cf] rounded-md text-xs text-[#1a1917] focus:border-[#1a1917] focus:outline-none"
                rows={2}
              />
            </div>
          </div>

          {/* Cart Summary & Checkout */}
          <div className="lg:col-span-4">
            <div className="sticky top-24 p-6 rounded-lg bg-[#fdfcf9] border border-[#e4e2da] space-y-6">
              <h2 className="text-base font-semibold text-[#1a1917]">
                Order summary
              </h2>

              {/* Coupon Code Input */}
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="Promo code"
                    className="flex-1 px-3 py-2 border border-[#dcd9cf] rounded-md text-xs font-mono bg-[#f7f6f2] text-[#1a1917] focus:outline-none focus:border-[#1a1917]"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    disabled={validatingCoupon}
                    className="px-3.5 py-2 bg-[#1a1917] text-[#fdfcf9] hover:bg-[#2c2a27] rounded-md text-xs font-medium transition-colors disabled:opacity-50"
                  >
                    {validatingCoupon ? "..." : "Apply"}
                  </button>
                </div>
                {couponError && (
                  <p className="text-[11px] font-medium text-[#991b1b]">{couponError}</p>
                )}
                {appliedCoupon && (
                  <div
                    className="flex items-center justify-between text-xs font-medium"
                    style={{ color: globalSettings.colors.accent }}
                  >
                    <span className="flex items-center gap-1">
                      <Tag className="w-3.5 h-3.5" strokeWidth={1.5} />
                      Promo &apos;{appliedCoupon.code}&apos; applied
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedCoupon(null);
                        setCouponError(null);
                      }}
                      className="text-[#68645b] hover:text-[#991b1b]"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-3 pt-3 border-t border-[#e4e2da] text-xs">
                <div className="flex justify-between text-[#5c5952]">
                  <span>Subtotal</span>
                  <span className="font-semibold font-mono tabular-nums text-[#1a1917]">
                    {currency} {subtotal.toLocaleString()}
                  </span>
                </div>
                {discountAmount > 0 && (
                  <div
                    className="flex justify-between font-medium font-mono tabular-nums"
                    style={{ color: globalSettings.colors.accent }}
                  >
                    <span className="font-sans">Discount</span>
                    <span>-{currency} {discountAmount.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#5c5952]">
                  <span>Estimated shipping</span>
                  <span className="font-semibold font-mono tabular-nums text-[#1a1917]">
                    {estimatedShipping === 0
                      ? "Complimentary"
                      : `${currency} ${estimatedShipping.toLocaleString()}`}
                  </span>
                </div>
                <div className="flex justify-between pt-3 border-t border-[#e4e2da] text-base font-semibold text-[#1a1917]">
                  <span>Total payable</span>
                  <span className="font-mono tabular-nums">
                    {currency} {finalTotal.toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Primary Action: Direct Secure Online Checkout */}
              <Link
                href={`/s/${storeSlug}/checkout`}
                className="w-full py-3.5 px-4 rounded-md text-white text-xs font-medium flex items-center justify-center gap-2 transition-opacity hover:opacity-90"
                style={{ backgroundColor: globalSettings.colors.primary }}
              >
                <span>Proceed to checkout</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
              </Link>

              {/* Secondary Action: Instant WhatsApp COD */}
              <a
                href={buildWhatsAppOrderUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-4 rounded-md border border-[#dcd9cf] bg-[#efeee8] text-[#1a1917] text-xs font-medium flex items-center justify-center gap-2 hover:bg-[#e8e6de] transition-colors"
              >
                <span>Confirm order via WhatsApp (COD)</span>
              </a>

              <div className="flex items-center justify-center gap-2 text-[11px] text-[#5c5952] text-center">
                <ShieldCheck className="w-4 h-4 text-[#68645b] shrink-0" strokeWidth={1.5} />
                <span>Doorstep Cash on Delivery with safe inspection</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
