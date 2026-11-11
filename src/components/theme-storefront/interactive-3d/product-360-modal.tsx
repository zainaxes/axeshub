"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, ShoppingBag, Check } from "lucide-react";
import { PublicProduct } from "@/lib/types";
import { Product3DViewer } from "./product-3d-viewer";

export interface Product360ModalProps {
  product: PublicProduct | null;
  isOpen: boolean;
  onClose: () => void;
  onAddToCart?: (product: PublicProduct, variantId?: string) => void;
  currency?: string;
}

export function Product360Modal({
  product,
  isOpen,
  onClose,
  onAddToCart,
  currency = "PKR",
}: Product360ModalProps) {
  const [mounted, setMounted] = useState(false);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Lock background scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!mounted || !isOpen || !product) return null;

  const activePrice = product.salePrice || product.price;

  const handleAdd = () => {
    if (onAddToCart) {
      onAddToCart(product, product.variants[0]?.id);
      setAdded(true);
      setTimeout(() => setAdded(false), 2000);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`360 View - ${product.name}`}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#161513]/55 text-[#1a1917] font-sans"
    >
      {/* Background backdrop click */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* Modal Container */}
      <div className="relative w-full max-w-3xl bg-[#fdfcf9] border border-[#dcd9cf] rounded-xl overflow-hidden shadow-xl flex flex-col z-10 max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#e4e2da] bg-[#fdfcf9]">
          <div>
            <span className="text-[11px] font-medium text-[#5c5952] block mb-0.5">
              Interactive 360° studio
            </span>
            <h2 className="text-base sm:text-lg font-semibold text-[#1a1917] tracking-tight truncate max-w-[280px] sm:max-w-md">
              {product.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close 360 view"
            className="p-2 text-[#5c5952] hover:text-[#1a1917] rounded-md hover:bg-[#efeee8] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* 360° Viewer Component */}
        <div className="flex-1 p-3 sm:p-5 overflow-hidden flex flex-col bg-[#f7f6f2]">
          <Product3DViewer
            productName={product.name}
            images={product.images}
            images360={product.images360}
            model3dUrl={product.model3dUrl}
            initialMode={product.model3dUrl ? "model3d" : "spin360"}
            heightClass="h-[360px] sm:h-[460px]"
            showModeTabs={true}
          />
        </div>

        {/* Footer controls & Direct Add To Cart */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-[#e4e2da] bg-[#fdfcf9]">
          <div>
            <span className="text-xs text-[#5c5952] block font-medium">Price</span>
            <span className="text-base sm:text-lg font-semibold text-[#1a1917] font-mono tabular-nums">
              {currency} {activePrice.toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={handleAdd}
            className="px-5 py-2.5 bg-[#1a1917] hover:bg-[#2c2a27] text-[#fdfcf9] font-medium text-xs rounded-md flex items-center gap-2 transition-colors cursor-pointer"
          >
            {added ? (
              <>
                <Check className="w-4 h-4" strokeWidth={1.5} />
                Added to bag
              </>
            ) : (
              <>
                <ShoppingBag className="w-4 h-4" strokeWidth={1.5} />
                Add to bag
              </>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
