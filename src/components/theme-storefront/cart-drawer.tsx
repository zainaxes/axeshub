"use client";

import React from "react";
import { X, Trash2, ArrowRight, ShieldCheck, ShoppingBag, Sparkles } from "lucide-react";
import { PublicProduct } from "@/lib/types";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";

export interface CartItem {
  product: PublicProduct;
  variantId?: string;
  variantName?: string;
  quantity: number;
}

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQuantity: (productId: string, delta: number, variantId?: string) => void;
  onRemoveItem: (productId: string, variantId?: string) => void;
  storeName: string;
  storeSlug: string;
  storeWhatsapp?: string | null;
  globalSettings: GlobalThemeSettings;
}

export function CartDrawer({
  isOpen,
  onClose,
  items,
  onUpdateQuantity,
  onRemoveItem,
  storeName,
  storeSlug,
  storeWhatsapp,
  globalSettings,
}: CartDrawerProps) {
  if (!isOpen) return null;

  const subtotal = items.reduce((acc, item) => {
    const price = item.product.salePrice || item.product.price;
    return acc + price * item.quantity;
  }, 0);

  const freeShippingThreshold = 3000;
  const progressPercent = Math.min(100, Math.round((subtotal / freeShippingThreshold) * 100));
  const amountRemaining = Math.max(0, freeShippingThreshold - subtotal);

  // Build WhatsApp pre-filled checkout link
  const buildWhatsAppOrderUrl = () => {
    const phone = (storeWhatsapp || "923215925249").replace(/[^0-9]/g, "");
    const itemsText = items
      .map(
        (i, idx) =>
          `${idx + 1}. ${i.product.name}${i.variantName ? ` (${i.variantName})` : ""} x ${i.quantity} = PKR ${((i.product.salePrice || i.product.price) * i.quantity).toLocaleString()}`
      )
      .join("\n");

    const message = `*NEW ORDER INQUIRY — ${storeName}*\n\n${itemsText}\n\n*Subtotal: PKR ${subtotal.toLocaleString()}*\n\nPlease confirm availability and dispatch via Cash on Delivery.`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  };

  return (
    <div className="fixed inset-0 z-[100] flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity animate-in fade-in"
        onClick={onClose}
      />

      {/* Drawer */}
      <div className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col z-10 animate-in slide-in-from-right duration-300">
        {/* Header */}
        <div className="p-4 border-b border-neutral-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-neutral-900" />
            <h2 className="text-base font-bold text-neutral-900">Your Cart</h2>
            <span className="text-xs bg-neutral-100 text-neutral-700 px-2 py-0.5 rounded-full font-semibold">
              {items.reduce((sum, i) => sum + i.quantity, 0)}
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-neutral-100 text-neutral-500 hover:text-neutral-900 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free Shipping Progress Meter */}
        <div className="bg-neutral-50 p-3.5 border-b border-neutral-200">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-700 mb-1.5">
            {amountRemaining > 0 ? (
              <span>
                Add <strong className="text-neutral-900">PKR {amountRemaining.toLocaleString()}</strong> more for <strong>Free Express Shipping</strong>
              </span>
            ) : (
              <span
                className="font-bold flex items-center gap-1.5"
                style={{ color: globalSettings.colors.accent }}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>You qualified for Free Express Shipping!</span>
              </span>
            )}
            <span className="font-semibold text-neutral-500">{progressPercent}%</span>
          </div>
          <div className="w-full bg-neutral-200 h-1.5 rounded-full overflow-hidden">
            <div
              className="h-full bg-neutral-900 transition-all duration-500"
              style={{ width: `${progressPercent}%`, backgroundColor: globalSettings.colors.primary }}
            />
          </div>
        </div>

        {/* Cart Item List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {items.length === 0 ? (
            <div className="py-16 text-center text-neutral-400 space-y-3">
              <ShoppingBag className="w-12 h-12 mx-auto stroke-[1.25] text-neutral-300" />
              <p className="text-sm font-medium text-neutral-600">Your shopping bag is empty</p>
              <button
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-white"
                style={{
                  backgroundColor: globalSettings.colors.primary,
                  borderRadius: `${globalSettings.buttons.borderRadius}px`,
                }}
              >
                Start Browsing
              </button>
            </div>
          ) : (
            items.map((item) => {
              const img = item.product.images[0]?.url || "https://images.unsplash.com/photo-1523381294911-8d3cead13475?q=80&w=200&auto=format&fit=crop";
              const price = item.product.salePrice || item.product.price;
              return (
                <div
                  key={`${item.product.id}-${item.variantId || "default"}`}
                  className="flex gap-3.5 p-3 rounded-lg border border-neutral-100 bg-neutral-50/50"
                >
                  {img && (
                    <img
                      src={img}
                      alt={item.product.name}
                      className="w-16 h-20 object-cover rounded-md bg-neutral-200 shrink-0"
                    />
                  )}
                  <div className="flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-xs font-bold text-neutral-900 line-clamp-1">
                          {item.product.name}
                        </h4>
                        <button
                          onClick={() => onRemoveItem(item.product.id, item.variantId)}
                          className="text-neutral-400 hover:text-red-500 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {item.variantName && (
                        <span className="text-[11px] text-neutral-500">{item.variantName}</span>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      {/* Quantity Controls */}
                      <div className="flex items-center border border-neutral-200 bg-white rounded">
                        <button
                          onClick={() => onUpdateQuantity(item.product.id, -1, item.variantId)}
                          className="px-2 py-0.5 text-xs text-neutral-600 hover:bg-neutral-100"
                        >
                          -
                        </button>
                        <span className="px-2 text-xs font-semibold">{item.quantity}</span>
                        <button
                          onClick={() => onUpdateQuantity(item.product.id, 1, item.variantId)}
                          className="px-2 py-0.5 text-xs text-neutral-600 hover:bg-neutral-100"
                        >
                          +
                        </button>
                      </div>

                      <span className="text-xs font-bold text-neutral-950">
                        PKR {(price * item.quantity).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer & Checkout Action */}
        {items.length > 0 && (
          <div className="p-4 border-t border-neutral-200 bg-white space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-neutral-500">Estimated Total:</span>
              <span className="text-base font-bold text-neutral-950">
                PKR {subtotal.toLocaleString()}
              </span>
            </div>

            <a
              href={buildWhatsAppOrderUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3.5 px-4 text-xs font-bold tracking-wider uppercase text-white flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-95"
              style={{
                backgroundColor: globalSettings.colors.primary,
                borderRadius: `${globalSettings.buttons.borderRadius}px`,
              }}
            >
              Order via WhatsApp / COD <ArrowRight className="w-4 h-4" />
            </a>

            <div className="flex items-center justify-center gap-1.5 text-[10px] text-neutral-400">
              <ShieldCheck className="w-3.5 h-3.5 text-neutral-500" />
              <span>Safe Delivery • Cash on Delivery • 7-Day Exchange</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
