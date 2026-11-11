"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";
import { CommerceContext } from "@/lib/theme-engine/bindings";
import { ProductCard } from "../product-card";
import { PublicProduct } from "@/lib/types";
import { ensureAccentContrastOnLight, ensureDarkBgForWhiteText } from "@/lib/theme-engine/contrast";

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
    const heading = settings.heading || "Featured collection";
    const subheading = settings.subheading || "Tailored pieces ready for immediate delivery.";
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
      <section id="catalog" className="w-full py-16 bg-[#fdfcf9] border-b border-[#e4e2da]">
        <div
          className="mx-auto px-4 sm:px-6 lg:px-8"
          style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
        >
          {/* Section Header */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
            <div>
              <h2
                className="text-2xl sm:text-3xl font-semibold text-[#1a1917] tracking-tight"
                style={{ fontFamily: globalSettings.typography.headingFont }}
              >
                {heading}
              </h2>
              {subheading && (
                <p className="text-sm text-[#5c5952] mt-1 max-w-xl">{subheading}</p>
              )}
            </div>

            {/* Category Filter Pills */}
            {commerce.categories.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  onClick={() => setActiveCategoryFilter("all")}
                  className={`text-xs font-medium px-3 py-1.5 rounded-md transition-colors tabular-nums ${
                    activeCategoryFilter === "all"
                      ? "bg-[#1a1917] text-[#fdfcf9]"
                      : "bg-[#efeee8] text-[#5c5952] hover:bg-[#e8e6de] hover:text-[#1a1917]"
                  }`}
                >
                  All ({commerce.products.length})
                </button>
                {commerce.categories.slice(0, 4).map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setActiveCategoryFilter(c.slug)}
                    className={`text-xs font-medium px-3 py-1.5 rounded-md whitespace-nowrap transition-colors ${
                      activeCategoryFilter === c.slug
                        ? "bg-[#1a1917] text-[#fdfcf9]"
                        : "bg-[#efeee8] text-[#5c5952] hover:bg-[#e8e6de] hover:text-[#1a1917]"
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
            <div className="py-16 text-center text-[#5c5952] border border-dashed border-[#dcd9cf] rounded-lg bg-[#f7f6f2]/60">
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
    const heading = settings.heading || "Latest drops";
    const subheading = settings.subheading || "Released within the past 30 days.";
    const limit = Number(settings.limit) || 6;
    const items = commerce.newDrops.slice(0, limit);

    return (
      <section className="w-full py-16 bg-[#161513] text-[#efe9de] border-b border-[#262421]">
        <div
          className="mx-auto px-4 sm:px-6 lg:px-8"
          style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <span
                className="inline-flex items-center gap-1.5 text-xs font-medium mb-1.5"
                style={{ color: globalSettings.colors.accent }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: globalSettings.colors.accent }}
                />
                Live drop calendar
              </span>
              <h2
                className="text-2xl sm:text-3xl font-semibold text-[#efe9de] tracking-tight"
                style={{ fontFamily: globalSettings.typography.headingFont }}
              >
                {heading}
              </h2>
              {subheading && <p className="text-sm text-[#b0a99d] mt-1">{subheading}</p>}
            </div>

            <Link
              href={`/s/${storeSlug}/new-drops`}
              className="text-xs font-medium text-[#efe9de] hover:text-white flex items-center gap-1 transition-colors"
            >
              <span>View full drop</span>
              <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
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
    <section className="w-full py-16 bg-[#f7f6f2] border-b border-[#e4e2da]">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8 max-w-5xl"
        style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
      >
        <div className="bg-[#fdfcf9] p-6 sm:p-10 rounded-lg border border-[#e4e2da] grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          <div className="aspect-[4/5] bg-[#efeee8] rounded-md overflow-hidden border border-[#e4e2da]">
            <img
              src={spotlightProd.images[0]?.url || "https://images.unsplash.com/photo-1523381294911-8d3cead13475?q=80&w=600&auto=format&fit=crop"}
              alt={spotlightProd.name}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="space-y-5">
            <span
              className="text-xs font-medium flex items-center gap-1.5"
              style={{ color: ensureAccentContrastOnLight(globalSettings.colors.accent, "#fdfcf9") }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: ensureAccentContrastOnLight(globalSettings.colors.accent, "#fdfcf9") }}
              />
              {settings.badge || "Flagship selection"}
            </span>

            <h3
              className="text-2xl sm:text-3xl font-semibold text-[#1a1917] tracking-tight"
              style={{ fontFamily: globalSettings.typography.headingFont }}
            >
              {settings.customTitle || spotlightProd.name}
            </h3>

            <p className="text-sm text-[#5c5952] leading-relaxed">
              {settings.customDescription || spotlightProd.description || "Heavyweight tailored piece built for everyday wear."}
            </p>

            <div className="text-xl font-semibold font-mono tabular-nums text-[#1a1917]">
              PKR {(spotlightProd.salePrice || spotlightProd.price).toLocaleString()}
            </div>

            <div className="pt-2 flex items-center gap-4">
              <button
                onClick={() => onAddToCart && onAddToCart(spotlightProd)}
                className="px-7 py-3 text-xs font-medium text-white transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: globalSettings.colors.primary,
                  borderRadius: `${globalSettings.buttons.borderRadius}px`,
                }}
              >
                Add to bag
              </button>

              <Link
                href={`/s/${storeSlug}/products/${spotlightProd.slug}`}
                className="text-xs font-medium text-[#5c5952] hover:text-[#1a1917] flex items-center gap-1"
              >
                <span>View details</span>
                <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
