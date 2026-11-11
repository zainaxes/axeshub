"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";
import { CommerceContext } from "@/lib/theme-engine/bindings";
import { resolveStoreHref } from "@/lib/theme-engine/utils";

interface EditorialSectionProps {
  sectionId: string;
  type: string;
  settings: Record<string, any>;
  globalSettings: GlobalThemeSettings;
  commerce: CommerceContext;
}

export function EditorialSection({
  type,
  settings,
  globalSettings,
  commerce,
}: EditorialSectionProps) {
  const storeSlug = commerce.store.slug;

  // 1. Quote Banner
  if (type === "quote-banner") {
    const quote = settings.quote || "“Luxury is not about excess. It is about precision, restraint, and the confidence to leave what is unnecessary behind.”";
    const author = settings.author || "Axes Hub Design Atelier";
    const themeMode = settings.themeMode || "dark";

    const isDark = themeMode === "dark";

    return (
      <section className={`w-full py-20 px-4 text-center border-b ${
        isDark ? "bg-[#161513] text-[#efe9de] border-[#262421]" : "bg-[#efeee8] text-[#1a1917] border-[#e4e2da]"
      }`}>
        <div className="max-w-3xl mx-auto space-y-6">
          <blockquote
            className="text-xl sm:text-2xl lg:text-3xl font-medium leading-relaxed"
            style={{ fontFamily: globalSettings.typography.headingFont }}
          >
            {quote}
          </blockquote>
          {author && (
            <p className={`text-xs font-medium ${isDark ? "text-[#b0a99d]" : "text-[#5c5952]"}`}>
              — {author}
            </p>
          )}
        </div>
      </section>
    );
  }

  // 2. Collection List / Category Tiles
  if (type === "collection-list") {
    const heading = settings.heading || "Shop by category";
    const subheading = settings.subheading || "Browse through calibrated silhouettes.";
    const columns = settings.columns || "4";

    const colClass =
      columns === "3"
        ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
        : columns === "6"
        ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6"
        : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4";

    return (
      <section className="w-full py-16 bg-[#fdfcf9] border-b border-[#e4e2da]">
        <div
          className="mx-auto px-4 sm:px-6 lg:px-8"
          style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
        >
          <div className="mb-8 text-center max-w-xl mx-auto">
            <h2
              className="text-2xl sm:text-3xl font-semibold text-[#1a1917] tracking-tight"
              style={{ fontFamily: globalSettings.typography.headingFont }}
            >
              {heading}
            </h2>
            {subheading && <p className="text-sm text-[#5c5952] mt-1">{subheading}</p>}
          </div>

          <div className={`grid ${colClass} gap-4 sm:gap-6`}>
            {commerce.categories.map((cat) => {
              const img = cat.imageUrl || "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?q=80&w=600&auto=format&fit=crop";
              return (
                <Link
                  key={cat.id}
                  href={`/s/${storeSlug}/collections/${cat.slug}`}
                  className="group relative aspect-[4/5] rounded-lg border border-[#e4e2da] overflow-hidden bg-[#efeee8] block transition-colors"
                >
                  <img
                    src={img}
                    alt={cat.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#161513]/85 via-[#161513]/25 to-transparent flex flex-col justify-end p-5 text-[#efe9de]">
                    <h3 className="text-base font-semibold tracking-tight text-white">{cat.name}</h3>
                    <span className="text-xs text-[#efe9de]/90 mt-1 flex items-center gap-1">
                      <span>Explore collection</span>
                      <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  // 3. Image with Text
  const eyebrow = settings.eyebrow || "Our craft and philosophy";
  const heading = settings.heading || "Built for timeless utility";
  const body = settings.body || "We design essential garments outside the trend cycle, with heavyweight stitching and calibrated hardware.";
  const imageUrl = settings.imageUrl || "https://images.unsplash.com/photo-1469334031218-e382a71b716b?q=80&w=1200&auto=format&fit=crop";
  const align = settings.imageAlignment || "left";

  return (
    <section className="w-full py-16 lg:py-24 bg-[#fdfcf9] border-b border-[#e4e2da]">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8"
        style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
      >
        <div className={`grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center ${
          align === "right" ? "lg:grid-flow-dense" : ""
        }`}>
          <div className={align === "right" ? "lg:col-start-2" : ""}>
            <div className="relative aspect-[4/3] rounded-lg border border-[#e4e2da] overflow-hidden bg-[#efeee8]">
              <img src={imageUrl} alt={heading} className="w-full h-full object-cover" />
            </div>
          </div>

          <div className={`space-y-5 ${align === "right" ? "lg:col-start-1" : ""}`}>
            {eyebrow && (
              <span className="text-xs font-medium text-[#5c5952]">
                {eyebrow}
              </span>
            )}
            <h2
              className="text-2xl sm:text-4xl font-semibold text-[#1a1917] tracking-tight leading-tight"
              style={{ fontFamily: globalSettings.typography.headingFont }}
            >
              {heading}
            </h2>
            <p className="text-sm sm:text-base text-[#5c5952] leading-relaxed">
              {body}
            </p>
            {settings.ctaLabel && (
              <Link
                href={resolveStoreHref(settings.ctaLink, storeSlug, `/s/${storeSlug}#catalog`)}
                className="inline-flex items-center gap-1.5 px-6 py-3 text-xs font-medium text-white transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: globalSettings.colors.primary,
                  borderRadius: `${globalSettings.buttons.borderRadius}px`,
                }}
              >
                <span>{settings.ctaLabel}</span>
                <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
