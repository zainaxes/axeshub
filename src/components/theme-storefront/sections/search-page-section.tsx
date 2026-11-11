"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { Search, X, ChevronRight } from "lucide-react";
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
    <section className="w-full py-10 sm:py-16 bg-[#fdfcf9]">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8"
        style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
      >
        {/* Search Input Banner */}
        <div className="max-w-3xl mx-auto text-center mb-10 sm:mb-14">
          <span
            className="text-xs font-medium block mb-2"
            style={{ color: globalSettings.colors.accent }}
          >
            Catalog search
          </span>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#1a1917] mb-6">
            Search the catalog
          </h1>

          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-[#68645b] absolute left-4 pointer-events-none" strokeWidth={1.5} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by silhouette, fabric, color, or product name..."
              className="w-full pl-11 pr-10 py-3 rounded-lg bg-[#fdfcf9] border border-[#dcd9cf] text-sm font-medium focus:border-[#1a1917] focus:outline-none text-[#1a1917]"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                aria-label="Clear search query"
                className="absolute right-4 text-[#68645b] hover:text-[#1a1917]"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-[#5c5952]">
            <span className="font-medium text-[#1a1917]">Popular searches:</span>
            {["Hoodie", "Oversized Tee", "Cargo", "Linen Shirt", "Black"].map((tag) => (
              <button
                key={tag}
                onClick={() => setSearchQuery(tag)}
                className="px-2.5 py-1 rounded-full bg-[#efeee8] hover:bg-[#e8e6de] border border-[#dcd9cf] text-[#5c5952] hover:text-[#1a1917] transition-colors"
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        {/* Results Metadata */}
        <div className="flex items-center justify-between mb-6 pb-3 border-b border-[#e4e2da] text-xs">
          <span className="text-[#5c5952] font-mono tabular-nums">
            {searchQuery.trim()
              ? `Found ${results.length} result(s) for "${searchQuery}"`
              : `Showing ${results.length} catalog items`}
          </span>
          <Link
            href={`/s/${storeSlug}/products`}
            className="font-medium text-[#1a1917] hover:underline flex items-center gap-1 transition-colors"
          >
            <span>Browse all products</span>
            <ChevronRight className="w-3.5 h-3.5 text-[#68645b]" strokeWidth={1.5} />
          </Link>
        </div>

        {/* Results Grid */}
        {results.length === 0 ? (
          <div className="py-16 text-center bg-[#f7f6f2] rounded-lg border border-dashed border-[#dcd9cf] max-w-lg mx-auto">
            <Search className="w-10 h-10 mx-auto text-[#68645b] mb-3" strokeWidth={1.5} />
            <h3 className="text-base font-semibold text-[#1a1917]">
              No matching products found
            </h3>
            <p className="text-xs text-[#5c5952] mt-1 max-w-xs mx-auto">
              We couldn&apos;t find matches for &quot;{searchQuery}&quot;. Check the spelling or explore the full catalog.
            </p>
            <button
              onClick={() => setSearchQuery("")}
              className="mt-4 px-4 py-2 bg-[#1a1917] hover:bg-[#2c2a27] text-[#fdfcf9] rounded-md text-xs font-medium transition-colors"
            >
              Clear search query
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
