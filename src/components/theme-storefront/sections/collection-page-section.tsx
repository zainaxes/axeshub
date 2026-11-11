"use client";

import React, { useState } from "react";
import { ArrowUpDown } from "lucide-react";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";
import { CommerceContext } from "@/lib/theme-engine/bindings";
import { PublicProduct, PublicCategory } from "@/lib/types";
import { ProductCard } from "../product-card";

interface CollectionPageSectionProps {
  sectionId: string;
  type: string;
  settings: Record<string, any>;
  globalSettings: GlobalThemeSettings;
  commerce: CommerceContext;
  category?: PublicCategory | null;
  onAddToCart?: (product: PublicProduct, variantId?: string) => void;
}

export function CollectionPageSection({
  type,
  settings,
  globalSettings,
  commerce,
  category,
  onAddToCart,
}: CollectionPageSectionProps) {
  const storeSlug = commerce.store.slug;
  const cat = category || commerce.activeCategory || {
    id: "all",
    name: "Complete collection",
    slug: "all",
    imageUrl: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?q=80&w=1600&auto=format&fit=crop",
    sortOrder: 0,
  };

  // 1. Collection Hero Banner
  if (type === "collection-hero") {
    const showImage = settings.showImage !== false;
    const bgImage = cat.imageUrl || "https://images.unsplash.com/photo-1441986300917-64674bd600d8?q=80&w=1600&auto=format&fit=crop";
    const overlayStrength = settings.overlayStrength ?? 40;

    const eyebrow = settings.eyebrow || "Collection";
    const heroTitle = settings.title || cat.name;
    const heroSubtitle =
      settings.subtitle ||
      "Tailored pieces available with cash on delivery nationwide.";

    return (
      <section className="relative w-full py-16 sm:py-24 bg-[#161513] text-[#efe9de] overflow-hidden">
        {showImage && (
          <>
            <img src={bgImage} alt={heroTitle} className="absolute inset-0 w-full h-full object-cover object-center" />
            <div className="absolute inset-0" style={{ backgroundColor: `rgba(22, 21, 19, ${overlayStrength / 100})` }} />
          </>
        )}

        <div
          className="relative z-10 mx-auto px-4 sm:px-6 lg:px-8 text-center max-w-2xl"
          style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
        >
          <span
            className="text-xs font-medium block mb-2"
            style={{ color: globalSettings.colors.accent }}
          >
            {eyebrow}
          </span>
          <h1
            className="text-3xl sm:text-5xl font-semibold text-white tracking-tight"
            style={{ fontFamily: globalSettings.typography.headingFont }}
          >
            {heroTitle}
          </h1>
          <p className="mt-3 text-sm text-[#efe9de]/90 max-w-lg mx-auto">
            {heroSubtitle}
          </p>
        </div>
      </section>
    );
  }

  // 2. Collection Filterable Grid
  const [sortBy, setSortBy] = useState<"featured" | "price-asc" | "price-desc" | "newest">("featured");
  const [priceMax] = useState<number>(50000);

  // Filter products belonging to this category (or all if cat.id === 'all')
  let filtered = cat.id === "all"
    ? [...commerce.products]
    : commerce.products.filter(p => p.category?.id === cat.id || p.category?.slug === cat.slug);

  // Apply Price Filter
  filtered = filtered.filter(p => (p.salePrice || p.price) <= priceMax);

  // Apply Sorting
  if (sortBy === "price-asc") {
    filtered.sort((a, b) => (a.salePrice || a.price) - (b.salePrice || b.price));
  } else if (sortBy === "price-desc") {
    filtered.sort((a, b) => (b.salePrice || b.price) - (a.salePrice || a.price));
  }

  const columns = settings.columns || "4";
  const colClass = columns === "3" ? "grid-cols-2 md:grid-cols-3" : "grid-cols-2 md:grid-cols-3 lg:grid-cols-4";

  return (
    <section className="w-full py-12 bg-[#fdfcf9]">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8"
        style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
      >
        {/* Controls Bar: Sort, Filter, Item Count */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 mb-8 border-b border-[#e4e2da] gap-4">
          <div className="text-xs font-medium text-[#5c5952] font-mono tabular-nums">
            Showing <strong className="font-semibold text-[#1a1917]">{filtered.length}</strong> products
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#68645b]" strokeWidth={1.5} />
              <label htmlFor="collection-sort-select" className="text-xs font-medium text-[#1a1917]">Sort:</label>
              <select
                id="collection-sort-select"
                aria-label="Sort products by"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="text-xs font-medium bg-[#efeee8] border border-[#dcd9cf] rounded-md px-2.5 py-1.5 text-[#1a1917] focus:outline-none focus:border-[#1a1917]"
              >
                <option value="featured">Featured</option>
                <option value="price-asc">Price: Low to high</option>
                <option value="price-desc">Price: High to low</option>
                <option value="newest">Newest first</option>
              </select>
            </div>
          </div>
        </div>

        {/* Product Grid */}
        {filtered.length === 0 ? (
          <div className="py-20 text-center text-[#5c5952] border border-dashed border-[#dcd9cf] rounded-lg bg-[#f7f6f2]/60">
            No products found matching your current filter.
          </div>
        ) : (
          <div className={`grid ${colClass} gap-4 sm:gap-6`}>
            {filtered.map((prod) => (
              <ProductCard
                key={prod.id}
                product={prod}
                storeSlug={storeSlug}
                globalSettings={globalSettings}
                onAddToCart={onAddToCart}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
