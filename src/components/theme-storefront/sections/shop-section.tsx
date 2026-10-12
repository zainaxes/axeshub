"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Sparkles, Layers, Compass, TrendingUp } from "lucide-react";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";
import { CommerceContext } from "@/lib/theme-engine/bindings";
import { PublicCategory } from "@/lib/types";

interface ShopSectionProps {
  sectionId: string;
  type: string;
  settings: Record<string, any>;
  globalSettings: GlobalThemeSettings;
  commerce: CommerceContext;
}

export function ShopSection({
  type,
  settings,
  globalSettings,
  commerce,
}: ShopSectionProps) {
  const storeSlug = commerce.store.slug;
  const categories = commerce.categories || [];

  // ─────────────────────────────────────────────────────────────
  // 1. SHOP HUB HEADER & DEPARTMENT STRIP
  // ─────────────────────────────────────────────────────────────
  if (type === "shop-hub-header") {
    const title = settings.title || "Curated Shopping Hub";
    const subtitle = settings.subtitle || "Browse departments, capsule drops, and seasonal collections.";
    const showCampaignBanner = settings.showCampaignBanner !== false;
    const bannerText = settings.bannerText || "SPRING / SUMMER 2026 CAPSULE AVAILABLE NOW";

    return (
      <section className="w-full py-10 sm:py-16 bg-neutral-50 dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800">
        <div
          className="mx-auto px-4 sm:px-6 lg:px-8"
          style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
        >
          {showCampaignBanner && (
            <div
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold mb-4"
              style={{
                backgroundColor: `${globalSettings.colors.accent}15`,
                color: globalSettings.colors.accent,
              }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{bannerText}</span>
            </div>
          )}

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-neutral-900 dark:text-white uppercase">
                {title}
              </h1>
              <p className="mt-2 text-sm sm:text-base text-neutral-600 dark:text-neutral-600 max-w-xl">
                {subtitle}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <Link
                href={`/s/${storeSlug}/products`}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-90 transition-opacity"
              >
                <span>Browse All Products</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // 2. DEPARTMENT TILES / CATEGORY SPOTLIGHT
  // ─────────────────────────────────────────────────────────────
  const heading = settings.heading || "Featured Departments";
  const columns = settings.columns === "3" ? "md:grid-cols-3" : "md:grid-cols-4";

  return (
    <section className="w-full py-12 sm:py-20">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8"
        style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
      >
        <div className="flex items-center justify-between mb-8">
          <div>
            <span
              className="text-xs font-bold uppercase tracking-widest block mb-1"
              style={{ color: globalSettings.colors.accent }}
            >
              CURATED SELECTIONS
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 dark:text-white">
              {heading}
            </h2>
          </div>
          <Link
            href={`/s/${storeSlug}/products`}
            className="text-xs font-semibold text-neutral-600 dark:text-neutral-600 hover:text-neutral-900 dark:hover:text-white flex items-center gap-1"
          >
            <span>View All</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {categories.length === 0 ? (
          <div className="p-8 text-center bg-neutral-50 dark:bg-neutral-800/50 rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700">
            <Layers className="w-10 h-10 mx-auto text-neutral-600 mb-2" />
            <p className="text-sm font-medium text-neutral-600 dark:text-neutral-700">
              No categories configured yet.
            </p>
            <Link
              href={`/s/${storeSlug}/products`}
              className="mt-3 inline-block text-xs font-bold hover:underline"
              style={{ color: globalSettings.colors.accent }}
            >
              Explore all products →
            </Link>
          </div>
        ) : (
          <div className={`grid grid-cols-2 ${columns} gap-4 sm:gap-6`}>
            {categories.map((cat: PublicCategory) => (
              <Link
                key={cat.id}
                href={`/s/${storeSlug}/collections/${cat.slug}`}
                className="group relative rounded-2xl overflow-hidden aspect-[4/5] bg-neutral-100 dark:bg-neutral-800 flex flex-col justify-end p-5 transition-transform hover:-translate-y-1 shadow-xs"
              >
                {cat.imageUrl ? (
                  <img
                    src={cat.imageUrl}
                    alt={cat.name}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-tr from-neutral-900 via-neutral-800 to-neutral-700" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

                <div className="relative z-10 text-white">
                  <h3 className="text-lg font-bold tracking-tight uppercase group-hover:text-neutral-200 transition-colors">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-neutral-700 mt-1 flex items-center gap-1 opacity-90 group-hover:opacity-100">
                    <span>Shop Collection</span>
                    <ArrowRight className="w-3 h-3 transform group-hover:translate-x-1 transition-transform" />
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
