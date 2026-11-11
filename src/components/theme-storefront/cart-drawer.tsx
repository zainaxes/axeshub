"use client";

import React from "react";
import Link from "next/link";
import { X, Trash2, ShieldCheck, ShoppingBag, Lock, MessageSquare } from "lucide-react";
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
  currency?: string;
  freeShippingThreshold?: number | null;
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
  currency = "PKR",
  freeShippingThreshold: rawThreshold = 3000,
  storeWhatsapp,
  globalSettings,
}: CartDrawerProps) {
  if (!isOpen) return null;

  const subtotal = items.reduce((acc, item) => {
    const price = item.product.salePrice || item.product.price;
    return acc + price * item.quantity;
  }, 0);

  const freeShippingThreshold =
    rawThreshold !== null && rawThreshold !== undefined && rawThreshold > 0 ? Number(rawThreshold) : 0;
  const progressPercent =
    freeShippingThreshold > 0
      ? Math.min(100, Math.round((subtotal / freeShippingThreshold) * 100))
      : 100;
  const amountRemaining =
    freeShippingThreshold > 0 ? Math.max(0, freeShippingThreshold - subtotal) : 0;

  // Build WhatsApp pre-filled checkout link
  const buildWhatsAppOrderUrl = () => {
    const phone = (storeWhatsapp || "").replace(/[^0-9]/g, "");
    const itemsText = items
      .map(
        (i, idx) =>
          `${idx + 1}. ${i.product.name}${i.variantName ? ` (${i.variantName})` : ""} x ${i.quantity} = ${currency} ${((i.product.salePrice || i.product.price) * i.quantity).toLocaleString()}`
      )
      .join("\n");

    const message = `*NEW ORDER INQUIRY — ${storeName}*\n\n${itemsText}\n\n*Subtotal: ${currency} ${subtotal.toLocaleString()}*\n\nPlease confirm availability and dispatch via Cash on Delivery.`;
    return phone ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}` : `/s/${storeSlug}/checkout`;
  };

  return (
    <div className="fixed inset-0 z-[100] flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#161513]/50 transition-opacity"
        onClick={onClose}
      />

      {/* Drawer */}
      <div className="relative w-full max-w-md bg-[#fdfcf9] border-l border-[#dcd9cf] h-full shadow-xl flex flex-col z-10 text-[#1a1917]">
        {/* Header */}
        <div className="p-4 border-b border-[#e4e2da] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#1a1917]" strokeWidth={1.5} />
            <h2 className="text-base font-semibold text-[#1a1917]">Your cart</h2>
            <span className="text-xs bg-[#efeee8] border border-[#dcd9cf] text-[#1a1917] px-2 py-0.5 rounded-full font-medium font-mono tabular-nums">
              {items.reduce((sum, i) => sum + i.quantity, 0)}
            </span>
          </div>
          <button
            onClick={onClose}
            aria-label="Close cart drawer"
            className="p-1.5 rounded-md hover:bg-[#efeee8] text-[#5c5952] hover:text-[#1a1917] transition-colors"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Free Shipping Progress Meter */}
        <div className="bg-[#f7f6f2] p-3.5 border-b border-[#e4e2da]">
          <div className="flex items-center justify-between text-xs font-medium text-[#5c5952] mb-1.5">
            {amountRemaining > 0 ? (
              <span>
                Add <strong className="text-[#1a1917] font-mono tabular-nums">{currency} {amountRemaining.toLocaleString()}</strong> more for <strong className="text-[#1a1917]">Free express shipping</strong>
              </span>
            ) : (
              <span className="font-semibold flex items-center gap-1.5 text-[#166534]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#15803d] shrink-0" strokeWidth={1.5} />
                <span>You qualified for free express shipping</span>
              </span>
            )}
            <span className="font-semibold text-[#5c5952] font-mono tabular-nums">{progressPercent}%</span>
          </div>
          <div className="w-full bg-[#e4e2da] h-1.5 rounded-full overflow-hidden">
            <div
              className="h-full transition-[width] duration-300"
              style={{ width: `${progressPercent}%`, backgroundColor: globalSettings.colors.primary }}
            />
          </div>
        </div>

        {/* Cart Item List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {items.length === 0 ? (
            <div className="py-16 text-center text-[#5c5952] space-y-3">
              <ShoppingBag className="w-10 h-10 mx-auto text-[#68645b]" strokeWidth={1.5} />
              <p className="text-sm font-medium text-[#5c5952]">Your shopping bag is empty</p>
              <button
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: globalSettings.colors.primary,
                  borderRadius: `${globalSettings.buttons.borderRadius}px`,
                }}
              >
                Start browsing
              </button>
            </div>
          ) : (
            items.map((item) => {
              const img = item.product.images[0]?.url || "https://images.unsplash.com/photo-1523381294911-8d3cead13475?q=80&w=200&auto=format&fit=crop";
              const price = item.product.salePrice || item.product.price;
              return (
                <div
                  key={`${item.product.id}-${item.variantId || "default"}`}
                  className="flex gap-3.5 p-3 rounded-lg border border-[#e4e2da] bg-[#f7f6f2]"
                >
                  {img && (
                    <img
                      src={img}
                      alt={item.product.name}
                      className="w-16 h-20 object-cover rounded-md bg-[#efeee8] border border-[#e4e2da] shrink-0"
                    />
                  )}
                  <div className="flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-xs font-semibold text-[#1a1917] line-clamp-1">
                          {item.product.name}
                        </h4>
                        <button
                          onClick={() => onRemoveItem(item.product.id, item.variantId)}
                          aria-label={`Remove ${item.product.name}`}
                          className="text-[#68645b] hover:text-[#991b1b] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                      {item.variantName && (
                        <span className="text-[11px] text-[#5c5952]">{item.variantName}</span>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      {/* Quantity Controls */}
                      <div className="flex items-center border border-[#dcd9cf] bg-[#fdfcf9] rounded-md">
                        <button
                          onClick={() => onUpdateQuantity(item.product.id, -1, item.variantId)}
                          className="px-2 py-0.5 text-xs text-[#5c5952] hover:bg-[#efeee8]"
                        >
                          -
                        </button>
                        <span className="px-2 text-xs font-medium font-mono tabular-nums text-[#1a1917]">{item.quantity}</span>
                        <button
                          onClick={() => onUpdateQuantity(item.product.id, 1, item.variantId)}
                          className="px-2 py-0.5 text-xs text-[#5c5952] hover:bg-[#efeee8]"
                        >
                          +
                        </button>
                      </div>

                      <span className="text-xs font-semibold font-mono tabular-nums text-[#1a1917]">
                        {currency} {(price * item.quantity).toLocaleString()}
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
          <div className="p-4 border-t border-[#e4e2da] bg-[#fdfcf9] space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#5c5952]">Estimated total:</span>
              <span className="text-base font-semibold font-mono tabular-nums text-[#1a1917]">
                {currency} {subtotal.toLocaleString()}
              </span>
            </div>

            {/* Primary Action: Direct Online Checkout */}
            <Link
              href={`/s/${storeSlug}/checkout`}
              onClick={onClose}
              className="w-full py-3 px-4 text-xs font-medium text-white flex items-center justify-center gap-2 transition-opacity hover:opacity-90"
              style={{
                backgroundColor: globalSettings.colors.primary,
                borderRadius: `${globalSettings.buttons.borderRadius}px`,
              }}
            >
              <Lock className="w-3.5 h-3.5" strokeWidth={1.5} />
              Proceed to checkout
            </Link>

            {/* Secondary Action: WhatsApp / Quick COD */}
            <a
              href={buildWhatsAppOrderUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 px-4 text-xs font-medium text-[#1a1917] bg-[#efeee8] hover:bg-[#e8e6de] border border-[#dcd9cf] rounded-md flex items-center justify-center gap-2 transition-colors"
            >
              <MessageSquare className="w-3.5 h-3.5 text-[#15803d]" strokeWidth={1.5} />
              Quick order via WhatsApp (COD)
            </a>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#5c5952]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#68645b]" strokeWidth={1.5} />
              <span>Safe delivery • Cash on Delivery • 7-day exchange</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
