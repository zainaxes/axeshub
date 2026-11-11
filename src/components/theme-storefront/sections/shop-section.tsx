"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight, Layers } from "lucide-react";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";
import { CommerceContext } from "@/lib/theme-engine/bindings";
import { PublicCategory } from "@/lib/types";
import { ensureAccentContrastOnLight } from "@/lib/theme-engine/contrast";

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

  // 1. SHOP HUB HEADER & DEPARTMENT STRIP
  if (type === "shop-hub-header") {
    const title = settings.title || "Curated shopping hub";
    const subtitle = settings.subtitle || "Browse departments, capsule drops, and seasonal collections.";
    const showCampaignBanner = settings.showCampaignBanner !== false;
    const bannerText = settings.bannerText || "Spring / Summer 2026 collection available";

    return (
      <section className="w-full py-10 sm:py-16 bg-[#f7f6f2] border-b border-[#e4e2da]">
        <div
          className="mx-auto px-4 sm:px-6 lg:px-8"
          style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
        >
          {showCampaignBanner && (
            <div
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium mb-4"
              style={{
                backgroundColor: `${ensureAccentContrastOnLight(globalSettings.colors.accent, "#f7f6f2")}15`,
                color: ensureAccentContrastOnLight(globalSettings.colors.accent, "#f7f6f2"),
              }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: ensureAccentContrastOnLight(globalSettings.colors.accent, "#f7f6f2") }}
              />
              <span>{bannerText}</span>
            </div>
          )}

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-[#1a1917]">
                {title}
              </h1>
              <p className="mt-2 text-sm sm:text-base text-[#5c5952] max-w-xl">
                {subtitle}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <Link
                href={`/s/${storeSlug}/products`}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md text-xs font-medium bg-[#1a1917] text-[#fdfcf9] hover:bg-[#2c2a27] transition-colors"
              >
                <span>Browse all products</span>
                <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // 2. DEPARTMENT TILES / CATEGORY SPOTLIGHT
  const heading = settings.heading || "Featured departments";
  const columns = settings.columns === "3" ? "md:grid-cols-3" : "md:grid-cols-4";

  return (
    <section className="w-full py-12 sm:py-20 bg-[#fdfcf9]">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8"
        style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
      >
        <div className="flex items-center justify-between mb-8">
          <div>
            <span
              className="text-xs font-medium block mb-1"
              style={{ color: ensureAccentContrastOnLight(globalSettings.colors.accent, "#fdfcf9") }}
            >
              Curated selections
            </span>
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#1a1917]">
              {heading}
            </h2>
          </div>
          <Link
            href={`/s/${storeSlug}/products`}
            className="text-xs font-medium text-[#5c5952] hover:text-[#1a1917] flex items-center gap-1 transition-colors"
          >
            <span>View all</span>
            <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </Link>
        </div>

        {categories.length === 0 ? (
          <div className="p-8 text-center bg-[#f7f6f2] rounded-lg border border-dashed border-[#dcd9cf]">
            <Layers className="w-10 h-10 mx-auto text-[#68645b] mb-2" strokeWidth={1.5} />
            <p className="text-sm font-medium text-[#5c5952]">
              No categories configured yet.
            </p>
            <Link
              href={`/s/${storeSlug}/products`}
              className="mt-3 inline-flex items-center gap-1 text-xs font-medium hover:underline"
              style={{ color: ensureAccentContrastOnLight(globalSettings.colors.accent, "#f7f6f2") }}
            >
              <span>Explore all products</span>
              <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            </Link>
          </div>
        ) : (
          <div className={`grid grid-cols-2 ${columns} gap-4 sm:gap-6`}>
            {categories.map((cat: PublicCategory) => (
              <Link
                key={cat.id}
                href={`/s/${storeSlug}/collections/${cat.slug}`}
                className="group relative rounded-lg border border-[#e4e2da] overflow-hidden aspect-[4/5] bg-[#efeee8] flex flex-col justify-end p-5 transition-colors"
              >
                {cat.imageUrl ? (
                  <img
                    src={cat.imageUrl}
                    alt={cat.name}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : (
                  <div className="absolute inset-0 bg-[#161513]" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#161513]/85 via-[#161513]/30 to-transparent" />

                <div className="relative z-10 text-[#efe9de]">
                  <h3 className="text-lg font-semibold tracking-tight text-white">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-[#efe9de]/90 mt-1 flex items-center gap-1">
                    <span>Shop collection</span>
                    <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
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
