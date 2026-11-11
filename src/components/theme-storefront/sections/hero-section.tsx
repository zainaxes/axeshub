"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";
import { CommerceContext } from "@/lib/theme-engine/bindings";
import { resolveStoreHref } from "@/lib/theme-engine/utils";

interface HeroSectionProps {
  sectionId: string;
  type: string;
  settings: Record<string, any>;
  globalSettings: GlobalThemeSettings;
  commerce: CommerceContext;
}

export function HeroSection({
  type,
  settings,
  globalSettings,
  commerce,
}: HeroSectionProps) {
  const storeSlug = commerce.store.slug;

  // 1. Full-Bleed Editorial Hero
  if (type === "hero-full-bleed") {
    const eyebrow = settings.eyebrow || "Autumn / Winter 2026 Collection";
    const heading = settings.heading || "Architectural Caliber Silhouettes";
    const subheading = settings.subheading || "Heavyweight fabrics and calibrated tailoring.";
    const desktopImage = settings.desktopImage || "https://images.unsplash.com/photo-1441986300917-64674bd600d8?q=80&w=1600&auto=format&fit=crop";
    const overlayStrength = settings.overlayStrength ?? 45;
    const height = settings.height || "large"; // screen | large | medium
    const textAlignment = settings.textAlignment || "center";

    const heightClass =
      height === "screen"
        ? "min-h-[90vh]"
        : height === "large"
        ? "min-h-[640px] sm:min-h-[720px]"
        : "min-h-[480px] sm:min-h-[560px]";

    const alignClass =
      textAlignment === "left"
        ? "text-left items-start"
        : textAlignment === "right"
        ? "text-right items-end"
        : "text-center items-center";

    return (
      <section className={`relative w-full ${heightClass} flex items-center justify-center overflow-hidden`}>
        {/* Background Image & Contrast Filter */}
        <img
          src={desktopImage}
          alt={heading}
          className="absolute inset-0 w-full h-full object-cover object-center"
          loading="eager"
        />
        <div
          className="absolute inset-0 transition-opacity"
          style={{ backgroundColor: `rgba(22, 21, 19, ${overlayStrength / 100})` }}
        />

        {/* Hero Content Container */}
        <div
          className="relative z-10 mx-auto px-4 sm:px-6 lg:px-8 py-20 flex flex-col justify-center max-w-4xl w-full"
          style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
        >
          <div className={`flex flex-col ${alignClass} space-y-5 text-[#efe9de]`}>
            {eyebrow && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 bg-[#161513]/85 rounded-full border border-[#3a3632] text-[#efe9de]">
                {eyebrow}
              </span>
            )}

            <h1
              className="text-3xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.08] text-white"
              style={{ fontFamily: globalSettings.typography.headingFont }}
            >
              {heading}
            </h1>

            {subheading && (
              <p className="text-sm sm:text-base lg:text-lg text-[#efe9de]/90 font-normal max-w-2xl leading-relaxed">
                {subheading}
              </p>
            )}

            {/* CTAs */}
            <div className="pt-3 flex flex-wrap gap-4 items-center justify-center">
              {settings.primaryCtaText && (
                <Link
                  href={resolveStoreHref(settings.primaryCtaLink, storeSlug, `/s/${storeSlug}#catalog`)}
                  className="px-6 py-3 text-xs font-medium text-[#1a1917] bg-[#fdfcf9] hover:bg-[#efeee8] transition-colors flex items-center gap-1.5"
                  style={{ borderRadius: `${globalSettings.buttons.borderRadius}px` }}
                >
                  <span>{settings.primaryCtaText}</span>
                  <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                </Link>
              )}

              {settings.secondaryCtaText && (
                <Link
                  href={resolveStoreHref(settings.secondaryCtaLink, storeSlug, `/s/${storeSlug}/new-drops`)}
                  className="px-6 py-3 text-xs font-medium text-[#efe9de] bg-[#161513]/80 hover:bg-[#161513] border border-[#b0a99d]/40 transition-colors flex items-center gap-2"
                  style={{ borderRadius: `${globalSettings.buttons.borderRadius}px` }}
                >
                  {settings.secondaryCtaText}
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  // 2. Editorial Split Hero
  const eyebrow = settings.eyebrow || "Seasonal Release";
  const heading = settings.heading || "Architectural Caliber Silhouettes";
  const bodyText = settings.bodyText || "Heavyweight cottons, calibrated seams, and tailored cuts built for everyday durability.";
  const imageSide = settings.imageSide || "right";
  const imageUrl = settings.imageUrl || "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?q=80&w=1200&auto=format&fit=crop";

  return (
    <section className="w-full bg-[#fdfcf9] border-b border-[#e4e2da] overflow-hidden py-12 lg:py-20">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8"
        style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
      >
        <div className={`grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center ${
          imageSide === "left" ? "lg:grid-flow-dense" : ""
        }`}>
          {/* Text Content */}
          <div className={`flex flex-col justify-center space-y-5 ${imageSide === "left" ? "lg:col-start-2" : ""}`}>
            {eyebrow && (
              <span className="text-xs font-medium text-[#5c5952]">
                {eyebrow}
              </span>
            )}

            <h1
              className="text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#1a1917] tracking-tight leading-[1.12]"
              style={{ fontFamily: globalSettings.typography.headingFont }}
            >
              {heading}
            </h1>

            <p className="text-sm sm:text-base text-[#5c5952] leading-relaxed max-w-xl">
              {bodyText}
            </p>

            <div className="pt-2">
              <Link
                href={resolveStoreHref(settings.ctaLink, storeSlug, `/s/${storeSlug}#catalog`)}
                className="inline-flex items-center gap-1.5 px-7 py-3.5 text-xs font-medium text-white transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: globalSettings.colors.primary,
                  borderRadius: `${globalSettings.buttons.borderRadius}px`,
                }}
              >
                <span>{settings.ctaText || "Explore collection"}</span>
                <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
              </Link>
            </div>
          </div>

          {/* Image Stage */}
          <div className={`relative ${imageSide === "left" ? "lg:col-start-1" : ""}`}>
            <div className="relative aspect-[4/5] overflow-hidden rounded-lg border border-[#e4e2da] bg-[#efeee8]">
              <img
                src={imageUrl}
                alt={heading}
                className="w-full h-full object-cover object-center"
                loading="eager"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
