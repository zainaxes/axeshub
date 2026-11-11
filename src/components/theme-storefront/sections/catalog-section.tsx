"use client";

import React, { useState, useMemo } from "react";
import { SlidersHorizontal } from "lucide-react";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";
import { CommerceContext } from "@/lib/theme-engine/bindings";
import { PublicProduct } from "@/lib/types";
import { ProductCard } from "../product-card";

interface CatalogSectionProps {
  sectionId: string;
  type: string;
  settings: Record<string, any>;
  globalSettings: GlobalThemeSettings;
  commerce: CommerceContext;
  onAddToCart?: (product: PublicProduct, variantId?: string) => void;
}

export function CatalogSection({
  settings,
  globalSettings,
  commerce,
  onAddToCart,
}: CatalogSectionProps) {
  const storeSlug = commerce.store.slug;
  const allProducts = commerce.products || [];
  const categories = commerce.categories || [];

  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"featured" | "price-asc" | "price-desc" | "newest">("featured");
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);
  const [searchFilter, setSearchFilter] = useState<string>("");

  const filteredProducts = useMemo(() => {
    let list = [...allProducts];

    if (selectedCategory !== "all") {
      list = list.filter((p) => p.category?.id === selectedCategory || p.category?.slug === selectedCategory);
    }

    if (inStockOnly) {
      list = list.filter((p) => (p.stock ?? 0) > 0);
    }

    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase();
      list = list.filter((p) => p.name.toLowerCase().includes(q) || p.description?.toLowerCase().includes(q));
    }

    if (sortBy === "price-asc") {
      list.sort((a, b) => (a.salePrice || a.price) - (b.salePrice || b.price));
    } else if (sortBy === "price-desc") {
      list.sort((a, b) => (b.salePrice || b.price) - (a.salePrice || a.price));
    } else if (sortBy === "newest") {
      list.sort(
        (a, b) =>
          new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );
    }

    return list;
  }, [allProducts, selectedCategory, inStockOnly, searchFilter, sortBy]);

  const columns = settings.columns === "3" ? "lg:grid-cols-3" : "lg:grid-cols-4";
  const title = settings.title || "All products catalog";
  const subtitle = settings.subtitle || "Explore our selection of apparel, accessories, and essentials.";

  return (
    <section className="w-full py-10 sm:py-16 bg-[#fdfcf9]">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8"
        style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
      >
        {/* Catalog Header */}
        <div className="mb-8 border-b border-[#e4e2da] pb-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span
                className="text-xs font-medium block mb-1"
                style={{ color: globalSettings.colors.accent }}
              >
                Catalog
              </span>
              <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#1a1917]">
                {title}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-[#5c5952]">
                {subtitle}
              </p>
            </div>
            <div className="text-xs text-[#5c5952] font-mono tabular-nums">
              Showing <span className="font-semibold text-[#1a1917]">{filteredProducts.length}</span> of {allProducts.length} products
            </div>
          </div>

          {/* Filter & Sort Bar */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#e4e2da]">
            {/* Category Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2">
              <button
                onClick={() => setSelectedCategory("all")}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                  selectedCategory === "all"
                    ? "bg-[#1a1917] text-[#fdfcf9]"
                    : "bg-[#efeee8] text-[#5c5952] hover:bg-[#e8e6de] hover:text-[#1a1917]"
                }`}
              >
                All departments
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedCategory(c.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                    selectedCategory === c.id
                      ? "bg-[#1a1917] text-[#fdfcf9]"
                      : "bg-[#efeee8] text-[#5c5952] hover:bg-[#e8e6de] hover:text-[#1a1917]"
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>

            {/* Sort & In-Stock Controls */}
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-xs text-[#5c5952] cursor-pointer">
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => setInStockOnly(e.target.checked)}
                  className="rounded border-[#dcd9cf] accent-[#1a1917]"
                />
                <span>In stock only</span>
              </label>

              <div className="relative">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="pl-3 pr-8 py-1.5 bg-[#efeee8] border border-[#dcd9cf] rounded-md text-xs font-medium text-[#1a1917] focus:outline-none focus:border-[#1a1917] cursor-pointer"
                >
                  <option value="featured">Featured first</option>
                  <option value="price-asc">Price: Low to high</option>
                  <option value="price-desc">Price: High to low</option>
                  <option value="newest">Newest arrivals</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="py-20 text-center bg-[#f7f6f2] rounded-lg border border-dashed border-[#dcd9cf]">
            <SlidersHorizontal className="w-10 h-10 mx-auto text-[#68645b] mb-3" strokeWidth={1.5} />
            <h3 className="text-base font-semibold text-[#1a1917]">
              No products match your active filters
            </h3>
            <p className="text-xs text-[#5c5952] mt-1">
              Try resetting the selected department or unchecking &quot;In stock only&quot;.
            </p>
            <button
              onClick={() => {
                setSelectedCategory("all");
                setInStockOnly(false);
                setSearchFilter("");
              }}
              className="mt-4 px-4 py-2 bg-[#1a1917] hover:bg-[#2c2a27] text-[#fdfcf9] rounded-md text-xs font-medium transition-colors"
            >
              Reset all filters
            </button>
          </div>
        ) : (
          <div className={`grid grid-cols-2 sm:grid-cols-3 ${columns} gap-4 sm:gap-6`}>
            {filteredProducts.map((prod) => (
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
