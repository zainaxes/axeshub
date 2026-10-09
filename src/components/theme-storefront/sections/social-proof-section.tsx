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
    const f4Title = settings.feature4Title || "WhatsApp Styling Support";
    const f4Desc = settings.feature4Desc || "Direct team assistance on call";

    return (
      <section className="w-full py-8 bg-neutral-50/80 border-b border-neutral-200">
        <div
          className="mx-auto px-4 sm:px-6 lg:px-8"
          style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
        >
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-white border border-neutral-200 flex items-center justify-center shrink-0 shadow-2xs text-neutral-800">
                <Truck className="w-5 h-5" style={{ color: globalSettings.colors.accent }} />
              </div>
              <div>
                <h4 className="text-xs font-bold text-neutral-900">{f1Title}</h4>
                <p className="text-[11px] text-neutral-500">{f1Desc}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-white border border-neutral-200 flex items-center justify-center shrink-0 shadow-2xs text-neutral-800">
                <ShieldCheck className="w-5 h-5" style={{ color: globalSettings.colors.accent }} />
              </div>
              <div>
                <h4 className="text-xs font-bold text-neutral-900">{f2Title}</h4>
                <p className="text-[11px] text-neutral-500">{f2Desc}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-white border border-neutral-200 flex items-center justify-center shrink-0 shadow-2xs text-neutral-800">
                <RefreshCw className="w-5 h-5" style={{ color: globalSettings.colors.accent }} />
              </div>
              <div>
                <h4 className="text-xs font-bold text-neutral-900">{f3Title}</h4>
                <p className="text-[11px] text-neutral-500">{f3Desc}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-white border border-neutral-200 flex items-center justify-center shrink-0 shadow-2xs text-neutral-800">
                <Headphones className="w-5 h-5" style={{ color: globalSettings.colors.accent }} />
              </div>
              <div>
                <h4 className="text-xs font-bold text-neutral-900">{f4Title}</h4>
                <p className="text-[11px] text-neutral-500">{f4Desc}</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // 2. Testimonials Grid
  const heading = settings.heading || "Verified Client Experiences";
  const subheading = settings.subheading || "Authentic feedback from verified deliveries across Pakistan.";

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
    <section className="w-full py-16 bg-white border-b border-neutral-200">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8"
        style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
      >
        <div className="text-center max-w-xl mx-auto mb-10">
          <h2
            className="text-2xl sm:text-3xl font-black text-neutral-950 tracking-tight"
            style={{ fontFamily: globalSettings.typography.headingFont }}
          >
            {heading}
          </h2>
          {subheading && <p className="text-sm text-neutral-500 mt-1">{subheading}</p>}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {reviewsToRender.slice(0, 6).map((rev, idx) => (
            <div
              key={idx}
              className="p-6 rounded-xl border border-neutral-200/90 bg-neutral-50/50 flex flex-col justify-between shadow-xs"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-1 text-amber-500">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <p className="text-xs sm:text-sm text-neutral-700 leading-relaxed italic">
                  &ldquo;{rev.comment}&rdquo;
                </p>
              </div>

              <div className="pt-4 border-t border-neutral-200/60 mt-4 flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-neutral-900">{rev.name}</h4>
                  <p className="text-[11px] text-neutral-400">{rev.city}</p>
                </div>
                <span className="text-[10px] font-semibold text-neutral-700 bg-neutral-100 px-2 py-0.5 rounded-full border border-neutral-200">
                  Verified Delivery
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
