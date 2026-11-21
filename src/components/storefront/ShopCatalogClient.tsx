"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { Search, ShoppingBag, SlidersHorizontal, Check } from "lucide-react";
import { addToStorefrontCart } from "./cart-store";

export interface ShopProduct {
  id: string;
  name: string;
  slug: string;
  price: number;
  salePrice?: number | null;
  imageUrl?: string | null;
  categoryName?: string | null;
  categoryId?: string | null;
  description?: string | null;
}

export interface ShopCategory {
  id: string;
  name: string;
  slug: string;
}

interface ShopCatalogClientProps {
  storeSlug: string;
  currency?: string;
  products: ShopProduct[];
  categories: ShopCategory[];
}

export function ShopCatalogClient({
  storeSlug,
  currency = "PKR",
  products,
  categories,
}: ShopCatalogClientProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sortBy, setSortBy] = useState<"featured" | "price-asc" | "price-desc">("featured");
  const [addedProductId, setAddedProductId] = useState<string | null>(null);

  const filteredProducts = useMemo(() => {
    let list = [...products];

    if (selectedCategory !== "all") {
      list = list.filter((p) => p.categoryId === selectedCategory || p.categoryName === selectedCategory);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.description && p.description.toLowerCase().includes(q))
      );
    }

    if (sortBy === "price-asc") {
      list.sort((a, b) => (a.salePrice || a.price) - (b.salePrice || b.price));
    } else if (sortBy === "price-desc") {
      list.sort((a, b) => (b.salePrice || b.price) - (a.salePrice || a.price));
    }

    return list;
  }, [products, selectedCategory, searchQuery, sortBy]);

  const handleAddToCart = (p: ShopProduct, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    addToStorefrontCart(storeSlug, {
      productId: p.id,
      name: p.name,
      price: p.salePrice || p.price,
      quantity: 1,
      imageUrl: p.imageUrl || undefined,
    });

    setAddedProductId(p.id);
    setTimeout(() => setAddedProductId(null), 1800);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 font-sans">
      {/* Header & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Store Catalog</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Browse our complete selection of curated items
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              placeholder="Search products..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-900 border border-white/10 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="py-2 px-3 rounded-xl bg-zinc-900 border border-white/10 text-xs text-zinc-300 focus:outline-none focus:border-emerald-500"
          >
            <option value="featured">Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Category Pills */}
      {categories.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
              selectedCategory === "all"
                ? "bg-emerald-500 text-black font-semibold"
                : "bg-zinc-900 text-zinc-400 hover:text-white border border-white/10"
            }`}
          >
            All Products ({products.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                selectedCategory === cat.id
                  ? "bg-emerald-500 text-black font-semibold"
                  : "bg-zinc-900 text-zinc-400 hover:text-white border border-white/10"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      )}

      {/* Product Grid */}
      {filteredProducts.length === 0 ? (
        <div className="py-20 text-center space-y-3 bg-zinc-900/40 rounded-2xl border border-white/5">
          <ShoppingBag className="w-8 h-8 text-zinc-600 mx-auto" />
          <h3 className="text-base font-semibold text-zinc-300">No products found</h3>
          <p className="text-xs text-zinc-500 max-w-sm mx-auto">
            Try adjusting your search query or switching categories.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {filteredProducts.map((p) => {
            const hasSale = p.salePrice && p.salePrice < p.price;
            const isAdded = addedProductId === p.id;

            return (
              <Link
                key={p.id}
                href={`/s/${storeSlug}/products/${p.slug}`}
                className="group bg-[#12121a] hover:bg-[#161622] border border-white/10 hover:border-emerald-500/40 rounded-2xl p-4 flex flex-col justify-between transition-all duration-200"
              >
                <div>
                  {/* Thumbnail */}
                  <div className="aspect-square bg-zinc-900 rounded-xl mb-3 overflow-hidden relative flex items-center justify-center">
                    {p.imageUrl ? (
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="text-zinc-600 text-xs font-mono">No Image</div>
                    )}
                    {hasSale && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-emerald-500 text-black text-[10px] font-bold uppercase tracking-wider">
                        Sale
                      </span>
                    )}
                  </div>

                  {/* Category & Title */}
                  {p.categoryName && (
                    <span className="text-[11px] font-medium text-emerald-400 tracking-wide uppercase">
                      {p.categoryName}
                    </span>
                  )}
                  <h3 className="text-sm font-semibold text-zinc-100 line-clamp-2 mt-0.5 group-hover:text-emerald-400 transition-colors">
                    {p.name}
                  </h3>
                </div>

                {/* Price & Action */}
                <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold font-mono text-white">
                      {currency} {(p.salePrice || p.price).toLocaleString()}
                    </div>
                    {hasSale && (
                      <div className="text-xs font-mono text-zinc-500 line-through">
                        {currency} {p.price.toLocaleString()}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => handleAddToCart(p, e)}
                    className={`p-2 rounded-xl text-xs font-medium transition-all cursor-pointer flex items-center gap-1 ${
                      isAdded
                        ? "bg-emerald-600 text-white"
                        : "bg-zinc-800 hover:bg-emerald-500 hover:text-black text-zinc-200 border border-white/10"
                    }`}
                  >
                    {isAdded ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Added</span>
                      </>
                    ) : (
                      <ShoppingBag className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
