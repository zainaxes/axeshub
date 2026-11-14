"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, ChevronRight, Clock, ShieldCheck } from "lucide-react";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";
import { CommerceContext } from "@/lib/theme-engine/bindings";

interface CmsPageSectionProps {
  sectionId: string;
  type: string;
  settings: Record<string, any>;
  globalSettings: GlobalThemeSettings;
  commerce: CommerceContext;
  pageTitle?: string;
  pageContent?: string;
}

export function CmsPageSection({
  settings,
  globalSettings,
  commerce,
  pageTitle,
  pageContent,
}: CmsPageSectionProps) {
  const storeSlug = commerce.store.slug;
  const storeName = commerce.store.name;

  const title = pageTitle || settings.title || "About our studio";
  const content =
    pageContent ||
    settings.content ||
    `Welcome to ${storeName}. We craft tailored garments built for everyday rotation.

### Our craft and materials
Every garment is built with heavyweight cotton weaves, reinforced seams, and calibrated hardware.

### Nationwide delivery and care
We partner with courier carriers to provide doorstep Cash on Delivery across Pakistan. Orders are dispatched within 24 to 48 hours.

### Transparent exchanges
If a size does not fit, our support team coordinates 7-day doorstep exchanges with zero hassle.`;

  return (
    <section className="w-full py-12 sm:py-20 bg-[#fdfcf9]">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8 max-w-3xl"
        style={{ maxWidth: `${Math.min(900, globalSettings.layout.maxContentWidth)}px` }}
      >
        <Link
          href={`/s/${storeSlug}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5c5952] hover:text-[#1a1917] mb-8 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
          <span>Return to storefront</span>
        </Link>

        <header className="mb-10 pb-6 border-b border-[#e4e2da]">
          <span
            className="text-xs font-medium block mb-2"
            style={{ color: globalSettings.colors.accent }}
          >
            Store information and policy
          </span>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-[#1a1917]">
            {title}
          </h1>
          <div className="flex items-center gap-4 mt-4 text-xs text-[#5c5952] font-mono">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#68645b]" strokeWidth={1.5} />
              Published by {storeName}
            </span>
          </div>
        </header>

        {/* Formatted Content */}
        <div className="max-w-none text-sm sm:text-base leading-relaxed space-y-6 text-[#5c5952]">
          {content.split("\n\n").map((para: string, idx: number) => {
            if (para.startsWith("### ")) {
              return (
                <h3
                  key={idx}
                  className="text-lg sm:text-xl font-semibold text-[#1a1917] pt-4"
                >
                  {para.replace("### ", "")}
                </h3>
              );
            }
            return <p key={idx}>{para}</p>;
          })}
        </div>

        <div className="mt-14 pt-8 border-t border-[#e4e2da] flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-[#5c5952]">
            <ShieldCheck className="w-4 h-4 text-[#68645b]" strokeWidth={1.5} />
            <span>Official store document</span>
          </div>
          <Link
            href={`/s/${storeSlug}/contact`}
            className="text-xs font-medium hover:underline flex items-center gap-1"
            style={{ color: globalSettings.colors.accent }}
          >
            <span>Have questions? Contact us</span>
            <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </Link>
        </div>
      </div>
    </section>
  );
}
