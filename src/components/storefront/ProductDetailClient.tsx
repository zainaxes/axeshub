"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { 
  ShoppingBag, 
  Check, 
  Truck, 
  ShieldCheck, 
  RefreshCw, 
  ChevronRight, 
  ArrowRight,
  Zap
} from "lucide-react";
import { addToStorefrontCart } from "./cart-store";
import type { ShopProduct } from "./ShopCatalogClient";

export interface ProductDetailData {
  id: string;
  name: string;
  slug: string;
  price: number;
  salePrice?: number | null;
  description?: string | null;
  categoryName?: string | null;
  images: string[];
  variants: Array<{ id: string; name: string; price?: number }>;
}

interface ProductDetailClientProps {
  storeSlug: string;
  currency?: string;
  product: ProductDetailData;
  relatedProducts: ShopProduct[];
}

export function ProductDetailClient({
  storeSlug,
  currency = "PKR",
  product,
  relatedProducts = [],
}: ProductDetailClientProps) {
  const router = useRouter();
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    product.variants[0]?.id || ""
  );
  const [quantity, setQuantity] = useState(1);
  const [isAdded, setIsAdded] = useState(false);

  const selectedVariant = product.variants.find((v) => v.id === selectedVariantId);
  const effectivePrice = selectedVariant?.price || product.salePrice || product.price;
  const hasSale = product.salePrice && product.salePrice < product.price;
  const activeImage = product.images[activeImageIdx] || null;

  const handleAddToCart = () => {
    addToStorefrontCart(storeSlug, {
      productId: product.id,
      variantId: selectedVariantId || undefined,
      variant: selectedVariant?.name,
      name: product.name,
      price: effectivePrice,
      quantity,
      imageUrl: activeImage || undefined,
    });

    setIsAdded(true);
    setTimeout(() => setIsAdded(false), 2000);
  };

  const handleBuyNow = () => {
    addToStorefrontCart(storeSlug, {
      productId: product.id,
      variantId: selectedVariantId || undefined,
      variant: selectedVariant?.name,
      name: product.name,
      price: effectivePrice,
      quantity,
      imageUrl: activeImage || undefined,
    });
    router.push(`/s/${storeSlug}/checkout`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12 font-sans">
      {/* Breadcrumbs */}
      <nav className="flex items-center gap-2 text-xs text-zinc-400">
        <Link href={`/s/${storeSlug}`} className="hover:text-white transition-colors">
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
        <Link href={`/s/${storeSlug}/shop`} className="hover:text-white transition-colors">
          Shop
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
        <span className="text-zinc-200 truncate max-w-xs">{product.name}</span>
      </nav>

      {/* Main Product Showcase */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14">
        {/* Left: Gallery */}
        <div className="space-y-4">
          <div className="aspect-square bg-[#12121a] border border-white/10 rounded-2xl overflow-hidden relative flex items-center justify-center">
            {activeImage ? (
              <img
                src={activeImage}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="text-zinc-600 text-sm font-mono">No Image Preview</div>
            )}
            {hasSale && (
              <span className="absolute top-4 left-4 px-2.5 py-1 rounded-md bg-emerald-500 text-black text-xs font-bold uppercase tracking-wider">
                Special Offer
              </span>
            )}
          </div>

          {/* Thumbnails */}
          {product.images.length > 1 && (
            <div className="flex items-center gap-3 overflow-x-auto pb-2">
              {product.images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`w-20 h-20 rounded-xl overflow-hidden border-2 transition-all cursor-pointer shrink-0 ${
                    activeImageIdx === idx
                      ? "border-emerald-500 ring-2 ring-emerald-500/20"
                      : "border-white/10 hover:border-white/30"
                  }`}
                >
                  <img src={img} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Product Details & Buying Controls */}
        <div className="space-y-6">
          {product.categoryName && (
            <span className="px-3 py-1 rounded-full text-xs font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
              {product.categoryName}
            </span>
          )}

          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight leading-tight">
            {product.name}
          </h1>

          {/* Pricing */}
          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-bold font-mono text-white">
              {currency} {effectivePrice.toLocaleString()}
            </span>
            {hasSale && (
              <span className="text-lg font-mono text-zinc-500 line-through">
                {currency} {product.price.toLocaleString()}
              </span>
            )}
            <span className="text-xs font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">
              In Stock — Verified Courier Dispatch
            </span>
          </div>

          {/* Variants Selector */}
          {product.variants.length > 1 && (
            <div className="space-y-2 pt-2">
              <label className="text-xs font-medium text-zinc-300">Edition / Variant</label>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariantId(v.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                      selectedVariantId === v.id
                        ? "bg-emerald-500 text-black border-emerald-400 font-semibold"
                        : "bg-zinc-900 border-white/10 text-zinc-300 hover:text-white"
                    }`}
                  >
                    {v.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quantity & CTA Buttons */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-4">
              <div className="flex items-center bg-zinc-900 border border-white/10 rounded-xl px-2 py-1">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-8 h-8 rounded text-zinc-400 hover:text-white flex items-center justify-center font-bold text-base cursor-pointer"
                >
                  -
                </button>
                <span className="w-8 text-center font-mono text-sm text-zinc-200">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="w-8 h-8 rounded text-zinc-400 hover:text-white flex items-center justify-center font-bold text-base cursor-pointer"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                onClick={handleAddToCart}
                className={`flex-1 py-3 px-6 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  isAdded
                    ? "bg-emerald-600 text-white"
                    : "bg-zinc-800 hover:bg-zinc-700 text-white border border-white/10 shadow-sm"
                }`}
              >
                {isAdded ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Added to Cart!</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4 text-emerald-400" />
                    <span>Add to Bag</span>
                  </>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={handleBuyNow}
              className="w-full py-3.5 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-500/20 cursor-pointer"
            >
              <Zap className="w-4 h-4 fill-black" />
              <span>Instant Doorstep Checkout</span>
            </button>
          </div>

          {/* Description */}
          {product.description && (
            <div className="pt-4 border-t border-white/10 space-y-2">
              <h4 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
                Product Overview
              </h4>
              <p className="text-xs text-zinc-400 leading-relaxed whitespace-pre-line">
                {product.description}
              </p>
            </div>
          )}

          {/* Trust Guarantees */}
          <div className="pt-4 border-t border-white/10 grid grid-cols-2 gap-3 text-xs text-zinc-400">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-emerald-400" />
              <span>2-4 Business Days Delivery</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Cash on Delivery Verified</span>
            </div>
            <div className="flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-emerald-400" />
              <span>30-Day Money Back Guarantee</span>
            </div>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <div className="pt-12 border-t border-white/10 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-white tracking-tight">
              Curated Recommendations
            </h2>
            <Link
              href={`/s/${storeSlug}/shop`}
              className="text-xs font-medium text-emerald-400 hover:underline flex items-center gap-1"
            >
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {relatedProducts.slice(0, 4).map((rp) => (
              <Link
                key={rp.id}
                href={`/s/${storeSlug}/products/${rp.slug}`}
                className="group bg-[#12121a] hover:bg-[#161622] border border-white/10 rounded-xl p-3 flex flex-col justify-between transition-colors"
              >
                <div>
                  <div className="aspect-square bg-zinc-900 rounded-lg mb-2 overflow-hidden flex items-center justify-center">
                    {rp.imageUrl ? (
                      <img src={rp.imageUrl} alt={rp.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                    ) : (
                      <span className="text-zinc-600 text-[10px] font-mono">No Image</span>
                    )}
                  </div>
                  <h4 className="text-xs font-semibold text-zinc-200 line-clamp-1 group-hover:text-emerald-400">
                    {rp.name}
                  </h4>
                </div>
                <div className="text-xs font-bold font-mono text-white mt-2">
                  {currency} {(rp.salePrice || rp.price).toLocaleString()}
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
