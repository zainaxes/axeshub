"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowUpDown, SlidersHorizontal, Check } from "lucide-react";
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
    name: "Complete Collection",
    slug: "all",
    imageUrl: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?q=80&w=1600&auto=format&fit=crop",
    sortOrder: 0,
  };

  // 1. Collection Hero Banner
  if (type === "collection-hero") {
    const showImage = settings.showImage !== false;
    const bgImage = cat.imageUrl || "https://images.unsplash.com/photo-1441986300917-64674bd600d8?q=80&w=1600&auto=format&fit=crop";
    const overlayStrength = settings.overlayStrength ?? 40;

    const eyebrow = settings.eyebrow || "CATALOGUE TAXONOMY";
    const heroTitle = settings.title || cat.name;
    const heroSubtitle =
      settings.subtitle ||
      "Architectural silhouettes designed for permanence. Every piece available with cash on delivery nationwide.";

    return (
      <section className="relative w-full py-16 sm:py-24 bg-neutral-900 text-white overflow-hidden">
        {showImage && (
          <>
            <img src={bgImage} alt={heroTitle} className="absolute inset-0 w-full h-full object-cover object-center" />
            <div className="absolute inset-0" style={{ backgroundColor: `rgba(0,0,0, ${overlayStrength / 100})` }} />
          </>
        )}

        <div
          className="relative z-10 mx-auto px-4 sm:px-6 lg:px-8 text-center max-w-2xl"
          style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
        >
          <span
            className="text-xs font-bold uppercase tracking-widest block mb-2"
            style={{ color: globalSettings.colors.accent }}
          >
            {eyebrow}
          </span>
          <h1
            className="text-3xl sm:text-5xl font-black text-white tracking-tight uppercase"
            style={{ fontFamily: globalSettings.typography.headingFont }}
          >
            {heroTitle}
          </h1>
          <p className="mt-3 text-sm text-neutral-200 max-w-lg mx-auto">
            {heroSubtitle}
          </p>
        </div>
      </section>
    );
  }

  // 2. Collection Filterable Grid
  const [sortBy, setSortBy] = useState<"featured" | "price-asc" | "price-desc" | "newest">("featured");
  const [priceMax, setPriceMax] = useState<number>(50000);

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
    <section className="w-full py-12 bg-white">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8"
        style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
      >
        {/* Controls Bar: Sort, Filter, Item Count */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 mb-8 border-b border-neutral-200 gap-4">
          <div className="text-xs font-bold uppercase tracking-wider text-neutral-500">
            Showing <strong className="text-neutral-900">{filtered.length}</strong> Products
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <ArrowUpDown className="w-3.5 h-3.5 text-neutral-500" />
              <label htmlFor="collection-sort-select" className="text-xs font-bold text-neutral-700">Sort:</label>
              <select
                id="collection-sort-select"
                aria-label="Sort products by"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="text-xs font-semibold bg-neutral-50 border border-neutral-200 rounded px-2.5 py-1.5 text-neutral-800 focus:outline-none"
              >
                <option value="featured">Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="newest">Newest First</option>
              </select>
            </div>
          </div>
        </div>

        {/* Product Grid */}
        {filtered.length === 0 ? (
          <div className="py-20 text-center text-neutral-600 border border-dashed border-neutral-200 rounded-xl">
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
