"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { ArrowUpDown, SlidersHorizontal, Check, X, Search, Sparkles } from "lucide-react";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";
import { CommerceContext } from "@/lib/theme-engine/bindings";
import { PublicProduct, PublicCategory } from "@/lib/types";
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
  type,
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

  // Filter & sort products client-side for immediate responsive experience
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
      list.sort((a, b) => b.name.localeCompare(a.name));
    }

    return list;
  }, [allProducts, selectedCategory, inStockOnly, searchFilter, sortBy]);

  const columns = settings.columns === "3" ? "lg:grid-cols-3" : "lg:grid-cols-4";
  const title = settings.title || "All Products Catalog";
  const subtitle = settings.subtitle || "Explore our complete selection of apparel, accessories, and essentials.";

  return (
    <section className="w-full py-10 sm:py-16">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8"
        style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
      >
        {/* Catalog Header */}
        <div className="mb-8 border-b border-neutral-200 dark:border-neutral-800 pb-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span
                className="text-xs font-bold uppercase tracking-widest block mb-1"
                style={{ color: globalSettings.colors.accent }}
              >
                COMPLETE CATALOG
              </span>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-neutral-900 dark:text-white uppercase">
                {title}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-neutral-600 dark:text-neutral-600">
                {subtitle}
              </p>
            </div>
            <div className="text-xs text-neutral-500 font-mono">
              Showing <span className="font-bold text-neutral-900 dark:text-white">{filteredProducts.length}</span> of {allProducts.length} products
            </div>
          </div>

          {/* Filter & Sort Bar */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-neutral-100 dark:border-neutral-800/60">
            {/* Category Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
              <button
                onClick={() => setSelectedCategory("all")}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                  selectedCategory === "all"
                    ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                    : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-700"
                }`}
              >
                All Departments
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedCategory(c.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                    selectedCategory === c.id
                      ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                      : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-700"
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>

            {/* Sort & In-Stock Controls */}
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => setInStockOnly(e.target.checked)}
                  className="rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900 dark:bg-neutral-800"
                />
                <span>In Stock Only</span>
              </label>

              <div className="relative">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="pl-3 pr-8 py-1.5 bg-neutral-100 dark:bg-neutral-800 border-none rounded-lg text-xs font-semibold text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-neutral-900 cursor-pointer"
                >
                  <option value="featured">Featured First</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="newest">Newest Arrivals</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="py-20 text-center bg-neutral-50 dark:bg-neutral-800/40 rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700">
            <SlidersHorizontal className="w-10 h-10 mx-auto text-neutral-600 mb-3" />
            <h3 className="text-base font-bold text-neutral-900 dark:text-white">
              No products match your active filters
            </h3>
            <p className="text-xs text-neutral-500 mt-1">
              Try resetting the selected department or unchecking "In Stock Only".
            </p>
            <button
              onClick={() => {
                setSelectedCategory("all");
                setInStockOnly(false);
                setSearchFilter("");
              }}
              className="mt-4 px-4 py-2 bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 rounded-lg text-xs font-bold"
            >
              Reset All Filters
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
