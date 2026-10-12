"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { Search, X, Sparkles, SlidersHorizontal } from "lucide-react";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";
import { CommerceContext } from "@/lib/theme-engine/bindings";
import { PublicProduct } from "@/lib/types";
import { ProductCard } from "../product-card";

interface SearchPageSectionProps {
  sectionId: string;
  type: string;
  settings: Record<string, any>;
  globalSettings: GlobalThemeSettings;
  commerce: CommerceContext;
  initialQuery?: string;
  onAddToCart?: (product: PublicProduct, variantId?: string) => void;
}

export function SearchPageSection({
  settings,
  globalSettings,
  commerce,
  initialQuery = "",
  onAddToCart,
}: SearchPageSectionProps) {
  const storeSlug = commerce.store.slug;
  const allProducts = commerce.products || [];
  const [searchQuery, setSearchQuery] = useState(initialQuery);

  const results = useMemo(() => {
    if (!searchQuery.trim()) return allProducts.slice(0, 8);
    const q = searchQuery.toLowerCase().trim();
    return allProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q) ||
        p.category?.name?.toLowerCase().includes(q)
    );
  }, [allProducts, searchQuery]);

  return (
    <section className="w-full py-10 sm:py-16">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8"
        style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
      >
        {/* Search Input Banner */}
        <div className="max-w-3xl mx-auto text-center mb-10 sm:mb-14">
          <span
            className="text-xs font-bold uppercase tracking-widest block mb-2"
            style={{ color: globalSettings.colors.accent }}
          >
            INTELLIGENT CATALOG SEARCH
          </span>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-neutral-900 dark:text-white uppercase mb-6">
            Find Your Signature Piece
          </h1>

          <div className="relative flex items-center">
            <Search className="w-5 h-5 text-neutral-600 absolute left-4 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by silhouette, fabric, color, or article..."
              className="w-full pl-12 pr-10 py-3.5 rounded-2xl bg-neutral-100 dark:bg-neutral-800 border-none text-sm font-medium focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white focus:outline-none shadow-xs text-neutral-900 dark:text-white"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-4 text-neutral-600 hover:text-neutral-600 dark:hover:text-neutral-200"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-neutral-500">
            <span className="font-semibold text-neutral-700 dark:text-neutral-700">Trending Queries:</span>
            {["Hoodie", "Oversized Tee", "Cargo", "Linen Shirt", "Black"].map((tag) => (
              <button
                key={tag}
                onClick={() => setSearchQuery(tag)}
                className="px-2.5 py-1 rounded-full bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-600 dark:text-neutral-700 transition-colors"
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        {/* Results Metadata */}
        <div className="flex items-center justify-between mb-6 pb-3 border-b border-neutral-200 dark:border-neutral-800 text-xs">
          <span className="text-neutral-500 font-mono">
            {searchQuery.trim()
              ? `Found ${results.length} result(s) for "${searchQuery}"`
              : `Showing ${results.length} curated recommendations`}
          </span>
          <Link
            href={`/s/${storeSlug}/products`}
            className="font-bold text-neutral-900 dark:text-white hover:opacity-75 transition-opacity"
          >
            Browse All Products →
          </Link>
        </div>

        {/* Results Grid */}
        {results.length === 0 ? (
          <div className="py-16 text-center bg-neutral-50 dark:bg-neutral-800/40 rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 max-w-lg mx-auto">
            <Search className="w-10 h-10 mx-auto text-neutral-600 mb-3" />
            <h3 className="text-base font-bold text-neutral-900 dark:text-white">
              No matching products found
            </h3>
            <p className="text-xs text-neutral-500 mt-1 max-w-xs mx-auto">
              We couldn't find matches for "{searchQuery}". Check the spelling or explore our complete catalog.
            </p>
            <button
              onClick={() => setSearchQuery("")}
              className="mt-4 px-4 py-2 bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 rounded-lg text-xs font-bold"
            >
              Clear Search Query
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {results.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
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
