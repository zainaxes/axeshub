"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { 
  ShoppingBag, 
  Trash2, 
  ArrowRight, 
  ArrowLeft, 
  ShieldCheck, 
  Truck,
  Check
} from "lucide-react";
import { 
  getStorefrontCart, 
  updateStorefrontCartQuantity, 
  removeFromStorefrontCart, 
  type StorefrontCartItem 
} from "./cart-store";

interface CartPageClientProps {
  storeSlug: string;
  storeName: string;
  currency?: string;
  freeShippingThreshold?: number;
  deliveryFee?: number;
}

export function CartPageClient({
  storeSlug,
  storeName,
  currency = "PKR",
  freeShippingThreshold = 3000,
  deliveryFee = 250,
}: CartPageClientProps) {
  const [items, setItems] = useState<StorefrontCartItem[]>([]);
  const [mounted, setMounted] = useState(false);

  const loadCart = () => {
    setItems(getStorefrontCart(storeSlug));
  };

  useEffect(() => {
    loadCart();
    setMounted(true);

    const handleUpdate = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail?.storeSlug === storeSlug) {
        setItems(customEvent.detail.items || []);
      }
    };

    window.addEventListener("axes_cart_updated", handleUpdate);
    return () => window.removeEventListener("axes_cart_updated", handleUpdate);
  }, [storeSlug]);

  if (!mounted) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-zinc-500 font-mono text-xs">
        Loading your cart...
      </div>
    );
  }

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const isFreeShipping = subtotal >= freeShippingThreshold;
  const shippingCost = items.length === 0 ? 0 : isFreeShipping ? 0 : deliveryFee;
  const total = subtotal + shippingCost;
  const progressPercent = Math.min(100, Math.round((subtotal / freeShippingThreshold) * 100));
  const amountRemaining = Math.max(0, freeShippingThreshold - subtotal);

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-6 font-sans">
        <div className="inline-flex p-4 rounded-2xl bg-zinc-900 border border-white/10 text-zinc-500">
          <ShoppingBag className="w-10 h-10" />
        </div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Your Cart is Empty</h1>
        <p className="text-zinc-400 text-xs max-w-sm mx-auto">
          Looks like you haven&apos;t added any items to your shopping bag yet. Explore our curated catalog.
        </p>
        <div className="pt-2">
          <Link
            href={`/s/${storeSlug}/shop`}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs transition-colors shadow-lg shadow-emerald-500/20"
          >
            <span>Explore Products</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 font-sans">
      <div className="border-b border-white/10 pb-4 flex items-center justify-between">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Review Your Shopping Bag
        </h1>
        <span className="text-xs font-mono text-zinc-400">
          {items.reduce((sum, i) => sum + i.quantity, 0)} items
        </span>
      </div>

      {/* Free Shipping Progress Indicator */}
      <div className="bg-[#12121a] border border-white/10 rounded-2xl p-4 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-zinc-300">
            <Truck className="w-4 h-4 text-emerald-400" />
            {isFreeShipping ? (
              <span className="text-emerald-400 font-semibold">
                You unlocked Complimentary Express Delivery!
              </span>
            ) : (
              <span>
                Add <strong className="text-white font-mono">{currency} {amountRemaining.toLocaleString()}</strong> more for Free Shipping
              </span>
            )}
          </div>
          <span className="text-zinc-500 font-mono text-[11px]">{progressPercent}%</span>
        </div>
        <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-emerald-500 transition-all duration-300 rounded-full"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left: Items List */}
        <div className="lg:col-span-2 space-y-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="bg-[#12121a] border border-white/10 rounded-2xl p-4 flex items-center gap-4 transition-colors"
            >
              {/* Thumbnail */}
              <div className="w-20 h-20 bg-zinc-900 rounded-xl overflow-hidden shrink-0 flex items-center justify-center">
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-zinc-600 text-[10px] font-mono">No Image</span>
                )}
              </div>

              {/* Details */}
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-white truncate">{item.name}</h3>
                {item.variant && (
                  <p className="text-xs text-zinc-400 mt-0.5">{item.variant}</p>
                )}
                <div className="text-xs font-mono font-bold text-emerald-400 mt-1">
                  {currency} {item.price.toLocaleString()}
                </div>
              </div>

              {/* Quantity Selector */}
              <div className="flex items-center bg-zinc-900 border border-white/10 rounded-xl px-2 py-1">
                <button
                  type="button"
                  onClick={() => updateStorefrontCartQuantity(storeSlug, item.id, -1)}
                  className="w-7 h-7 rounded text-zinc-400 hover:text-white flex items-center justify-center font-bold text-sm cursor-pointer"
                >
                  -
                </button>
                <span className="w-7 text-center font-mono text-xs text-zinc-200">
                  {item.quantity}
                </span>
                <button
                  type="button"
                  onClick={() => updateStorefrontCartQuantity(storeSlug, item.id, 1)}
                  className="w-7 h-7 rounded text-zinc-400 hover:text-white flex items-center justify-center font-bold text-sm cursor-pointer"
                >
                  +
                </button>
              </div>

              {/* Remove */}
              <button
                type="button"
                onClick={() => removeFromStorefrontCart(storeSlug, item.id)}
                className="p-2 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}

          <div className="pt-2">
            <Link
              href={`/s/${storeSlug}/shop`}
              className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Continue Shopping</span>
            </Link>
          </div>
        </div>

        {/* Right: Order Summary */}
        <div className="bg-[#12121a] border border-white/10 rounded-2xl p-6 h-fit space-y-6">
          <h2 className="text-base font-semibold text-white">Order Summary</h2>

          <div className="space-y-3 text-xs text-zinc-400 border-b border-white/10 pb-4">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="font-mono text-zinc-200">{currency} {subtotal.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>Shipping Fee</span>
              <span className="font-mono text-zinc-200">
                {isFreeShipping ? (
                  <span className="text-emerald-400 font-semibold">FREE</span>
                ) : (
                  `${currency} ${shippingCost}`
                )}
              </span>
            </div>
          </div>

          <div className="flex justify-between items-baseline">
            <span className="text-sm font-semibold text-white">Estimated Total</span>
            <span className="text-xl font-bold font-mono text-white">
              {currency} {total.toLocaleString()}
            </span>
          </div>

          <Link
            href={`/s/${storeSlug}/checkout`}
            className="w-full py-3.5 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-500/20 cursor-pointer"
          >
            <span>Proceed to Doorstep Checkout</span>
            <ArrowRight className="w-4 h-4" />
          </Link>

          <div className="pt-2 flex items-center justify-center gap-2 text-[11px] text-zinc-500">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Encrypted Checkout & Cash on Delivery</span>
          </div>
        </div>
      </div>
    </div>
  );
}
