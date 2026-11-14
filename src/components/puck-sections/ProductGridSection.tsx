"use client";

import React from "react";
import Link from "next/link";
import { ShoppingBag, ArrowRight } from "lucide-react";

interface ProductItem {
  id: string;
  title: string;
  price: number;
  currency?: string;
  imageUrl?: string;
  slug?: string;
  category?: string;
}

interface ProductGridSectionProps {
  heading?: string;
  subheading?: string;
  columns?: 2 | 3 | 4;
  products?: ProductItem[];
  viewAllHref?: string;
}

const DEFAULT_SAMPLE_PRODUCTS: ProductItem[] = [
  {
    id: "demo-1",
    title: "Minimalist Structure Overshirt",
    price: 18500,
    currency: "PKR",
    imageUrl: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=600&q=80",
    slug: "overshirt-minimal",
    category: "Outerwear",
  },
  {
    id: "demo-2",
    title: "Heavyweight Boxy Tee",
    price: 8500,
    currency: "PKR",
    imageUrl: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=600&q=80",
    slug: "heavyweight-boxy-tee",
    category: "Tops",
  },
  {
    id: "demo-3",
    title: "Pleated Relaxed Trouser",
    price: 16500,
    currency: "PKR",
    imageUrl: "https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=600&q=80",
    slug: "pleated-trouser",
    category: "Bottoms",
  },
  {
    id: "demo-4",
    title: "Monochrome Leather Sneaker",
    price: 24000,
    currency: "PKR",
    imageUrl: "https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=600&q=80",
    slug: "monochrome-sneaker",
    category: "Footwear",
  },
];

export function ProductGridSection({
  heading = "Curated Releases",
  subheading = "Selected staples engineered for daily performance and form.",
  columns = 4,
  products = DEFAULT_SAMPLE_PRODUCTS,
  viewAllHref = "/shop",
}: ProductGridSectionProps) {
  const displayProducts = products && products.length > 0 ? products : DEFAULT_SAMPLE_PRODUCTS;

  const gridColsClass =
    columns === 2
      ? "grid-cols-1 sm:grid-cols-2"
      : columns === 3
      ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
      : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4";

  return (
    <section className="w-full bg-[#eae6ef] py-16 px-4 sm:px-8 border-b border-[#a59cb0]/40">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[#000000]">
              {heading}
            </h2>
            {subheading && (
              <p className="text-xs sm:text-sm text-[#3d3745] mt-1">
                {subheading}
              </p>
            )}
          </div>
          {viewAllHref && (
            <Link
              href={viewAllHref}
              className="text-xs font-semibold text-[#1e3f20] hover:text-[#142c16] inline-flex items-center gap-1 group"
            >
              <span>View All Collection</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          )}
        </div>

        {/* Grid */}
        <div className={`grid gap-6 ${gridColsClass}`}>
          {displayProducts.map((product) => (
            <Link
              key={product.id}
              href={`/products/${product.slug || product.id}`}
              className="group flex flex-col bg-[#d6d1dc] rounded-xl overflow-hidden border border-[#a59cb0]/50 hover:border-black/30 transition-all hover:shadow-md"
            >
              {/* Product Image */}
              <div className="relative aspect-3/4 w-full bg-[#c8c2cf] overflow-hidden">
                {product.imageUrl ? (
                  <img
                    src={product.imageUrl}
                    alt={product.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-[#8e8597]">
                    No Image
                  </div>
                )}
                {product.category && (
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-[#1f1c24]/80 text-[#e1dde7] backdrop-blur-xs">
                    {product.category}
                  </span>
                )}
              </div>

              {/* Product Info */}
              <div className="p-4 flex flex-col flex-1 justify-between gap-3">
                <div>
                  <h3 className="text-xs font-semibold text-[#000000] group-hover:text-[#1e3f20] line-clamp-1">
                    {product.title}
                  </h3>
                  <p className="text-xs font-mono font-medium text-[#1f1c24] mt-1">
                    {product.currency || "PKR"} {product.price.toLocaleString()}
                  </p>
                </div>
                <div className="w-full h-8 rounded-lg bg-[#eae6ef] group-hover:bg-[#1e3f20] group-hover:text-white text-xs font-medium text-[#000000] flex items-center justify-center gap-1.5 transition-colors border border-black/10">
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Select Options</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
