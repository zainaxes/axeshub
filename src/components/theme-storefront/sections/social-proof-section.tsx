"use client";

import React from "react";
import { Star, Truck, RefreshCw, ShieldCheck, Headphones } from "lucide-react";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";
import { CommerceContext } from "@/lib/theme-engine/bindings";

interface SocialProofSectionProps {
  sectionId: string;
  type: string;
  settings: Record<string, any>;
  globalSettings: GlobalThemeSettings;
  commerce: CommerceContext;
  blocks?: any[];
}

export function SocialProofSection({
  type,
  settings,
  globalSettings,
  commerce,
  blocks = [],
}: SocialProofSectionProps) {
  // 1. Trust Badges & Guarantee Strip
  if (type === "trust-features-strip") {
    const f1Title = settings.feature1Title || "Nationwide Cash on Delivery";
    const f1Desc = settings.feature1Desc || "Doorstep cash collection available";
    const f2Title = settings.feature2Title || "Express Dispatch";
    const f2Desc = settings.feature2Desc || "Dispatched within 24-48 hours";
    const f3Title = settings.feature3Title || "7-Day Size Exchanges";
    const f3Desc = settings.feature3Desc || "Hassle-free doorstep exchanges";
    const f4Title = settings.feature4Title || "Dedicated Concierge Support";
    const f4Desc = settings.feature4Desc || "Direct styling assistance on demand";

    return (
      <section className="w-full py-8 bg-[#f7f6f2] border-b border-[#e4e2da]">
        <div
          className="mx-auto px-4 sm:px-6 lg:px-8"
          style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
        >
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#fdfcf9] border border-[#e4e2da] flex items-center justify-center shrink-0 text-[#1a1917]">
                <Truck className="w-5 h-5" strokeWidth={1.5} style={{ color: globalSettings.colors.accent }} />
              </div>
              <div>
                <h4 className="text-xs font-semibold text-[#1a1917]">{f1Title}</h4>
                <p className="text-[11px] text-[#5c5952]">{f1Desc}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#fdfcf9] border border-[#e4e2da] flex items-center justify-center shrink-0 text-[#1a1917]">
                <ShieldCheck className="w-5 h-5" strokeWidth={1.5} style={{ color: globalSettings.colors.accent }} />
              </div>
              <div>
                <h4 className="text-xs font-semibold text-[#1a1917]">{f2Title}</h4>
                <p className="text-[11px] text-[#5c5952]">{f2Desc}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#fdfcf9] border border-[#e4e2da] flex items-center justify-center shrink-0 text-[#1a1917]">
                <RefreshCw className="w-5 h-5" strokeWidth={1.5} style={{ color: globalSettings.colors.accent }} />
              </div>
              <div>
                <h4 className="text-xs font-semibold text-[#1a1917]">{f3Title}</h4>
                <p className="text-[11px] text-[#5c5952]">{f3Desc}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#fdfcf9] border border-[#e4e2da] flex items-center justify-center shrink-0 text-[#1a1917]">
                <Headphones className="w-5 h-5" strokeWidth={1.5} style={{ color: globalSettings.colors.accent }} />
              </div>
              <div>
                <h4 className="text-xs font-semibold text-[#1a1917]">{f4Title}</h4>
                <p className="text-[11px] text-[#5c5952]">{f4Desc}</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // 2. Testimonials Grid
  const heading = settings.heading || "Verified customer reviews";
  const subheading = settings.subheading || "Feedback from completed orders.";

  // Use section blocks if custom defined, or fallback to real store reviews
  const reviewsToRender =
    blocks.length > 0
      ? blocks.map((b) => ({
          name: b.settings.clientName,
          city: b.settings.location,
          rating: Number(b.settings.rating) || 5,
          comment: b.settings.quote,
        }))
      : commerce.reviews;

  return (
    <section className="w-full py-16 bg-[#fdfcf9] border-b border-[#e4e2da]">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8"
        style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
      >
        <div className="text-center max-w-xl mx-auto mb-10">
          <h2
            className="text-2xl sm:text-3xl font-semibold text-[#1a1917] tracking-tight"
            style={{ fontFamily: globalSettings.typography.headingFont }}
          >
            {heading}
          </h2>
          {subheading && <p className="text-sm text-[#5c5952] mt-1">{subheading}</p>}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {reviewsToRender.slice(0, 6).map((rev, idx) => (
            <div
              key={idx}
              className="p-6 rounded-lg border border-[#e4e2da] bg-[#f7f6f2] flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-1 text-[#d97706]">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-[#d97706] text-[#d97706]" strokeWidth={1.5} />
                  ))}
                </div>
                <p className="text-xs sm:text-sm text-[#1a1917] leading-relaxed">
                  &ldquo;{rev.comment}&rdquo;
                </p>
              </div>

              <div className="pt-4 border-t border-[#e4e2da] mt-4 flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-semibold text-[#1a1917]">{rev.name}</h4>
                  <p className="text-[11px] text-[#5c5952]">{rev.city}</p>
                </div>
                <span className="text-[10px] font-medium text-[#166534] bg-[#f0f7f2] px-2 py-0.5 rounded-full border border-[#cfe5d5]">
                  Verified delivery
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
