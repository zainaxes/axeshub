"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";
import { CommerceContext } from "@/lib/theme-engine/bindings";
import { ProductCard } from "../product-card";
import { PublicProduct } from "@/lib/types";

interface MerchandisingSectionProps {
  sectionId: string;
  type: string;
  settings: Record<string, any>;
  globalSettings: GlobalThemeSettings;
  commerce: CommerceContext;
  onAddToCart?: (product: PublicProduct, variantId?: string) => void;
}

export function MerchandisingSection({
  type,
  settings,
  globalSettings,
  commerce,
  onAddToCart,
}: MerchandisingSectionProps) {
  const storeSlug = commerce.store.slug;
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string>("all");

  // 1. Featured Collection Grid
  if (type === "featured-collection") {
    const heading = settings.heading || "Featured Collection";
    const subheading = settings.subheading || "Engineered pieces ready for immediate delivery.";
    const limit = Number(settings.productLimit) || 8;
    const desktopCols = settings.columnsDesktop || "4";

    const colClass =
      desktopCols === "3"
        ? "grid-cols-2 md:grid-cols-3"
        : desktopCols === "5"
        ? "grid-cols-2 md:grid-cols-3 lg:grid-cols-5"
        : "grid-cols-2 md:grid-cols-3 lg:grid-cols-4";

    // Filter products if category tab selected
    const displayedProducts = (
      activeCategoryFilter === "all"
        ? commerce.products
        : commerce.products.filter(p => p.category?.slug === activeCategoryFilter)
    ).slice(0, limit);

    return (
      <section id="catalog" className="w-full py-16 bg-white border-b border-neutral-200">
        <div
          className="mx-auto px-4 sm:px-6 lg:px-8"
          style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
        >
          {/* Section Header */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
            <div>
              <h2
                className="text-2xl sm:text-3xl font-black text-neutral-950 tracking-tight"
                style={{ fontFamily: globalSettings.typography.headingFont }}
              >
                {heading}
              </h2>
              {subheading && (
                <p className="text-sm text-neutral-500 mt-1 max-w-xl">{subheading}</p>
              )}
            </div>

            {/* Category Filter Pills */}
            {commerce.categories.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  onClick={() => setActiveCategoryFilter("all")}
                  className={`text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded transition-colors ${
                    activeCategoryFilter === "all"
                      ? "bg-neutral-950 text-white"
                      : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
                  }`}
                >
                  All ({commerce.products.length})
                </button>
                {commerce.categories.slice(0, 4).map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setActiveCategoryFilter(c.slug)}
                    className={`text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded whitespace-nowrap transition-colors ${
                      activeCategoryFilter === c.slug
                        ? "bg-neutral-950 text-white"
                        : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Grid */}
          {displayedProducts.length === 0 ? (
            <div className="py-16 text-center text-neutral-400 border border-dashed border-neutral-200 rounded-lg">
              No products found in this category.
            </div>
          ) : (
            <div className={`grid ${colClass} gap-4 sm:gap-6`}>
              {displayedProducts.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  storeSlug={storeSlug}
                  globalSettings={globalSettings}
                  onAddToCart={onAddToCart}
                  showQuickAdd={settings.showQuickAdd !== false}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    );
  }

  // 2. New Drops Showcase (Automatic 30-Day Logic)
  if (type === "new-drops-section") {
    const heading = settings.heading || "Latest Drops";
    const subheading = settings.subheading || "Curated within the past 30 days.";
    const limit = Number(settings.limit) || 6;
    const items = commerce.newDrops.slice(0, limit);

    return (
      <section className="w-full py-16 bg-neutral-950 text-white border-b border-neutral-800">
        <div
          className="mx-auto px-4 sm:px-6 lg:px-8"
          style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
        >
          <div className="flex items-end justify-between mb-8">
            <div>
              <span
                className="inline-flex items-center gap-1.5 text-xs font-bold tracking-widest uppercase mb-1.5"
                style={{ color: globalSettings.colors.accent }}
              >
                <span
                  className="w-2 h-2 rounded-full animate-pulse"
                  style={{ backgroundColor: globalSettings.colors.accent }}
                />
                Live Drop Calendar
              </span>
              <h2
                className="text-2xl sm:text-3xl font-black text-white tracking-tight"
                style={{ fontFamily: globalSettings.typography.headingFont }}
              >
                {heading}
              </h2>
              {subheading && <p className="text-sm text-neutral-400 mt-1">{subheading}</p>}
            </div>

            <Link
              href={`/s/${storeSlug}/new-drops`}
              className="text-xs font-bold uppercase tracking-wider text-neutral-300 hover:text-white flex items-center gap-1 transition-colors"
            >
              View Full Drop <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {items.map((prod) => (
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

  // 3. Single Product Spotlight
  const spotlightProd =
    commerce.products.find((p) => p.id === settings.productId) ||
    commerce.products[0];

  if (!spotlightProd) return null;

  return (
    <section className="w-full py-16 bg-neutral-50 border-b border-neutral-200">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8 max-w-5xl"
        style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
      >
        <div className="bg-white p-6 sm:p-10 rounded-2xl border border-neutral-200 shadow-xl grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          <div className="aspect-[4/5] bg-neutral-100 rounded-xl overflow-hidden">
            <img
              src={spotlightProd.images[0]?.url || "https://images.unsplash.com/photo-1523381294911-8d3cead13475?q=80&w=600&auto=format&fit=crop"}
              alt={spotlightProd.name}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="space-y-5">
            <span
              className="text-xs font-bold tracking-widest uppercase flex items-center gap-1.5"
              style={{ color: globalSettings.colors.accent }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {settings.badge || "FLAGSHIP SELECTION"}
            </span>

            <h3
              className="text-2xl sm:text-3xl font-black text-neutral-950 tracking-tight"
              style={{ fontFamily: globalSettings.typography.headingFont }}
            >
              {settings.customTitle || spotlightProd.name}
            </h3>

            <p className="text-sm text-neutral-600 leading-relaxed">
              {settings.customDescription || spotlightProd.description || "Calibrated heavyweight piece crafted for lifetime wear."}
            </p>

            <div className="text-xl font-bold text-neutral-950">
              PKR {(spotlightProd.salePrice || spotlightProd.price).toLocaleString()}
            </div>

            <div className="pt-2 flex items-center gap-4">
              <button
                onClick={() => onAddToCart && onAddToCart(spotlightProd)}
                className="px-8 py-3.5 text-xs font-bold uppercase tracking-wider text-white shadow-md transition-transform active:scale-95"
                style={{
                  backgroundColor: globalSettings.colors.primary,
                  borderRadius: `${globalSettings.buttons.borderRadius}px`,
                }}
              >
                Add To Bag
              </button>

              <Link
                href={`/s/${storeSlug}/products/${spotlightProd.slug}`}
                className="text-xs font-bold uppercase tracking-wider text-neutral-700 hover:text-neutral-950 flex items-center gap-1"
              >
                View Details <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
