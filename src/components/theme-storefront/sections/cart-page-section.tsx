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

  const [couponCode, setCouponCode] = useState("");
  const [couponApplied, setCouponApplied] = useState(false);
  const [orderNote, setOrderNote] = useState("");

  const subtotal = items.reduce((acc, item) => {
    const price = item.product.salePrice || item.product.price;
    return acc + price * item.quantity;
  }, 0);

  const discountAmount = couponApplied ? Math.round(subtotal * 0.1) : 0;
  const finalTotal = Math.max(0, subtotal - discountAmount);
  const freeShippingThreshold = 3000;
  const amountToFreeShipping = Math.max(0, freeShippingThreshold - subtotal);

  // WhatsApp checkout builder
  const buildWhatsAppOrderUrl = () => {
    const phone = (storeWhatsapp || "923215925249").replace(/[^0-9]/g, "");
    const itemsText = items
      .map(
        (i, idx) =>
          `${idx + 1}. ${i.product.name}${i.variantName ? ` (${i.variantName})` : ""} x ${i.quantity} = PKR ${((i.product.salePrice || i.product.price) * i.quantity).toLocaleString()}`
      )
      .join("\n");

    const message = `*NEW ORDER CONFIRMATION — ${storeName}*\n\n${itemsText}\n\n*Subtotal: PKR ${subtotal.toLocaleString()}*${discountAmount > 0 ? `\n*Discount: -PKR ${discountAmount.toLocaleString()}*` : ""}\n*Total Payable: PKR ${finalTotal.toLocaleString()}*\n${orderNote ? `\n*Note:* ${orderNote}` : ""}\n\nPlease confirm availability and dispatch via Cash on Delivery.`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  };

  if (items.length === 0) {
    return (
      <section className="w-full py-20 sm:py-32">
        <div
          className="mx-auto px-4 sm:px-6 lg:px-8 text-center"
          style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
        >
          <div className="w-20 h-20 mx-auto rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-600 mb-6">
            <ShoppingBag className="w-10 h-10" />
          </div>
          <h1 className="text-3xl font-black text-neutral-900 dark:text-white uppercase tracking-tight">
            Your Cart is Currently Empty
          </h1>
          <p className="mt-2 text-sm text-neutral-500 max-w-md mx-auto">
            You haven't selected any pieces yet. Explore our latest collection or seasonal drops to begin.
          </p>
          <div className="mt-8 flex justify-center gap-4">
            <Link
              href={`/s/${storeSlug}/products`}
              className="px-6 py-3 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 text-xs font-bold uppercase tracking-wider hover:opacity-90 transition-opacity"
            >
              Explore Products
            </Link>
            <Link
              href={`/s/${storeSlug}/shop`}
              className="px-6 py-3 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-bold uppercase tracking-wider hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors"
            >
              Browse Shop Hub
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="w-full py-12 sm:py-20">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8"
        style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
      >
        <div className="flex items-center justify-between mb-8 pb-4 border-b border-neutral-200 dark:border-neutral-800">
          <div>
            <span
              className="text-xs font-bold uppercase tracking-widest block mb-1"
              style={{ color: globalSettings.colors.accent }}
            >
              CHECKOUT PREVIEW
            </span>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-neutral-900 dark:text-white uppercase">
              Shopping Cart ({items.length})
            </h1>
          </div>
          <Link
            href={`/s/${storeSlug}/products`}
            className="text-xs font-semibold text-neutral-600 dark:text-neutral-600 hover:text-neutral-900 dark:hover:text-white flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Continue Shopping</span>
          </Link>
        </div>

        {/* Free Shipping Alert Strip */}
        <div className="mb-8 p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${globalSettings.colors.accent}15`, color: globalSettings.colors.accent }}
            >
              <Truck className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-neutral-900 dark:text-white">
                {amountToFreeShipping > 0
                  ? `Add PKR ${amountToFreeShipping.toLocaleString()} more to unlock COMPLIMENTARY EXPRESS DELIVERY`
                  : "YOU QUALIFY FOR COMPLIMENTARY EXPRESS DELIVERY!"}
              </p>
              <div className="w-48 sm:w-64 h-1.5 bg-neutral-200 dark:bg-neutral-700 rounded-full mt-1.5 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, Math.round((subtotal / freeShippingThreshold) * 100))}%`,
                    backgroundColor: globalSettings.colors.accent,
                  }}
                />
              </div>
            </div>
          </div>
          <span className="text-[11px] font-mono text-neutral-500 hidden sm:inline">
            Free shipping threshold: PKR 3,000
          </span>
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
                  className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 flex gap-4 sm:gap-6 items-center shadow-2xs"
                >
                  <div className="w-20 h-24 sm:w-24 sm:h-28 rounded-xl overflow-hidden bg-neutral-100 dark:bg-neutral-800 shrink-0">
                    {item.product.images?.[0]?.url ? (
                      <img
                        src={item.product.images[0].url}
                        alt={item.product.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-neutral-600">
                        <ShoppingBag className="w-6 h-6" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm sm:text-base font-bold text-neutral-900 dark:text-white truncate">
                      {item.product.name}
                    </h3>
                    {item.variantName && (
                      <p className="text-xs text-neutral-500 mt-0.5 font-mono">
                        Variant: {item.variantName}
                      </p>
                    )}
                    <div className="mt-2 text-xs sm:text-sm font-semibold text-neutral-900 dark:text-white">
                      PKR {price.toLocaleString()}
                    </div>

                    {/* Quantity controls */}
                    <div className="mt-3 flex items-center gap-3">
                      <div className="flex items-center border border-neutral-300 dark:border-neutral-700 rounded-lg overflow-hidden bg-neutral-50 dark:bg-neutral-800">
                        <button
                          onClick={() => onUpdateQuantity && onUpdateQuantity(item.product.id, -1, item.variantId)}
                          className="px-2.5 py-1 text-xs hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
                        >
                          -
                        </button>
                        <span className="px-3 py-1 text-xs font-bold font-mono">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => onUpdateQuantity && onUpdateQuantity(item.product.id, 1, item.variantId)}
                          className="px-2.5 py-1 text-xs hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
                        >
                          +
                        </button>
                      </div>

                      <button
                        onClick={() => onRemoveItem && onRemoveItem(item.product.id, item.variantId)}
                        className="text-neutral-600 hover:text-red-600 transition-colors p-1"
                        title="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-sm sm:text-base font-black text-neutral-900 dark:text-white">
                      PKR {lineTotal.toLocaleString()}
                    </span>
                  </div>
                </div>
              );
            })}

            {/* Order Note */}
            <div className="mt-6 p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900">
              <label className="block text-xs font-bold uppercase text-neutral-700 dark:text-neutral-700 mb-1.5">
                Special Delivery Instructions / Size Notes
              </label>
              <textarea
                value={orderNote}
                onChange={(e) => setOrderNote(e.target.value)}
                placeholder="E.g. Call before delivery, ring the back bell, or specify custom sizing requirements..."
                className="w-full p-2.5 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs focus:ring-2 focus:ring-neutral-900 focus:outline-none"
                rows={2}
              />
            </div>
          </div>

          {/* Cart Summary & Checkout */}
          <div className="lg:col-span-4">
            <div className="sticky top-24 p-6 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-sm space-y-6">
              <h2 className="text-base font-extrabold uppercase text-neutral-900 dark:text-white tracking-wide">
                Order Summary
              </h2>

              {/* Coupon Code Input */}
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="PROMO CODE"
                    className="flex-1 px-3 py-2 border border-neutral-300 dark:border-neutral-700 rounded-lg text-xs font-mono uppercase bg-neutral-50 dark:bg-neutral-800 focus:outline-none focus:ring-2 focus:ring-neutral-900"
                  />
                  <button
                    onClick={() => {
                      if (couponCode.trim()) setCouponApplied(true);
                    }}
                    className="px-3 py-2 bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 rounded-lg text-xs font-bold uppercase"
                  >
                    Apply
                  </button>
                </div>
                {couponApplied && (
                  <div
                    className="flex items-center justify-between text-xs font-medium"
                    style={{ color: globalSettings.colors.accent }}
                  >
                    <span className="flex items-center gap-1">
                      <Tag className="w-3.5 h-3.5" />
                      Promo '{couponCode}' (10% OFF) applied
                    </span>
                    <button onClick={() => setCouponApplied(false)} className="text-neutral-600 hover:text-red-500">
                      Remove
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-3 pt-3 border-t border-neutral-100 dark:border-neutral-800 text-xs">
                <div className="flex justify-between text-neutral-600 dark:text-neutral-600">
                  <span>Subtotal</span>
                  <span className="font-semibold text-neutral-900 dark:text-white">
                    PKR {subtotal.toLocaleString()}
                  </span>
                </div>
                {couponApplied && (
                  <div
                    className="flex justify-between font-semibold"
                    style={{ color: globalSettings.colors.accent }}
                  >
                    <span>Discount</span>
                    <span>-PKR {discountAmount.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between text-neutral-600 dark:text-neutral-600">
                  <span>Estimated Shipping</span>
                  <span className="font-semibold text-neutral-900 dark:text-white">
                    {subtotal >= freeShippingThreshold ? "COMPLIMENTARY" : "PKR 250"}
                  </span>
                </div>
                <div className="flex justify-between pt-3 border-t border-neutral-200 dark:border-neutral-800 text-base font-black text-neutral-900 dark:text-white">
                  <span>Total Payable</span>
                  <span>PKR {finalTotal.toLocaleString()}</span>
                </div>
              </div>

              <a
                href={buildWhatsAppOrderUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3.5 px-4 rounded-xl text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm transition-all hover:opacity-90"
                style={{ backgroundColor: globalSettings.colors.primary }}
              >
                <span>Confirm Order via WhatsApp (COD)</span>
                <ArrowRight className="w-4 h-4" />
              </a>

              <div className="flex items-center justify-center gap-2 text-[11px] text-neutral-500 text-center">
                <ShieldCheck className="w-4 h-4 text-neutral-500 shrink-0" />
                <span>100% Doorstep Cash on Delivery with Safe Inspection</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
