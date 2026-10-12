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
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200 text-black font-sans"
    >
      {/* Background backdrop click */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* Modal Container */}
      <div className="relative w-full max-w-3xl bg-white border border-[#e9e9e0] rounded-3xl overflow-hidden shadow-2xl flex flex-col z-10 max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#e9e9e0] bg-white">
          <div>
            <span className="text-[10px] font-bold tracking-widest uppercase text-black/60 block mb-0.5">
              Interactive 360° Studio
            </span>
            <h2 className="text-base sm:text-lg font-black text-black tracking-tight truncate max-w-[280px] sm:max-w-md">
              {product.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close 360 view"
            className="p-2 text-black/70 hover:text-black rounded-full hover:bg-[#e9e9e0] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 360° Viewer Component */}
        <div className="flex-1 p-3 sm:p-5 overflow-hidden flex flex-col bg-[#e9e9e0]/30">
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
        <div className="flex items-center justify-between px-6 py-4 border-t border-[#e9e9e0] bg-white">
          <div>
            <span className="text-xs text-black/60 block font-medium">Price</span>
            <span className="text-base sm:text-lg font-black text-black">
              {currency} {activePrice.toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={handleAdd}
            className="px-6 py-3 bg-black hover:bg-black/85 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-lg flex items-center gap-2 transition-transform active:scale-95 cursor-pointer"
          >
            {added ? (
              <>
                <Check className="w-4 h-4 text-white" />
                Added to Bag
              </>
            ) : (
              <>
                <ShoppingBag className="w-4 h-4" />
                Add to Bag
              </>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
