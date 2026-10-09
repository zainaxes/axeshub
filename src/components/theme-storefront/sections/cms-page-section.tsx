"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Clock, ShieldCheck } from "lucide-react";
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

  const title = pageTitle || settings.title || "About Our Atelier";
  const content =
    pageContent ||
    settings.content ||
    `Welcome to ${storeName}. We craft high-caliber silhouettes built for permanent everyday rotation.

### Our Craft & Philosophy
Every garment is conceived with architectural discipline. We reject the ephemeral speed of disposable fashion, opting instead for heavy cotton weaves, reinforced seams, and custom-calibrated hardware.

### Nationwide Delivery & Customer Care
We partner with premier logistics carriers to provide reliable doorstep Cash on Delivery across Pakistan. All orders are packed in signature branded dustboxes and dispatched within 24 to 48 hours.

### Transparent Exchanges
If a size does not fit you impeccably, our concierge team coordinates seamless 7-day exchanges directly via WhatsApp.`;

  return (
    <section className="w-full py-12 sm:py-20">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8 max-w-3xl"
        style={{ maxWidth: `${Math.min(900, globalSettings.layout.maxContentWidth)}px` }}
      >
        <Link
          href={`/s/${storeSlug}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-neutral-900 dark:hover:text-white mb-8 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Storefront</span>
        </Link>

        <header className="mb-10 pb-6 border-b border-neutral-200 dark:border-neutral-800">
          <span
            className="text-xs font-bold uppercase tracking-widest block mb-2"
            style={{ color: globalSettings.colors.accent }}
          >
            OFFICIAL INFORMATION & POLICY
          </span>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-neutral-900 dark:text-white uppercase">
            {title}
          </h1>
          <div className="flex items-center gap-4 mt-4 text-xs text-neutral-400 font-mono">
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              Published by {storeName} Atelier
            </span>
          </div>
        </header>

        {/* Formatted Content */}
        <div className="prose dark:prose-invert prose-neutral max-w-none text-sm sm:text-base leading-relaxed space-y-6 text-neutral-700 dark:text-neutral-300">
          {content.split("\n\n").map((para: string, idx: number) => {
            if (para.startsWith("### ")) {
              return (
                <h3
                  key={idx}
                  className="text-lg sm:text-xl font-bold uppercase tracking-wide text-neutral-900 dark:text-white pt-4"
                >
                  {para.replace("### ", "")}
                </h3>
              );
            }
            return <p key={idx}>{para}</p>;
          })}
        </div>

        <div className="mt-14 pt-8 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-neutral-500">
            <ShieldCheck className="w-4 h-4 text-neutral-500" />
            <span>Verified Official Store Document</span>
          </div>
          <Link
            href={`/s/${storeSlug}/contact`}
            className="text-xs font-bold uppercase tracking-wider hover:underline"
            style={{ color: globalSettings.colors.accent }}
          >
            Have Questions? Contact Us →
          </Link>
        </div>
      </div>
    </section>
  );
}
