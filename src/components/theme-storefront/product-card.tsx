"use client";

import React, { useState } from "react";
import Link from "next/link";
import { PublicProduct } from "@/lib/types";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";
import { ShoppingBag, Eye, Check, RotateCw } from "lucide-react";
import { LiveTryOnModal } from "./virtual-try-on/live-try-on-modal";
import { Product360Modal } from "./interactive-3d/product-360-modal";

interface ProductCardProps {
  product: PublicProduct;
  storeSlug: string;
  globalSettings: GlobalThemeSettings;
  onAddToCart?: (product: PublicProduct, variantId?: string) => void;
  showQuickAdd?: boolean;
}

export function ProductCard({
  product,
  storeSlug,
  globalSettings,
  onAddToCart,
  showQuickAdd = true,
}: ProductCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [selectedVariant, setSelectedVariant] = useState(product.variants[0]?.id || "");
  const [added, setAdded] = useState(false);
  const [isTryOnOpen, setIsTryOnOpen] = useState(false);
  const [is360Open, setIs360Open] = useState(false);

  const images = product.images || [];
  const primaryImage = images[0]?.url || "https://images.unsplash.com/photo-1523381294911-8d3cead13475?q=80&w=600&auto=format&fit=crop";
  const secondaryImage = images[1]?.url || primaryImage;

  const hasDiscount = product.salePrice && product.salePrice < product.price;
  const discountPercent = hasDiscount
    ? Math.round(((product.price - product.salePrice!) / product.price) * 100)
    : 0;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onAddToCart) {
      onAddToCart(product, selectedVariant);
    }
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  const cardStyle = globalSettings.productCards;
  const aspectRatioClass =
    cardStyle.aspectRatio === "1:1"
      ? "aspect-square"
      : cardStyle.aspectRatio === "4:5"
      ? "aspect-[4/5]"
      : "aspect-[3/4]";

  return (
    <div
      className="group flex flex-col h-full relative"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Product Image Stage */}
      <div
        className={`relative w-full overflow-hidden bg-neutral-100 ${aspectRatioClass} block rounded-[var(--btn-radius,4px)]`}
        style={{ borderRadius: `${Math.min(globalSettings.buttons.borderRadius, 12)}px` }}
      >
        <Link
          href={`/s/${storeSlug}/products/${product.slug}`}
          className="block w-full h-full"
        >
          <img
            src={isHovered && cardStyle.showSecondImageOnHover ? secondaryImage : primaryImage}
            alt={product.name}
            className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
            loading="lazy"
          />

          {/* Badges */}
          <div className="absolute top-2.5 left-2.5 flex flex-col gap-1.5 z-10 pointer-events-none">
            {hasDiscount && cardStyle.showBadges && (
              <span
                className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 text-white shadow-xs"
                style={{ backgroundColor: globalSettings.colors.saleBadge }}
              >
                -{discountPercent}%
              </span>
            )}
            {product.stock <= 3 && product.stock > 0 && (
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-amber-500 text-black shadow-xs">
                Low Stock
              </span>
            )}
          </div>
        </Link>

        {/* Interactive Actions: 360° & Try-On Pill Buttons - Outside Link */}
        <div className="absolute top-2.5 right-2.5 z-30 pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIs360Open(true);
            }}
            aria-label={`360 view for ${product.name}`}
            className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider bg-black hover:bg-black/85 text-white rounded-full shadow-sm border border-[#e9e9e0] transition-transform active:scale-95 cursor-pointer flex items-center gap-1"
          >
            <RotateCw className="w-2.5 h-2.5 text-white" />
            360°
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsTryOnOpen(true);
            }}
            aria-label={`Virtual Try-On for ${product.name}`}
            className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider bg-white hover:bg-[#e9e9e0] text-black rounded-full shadow-sm border border-black/20 transition-transform active:scale-95 cursor-pointer"
          >
            Try On
          </button>
        </div>

        {/* Quick Add Overlay Button on Desktop - Outside Link */}
        {showQuickAdd && cardStyle.showQuickAdd && (
          <div className="absolute inset-x-2.5 bottom-2.5 z-20 opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 hidden sm:block pointer-events-auto">
            <button
              type="button"
              onClick={handleQuickAdd}
              className="w-full py-2.5 px-3 text-xs font-bold tracking-wider uppercase flex items-center justify-center gap-1.5 shadow-lg transition-transform active:scale-95 text-white cursor-pointer"
              style={{
                backgroundColor: added ? globalSettings.colors.success : globalSettings.colors.primary,
                borderRadius: `${globalSettings.buttons.borderRadius}px`,
              }}
            >
              {added ? (
                <>
                  <Check className="w-3.5 h-3.5" /> Added to Cart
                </>
              ) : (
                <>
                  <ShoppingBag className="w-3.5 h-3.5" /> Quick Add
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Product Information */}
      <div className="pt-3 pb-1 flex flex-col flex-1">
        {product.category && (
          <span className="text-[11px] font-medium tracking-wider uppercase text-neutral-600 mb-0.5">
            {product.category.name}
          </span>
        )}

        <Link
          href={`/s/${storeSlug}/products/${product.slug}`}
          className="text-sm font-semibold text-neutral-900 group-hover:underline line-clamp-2 leading-snug transition-colors"
        >
          {product.name}
        </Link>

        {/* Pricing */}
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="text-sm font-bold text-neutral-950">
            PKR {(product.salePrice || product.price).toLocaleString()}
          </span>
          {hasDiscount && (
            <span className="text-xs text-neutral-600 line-through">
              PKR {product.price.toLocaleString()}
            </span>
          )}
        </div>

        {/* Variants Swatches if enabled */}
        {cardStyle.showSwatches && product.variants.length > 1 && (
          <div className="mt-2 flex items-center gap-1.5 flex-wrap">
            {product.variants.map((v) => (
              <button
                key={v.id}
                onClick={() => setSelectedVariant(v.id)}
                className={`text-[10px] font-medium px-1.5 py-0.5 border transition-colors ${
                  selectedVariant === v.id
                    ? "border-neutral-950 bg-neutral-950 text-white"
                    : "border-neutral-200 text-neutral-600 hover:border-neutral-400"
                }`}
                style={{ borderRadius: `${Math.min(globalSettings.buttons.borderRadius, 4)}px` }}
              >
                {v.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Live Virtual Try-On Modal */}
      <LiveTryOnModal
        isOpen={isTryOnOpen}
        onClose={() => setIsTryOnOpen(false)}
        product={product}
        storeSlug={storeSlug}
        onAddToCart={onAddToCart}
      />

      {/* Interactive 360° Studio Modal */}
      <Product360Modal
        isOpen={is360Open}
        onClose={() => setIs360Open(false)}
        product={product}
        onAddToCart={onAddToCart}
      />
    </div>
  );
}
