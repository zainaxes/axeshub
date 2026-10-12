"use client";

import React, { useState } from "react";
import Link from "next/link";
import { 
  ShoppingBag, 
  Check, 
  Truck, 
  RefreshCw, 
  ShieldCheck, 
  Share2, 
  Heart,
  ChevronDown,
  ArrowRight
} from "lucide-react";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";
import { CommerceContext } from "@/lib/theme-engine/bindings";
import { PublicProduct } from "@/lib/types";
import { ProductCard } from "../product-card";
import { LiveTryOnModal } from "../virtual-try-on/live-try-on-modal";
import { Product3DViewer } from "../interactive-3d/product-3d-viewer";
import { Product360Modal } from "../interactive-3d/product-360-modal";
import { RotateCw, Box } from "lucide-react";

interface ProductPageSectionProps {
  sectionId: string;
  type: string;
  settings: Record<string, any>;
  globalSettings: GlobalThemeSettings;
  commerce: CommerceContext;
  product?: PublicProduct | null;
  onAddToCart?: (product: PublicProduct, variantId?: string, quantity?: number) => void;
}

export function ProductPageSection({
  type,
  settings,
  globalSettings,
  commerce,
  product,
  onAddToCart,
}: ProductPageSectionProps) {
  // Use active product or fallback
  const p = product || commerce.activeProduct || commerce.products[0];
  const storeSlug = commerce.store.slug;

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState(p?.variants[0]?.id || "");
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [activeTab, setActiveTab] = useState<"desc" | "care" | "shipping">("desc");
  const [tryOnOpen, setTryOnOpen] = useState(false);
  const [is360ModalOpen, setIs360ModalOpen] = useState(false);
  const [mediaViewMode, setMediaViewMode] = useState<"gallery" | "3d_360">("gallery");

  if (!p) {
    return (
      <div className="py-24 text-center text-neutral-600">
        No product selected for preview.
      </div>
    );
  }

  // 1. Related Recommendations Section
  if (type === "product-recommendations") {
    const heading = settings.heading || "Complete The Look";
    const limit = Number(settings.limit) || 4;
    const related = commerce.products
      .filter((item) => item.id !== p.id)
      .slice(0, limit);

    if (related.length === 0) return null;

    return (
      <section className="w-full py-16 bg-neutral-50/60 border-t border-neutral-200">
        <div
          className="mx-auto px-4 sm:px-6 lg:px-8"
          style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
        >
          <div className="flex items-center justify-between mb-8">
            <h2
              className="text-2xl font-black text-neutral-950 tracking-tight"
              style={{ fontFamily: globalSettings.typography.headingFont }}
            >
              {heading}
            </h2>
            <Link
              href={`/s/${storeSlug}#catalog`}
              className="text-xs font-bold uppercase tracking-wider text-neutral-500 hover:text-neutral-950 flex items-center gap-1"
            >
              Explore Catalogue <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            {related.map((prod) => (
              <ProductCard
                key={prod.id}
                product={prod}
                storeSlug={storeSlug}
                globalSettings={globalSettings}
                onAddToCart={onAddToCart}
              />
            ))}
          </div>
        </div>
      </section>
    );
  }

  // 2. Main Product Showcase & Purchase Controls
  const images = p.images || [];
  const primaryImg = images[activeImageIdx]?.url || "https://images.unsplash.com/photo-1523381294911-8d3cead13475?q=80&w=800&auto=format&fit=crop";

  const hasDiscount = p.salePrice && p.salePrice < p.price;
  const discountPercent = hasDiscount
    ? Math.round(((p.price - p.salePrice!) / p.price) * 100)
    : 0;

  const handleAdd = () => {
    if (onAddToCart) {
      onAddToCart(p, selectedVariantId, quantity);
    }
    setAdded(true);
    setTimeout(() => setAdded(false), 2500);
  };

  const galleryLayout = settings.galleryLayout || "stacked"; // stacked | thumbnails | grid

  return (
    <section className="w-full py-8 sm:py-12 bg-white">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8"
        style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
      >
        {/* Breadcrumb Navigation */}
        <nav className="mb-6 flex items-center gap-2 text-xs text-neutral-600">
          <Link href={`/s/${storeSlug}`} className="hover:text-neutral-700">Home</Link>
          <span>/</span>
          {p.category && (
            <>
              <Link href={`/s/${storeSlug}/collections/${p.category.slug}`} className="hover:text-neutral-700">
                {p.category.name}
              </Link>
              <span>/</span>
            </>
          )}
          <span className="text-neutral-800 font-medium truncate max-w-[200px]">{p.name}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-start">
          {/* Left Column: Media Gallery */}
          <div className="lg:col-span-7 space-y-4">
            {/* Gallery / 360 & 3D Interactive Studio Switcher */}
            <div className="flex items-center justify-between pb-1">
              <div className="flex items-center gap-1.5 p-1 bg-neutral-100 rounded-xl border border-neutral-200">
                <button
                  type="button"
                  onClick={() => setMediaViewMode("gallery")}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    mediaViewMode === "gallery"
                      ? "bg-white text-neutral-900 shadow-xs"
                      : "text-neutral-500 hover:text-neutral-900"
                  }`}
                >
                  Gallery Photos
                </button>
                <button
                  type="button"
                  onClick={() => setMediaViewMode("3d_360")}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                    mediaViewMode === "3d_360"
                      ? "bg-neutral-900 text-white shadow-xs"
                      : "text-neutral-500 hover:text-neutral-900"
                  }`}
                >
                  <RotateCw className="w-3.5 h-3.5 text-emerald-500" />
                  360° &amp; 3D Studio
                  {(p.model3dUrl || (p.images360 && p.images360.length > 0)) && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  )}
                </button>
              </div>

              {mediaViewMode === "3d_360" && p.model3dUrl && (
                <span className="text-[11px] font-bold text-amber-600 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full flex items-center gap-1">
                  <Box className="w-3 h-3" /> 3D Model Active
                </span>
              )}
            </div>

            {mediaViewMode === "3d_360" ? (
              <Product3DViewer
                productName={p.name}
                images={images}
                images360={p.images360}
                model3dUrl={p.model3dUrl}
                heightClass="aspect-[4/5] min-h-[460px]"
                showModeTabs={true}
              />
            ) : galleryLayout === "stacked" ? (
              <div className="space-y-4">
                {images.length > 0 ? (
                  images.map((img, idx) => (
                    <div
                      key={img.id || idx}
                      className="aspect-[4/5] bg-neutral-100 rounded-xl overflow-hidden shadow-xs border border-neutral-100"
                    >
                      <img
                        src={img.url}
                        alt={img.altText || `${p.name} - Image ${idx + 1}`}
                        className="w-full h-full object-cover object-center"
                        loading={idx === 0 ? "eager" : "lazy"}
                      />
                    </div>
                  ))
                ) : (
                  <div className="aspect-[4/5] bg-neutral-100 rounded-xl flex items-center justify-center text-neutral-600">
                    No Images Available
                  </div>
                )}
              </div>
            ) : (
              // Thumbnail + Main Stage Layout
              <div className="space-y-4">
                <div className="aspect-[4/5] bg-neutral-100 rounded-xl overflow-hidden shadow-xs border border-neutral-100">
                  <img
                    src={primaryImg}
                    alt={p.name}
                    className="w-full h-full object-cover object-center transition-all duration-300"
                  />
                </div>
                {images.length > 1 && (
                  <div className="flex gap-3 overflow-x-auto pb-2">
                    {images.map((img, idx) => (
                      <button
                        key={img.id || idx}
                        onClick={() => setActiveImageIdx(idx)}
                        className={`w-20 aspect-square rounded-lg overflow-hidden border-2 transition-all shrink-0 ${
                          activeImageIdx === idx ? "border-neutral-950 scale-95" : "border-neutral-200 opacity-70 hover:opacity-100"
                        }`}
                      >
                        <img src={img.url} alt="" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Product Information & Purchase Controls (Sticky) */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
            <div>
              {p.category && (
                <span className="text-xs font-bold uppercase tracking-widest text-neutral-600 block mb-1">
                  {p.category.name}
                </span>
              )}
              <h1
                className="text-2xl sm:text-3xl lg:text-4xl font-black text-neutral-950 tracking-tight leading-tight"
                style={{ fontFamily: globalSettings.typography.headingFont }}
              >
                {p.name}
              </h1>

              {/* Pricing */}
              <div className="mt-3 flex items-baseline gap-3">
                <span className="text-2xl font-black text-neutral-950">
                  PKR {(p.salePrice || p.price).toLocaleString()}
                </span>
                {hasDiscount && (
                  <>
                    <span className="text-base text-neutral-600 line-through">
                      PKR {p.price.toLocaleString()}
                    </span>
                    <span
                      className="text-xs font-bold text-white px-2 py-0.5 rounded uppercase"
                      style={{ backgroundColor: globalSettings.colors.saleBadge }}
                    >
                      Save {discountPercent}%
                    </span>
                  </>
                )}
              </div>

              {/* Stock Warning */}
              {p.stock <= 5 && p.stock > 0 && (
                <div className="mt-2 text-xs font-semibold text-amber-600 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                  Only {p.stock} units remaining in stock. Fast dispatch.
                </div>
              )}
            </div>

            {/* Variant Picker (Sizes / Colors) */}
            {p.variants && p.variants.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-neutral-100">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-neutral-900 uppercase tracking-wider">Select Option</span>
                  <span className="text-neutral-500 font-medium">
                    {p.variants.find((v) => v.id === selectedVariantId)?.name || p.variants[0].name}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {p.variants.map((v) => {
                    const isSelected = selectedVariantId === v.id;
                    return (
                      <button
                        key={v.id}
                        onClick={() => setSelectedVariantId(v.id)}
                        className={`px-4 py-2 text-xs font-bold uppercase tracking-wider border transition-all ${
                          isSelected
                            ? "bg-neutral-950 text-white border-neutral-950 shadow-xs"
                            : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400"
                        }`}
                        style={{ borderRadius: `${globalSettings.buttons.borderRadius}px` }}
                      >
                        {v.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity Selector & Action Button */}
            <div className="space-y-3 pt-2">
              <div className="flex gap-3">
                <div className="flex items-center border border-neutral-300 rounded-lg px-2 bg-neutral-50">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="p-2 text-neutral-600 hover:text-black font-bold"
                  >
                    -
                  </button>
                  <span className="px-3 text-sm font-bold text-neutral-900">{quantity}</span>
                  <button
                    onClick={() => setQuantity(quantity + 1)}
                    className="p-2 text-neutral-600 hover:text-black font-bold"
                  >
                    +
                  </button>
                </div>

                <button
                  onClick={handleAdd}
                  disabled={p.stock <= 0}
                  className="flex-1 py-4 px-6 text-xs font-bold uppercase tracking-wider text-white shadow-xl transition-transform active:scale-95 disabled:opacity-50 disabled:pointer-events-none flex items-center justify-center gap-2"
                  style={{
                    backgroundColor: added ? globalSettings.colors.success : globalSettings.colors.primary,
                    borderRadius: `${globalSettings.buttons.borderRadius}px`,
                  }}
                >
                  {added ? (
                    <>
                      <Check className="w-4 h-4" /> Added To Cart
                    </>
                  ) : p.stock <= 0 ? (
                    "Sold Out"
                  ) : (
                    <>
                      <ShoppingBag className="w-4 h-4" /> Add To Bag • PKR {((p.salePrice || p.price) * quantity).toLocaleString()}
                    </>
                  )}
                </button>
              </div>

              {/* Interactive Actions: 360° / 3D Studio & Virtual Try-On */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setIs360ModalOpen(true)}
                  aria-haspopup="dialog"
                  aria-expanded={is360ModalOpen}
                  aria-label={`Open interactive 360 studio for ${p.name}`}
                  className="w-full min-h-[46px] py-3 px-3 text-xs font-bold uppercase tracking-wider text-black bg-[#e9e9e0] hover:bg-[#e9e9e0]/80 border border-black/20 hover:border-black transition-colors flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black cursor-pointer"
                  style={{ borderRadius: `${globalSettings.buttons.borderRadius}px` }}
                >
                  <RotateCw className="w-3.5 h-3.5 text-black" />
                  360° Studio
                </button>

                <button
                  type="button"
                  onClick={() => setTryOnOpen(true)}
                  aria-haspopup="dialog"
                  aria-expanded={tryOnOpen}
                  aria-label={`Open real-time virtual try-on for ${p.name}`}
                  className="w-full min-h-[46px] py-3 px-3 text-xs font-bold uppercase tracking-widest text-black bg-white hover:bg-[#e9e9e0] border border-black/20 hover:border-black transition-colors flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black cursor-pointer"
                  style={{ borderRadius: `${globalSettings.buttons.borderRadius}px` }}
                >
                  Virtual Try-On
                </button>
              </div>

              {/* Direct WhatsApp Ordering */}
              <a
                href={`https://wa.me/${(commerce.store.whatsappNumber || "923215925249").replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                  `Hi, I want to order "${p.name}" (Qty: ${quantity}, Price: PKR ${(p.salePrice || p.price) * quantity}). Please confirm availability.`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="w-full py-3 px-4 text-xs font-bold uppercase tracking-wider text-neutral-900 bg-neutral-100 hover:bg-neutral-200 border border-neutral-300 flex items-center justify-center gap-2 rounded-lg transition-colors"
              >
                Instant Order via WhatsApp Concierge
              </a>
            </div>

            {/* Guarantee Strips */}
            <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200/80 space-y-2.5 text-xs text-neutral-600">
              <div className="flex items-center gap-2.5 font-medium">
                <Truck
                  className="w-4 h-4 shrink-0"
                  style={{ color: globalSettings.colors.accent }}
                />
                <span>Express courier dispatch in 24-48 hours across Pakistan</span>
              </div>
              <div className="flex items-center gap-2.5 font-medium">
                <ShieldCheck
                  className="w-4 h-4 shrink-0"
                  style={{ color: globalSettings.colors.accent }}
                />
                <span>100% Cash on Delivery available at your doorstep</span>
              </div>
              <div className="flex items-center gap-2.5 font-medium">
                <RefreshCw
                  className="w-4 h-4 shrink-0"
                  style={{ color: globalSettings.colors.accent }}
                />
                <span>Hassle-free 7-day doorstep size replacement guaranteed</span>
              </div>
            </div>

            {/* Information Tabs & Accordions */}
            <div className="border-t border-neutral-200 pt-4 space-y-3">
              <div className="flex border-b border-neutral-200">
                <button
                  onClick={() => setActiveTab("desc")}
                  className={`pb-2.5 text-xs font-bold uppercase tracking-wider transition-colors border-b-2 mr-6 ${
                    activeTab === "desc" ? "border-neutral-950 text-neutral-950" : "border-transparent text-neutral-600 hover:text-neutral-700"
                  }`}
                >
                  Description
                </button>
                {p.productCare && (
                  <button
                    onClick={() => setActiveTab("care")}
                    className={`pb-2.5 text-xs font-bold uppercase tracking-wider transition-colors border-b-2 mr-6 ${
                      activeTab === "care" ? "border-neutral-950 text-neutral-950" : "border-transparent text-neutral-600 hover:text-neutral-700"
                    }`}
                  >
                    Fabric &amp; Care
                  </button>
                )}
                <button
                  onClick={() => setActiveTab("shipping")}
                  className={`pb-2.5 text-xs font-bold uppercase tracking-wider transition-colors border-b-2 ${
                    activeTab === "shipping" ? "border-neutral-950 text-neutral-950" : "border-transparent text-neutral-600 hover:text-neutral-700"
                  }`}
                >
                  Shipping &amp; COD
                </button>
              </div>

              <div className="text-xs sm:text-sm text-neutral-600 leading-relaxed pt-2">
                {activeTab === "desc" && (
                  <div className="whitespace-pre-line">{p.description || p.overview || "Engineered for daily luxury and comfort."}</div>
                )}
                {activeTab === "care" && (
                  <div className="whitespace-pre-line">{p.productCare}</div>
                )}
                {activeTab === "shipping" && (
                  <div>
                    Standard courier transit takes 2-4 business days via Trax, Leopards, or TCS. Cash on delivery is supported for all postal codes.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Real-time in-browser Virtual Try-on Modal */}
      <LiveTryOnModal
        isOpen={tryOnOpen}
        onClose={() => setTryOnOpen(false)}
        product={p}
        selectedVariantId={selectedVariantId}
        onSelectVariant={(varId) => setSelectedVariantId(varId)}
        onAddToCart={onAddToCart}
        currency="PKR"
      />

      {/* Interactive 360° Studio Modal */}
      <Product360Modal
        isOpen={is360ModalOpen}
        onClose={() => setIs360ModalOpen(false)}
        product={p}
        onAddToCart={onAddToCart}
        currency="PKR"
      />
    </section>
  );
}
