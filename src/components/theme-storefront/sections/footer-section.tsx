"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck, Truck, CreditCard } from "lucide-react";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";
import { CommerceContext } from "@/lib/theme-engine/bindings";
import { StorePolicyModal } from "@/components/theme-storefront/store-policy-modal";
import { StoreCookieBanner } from "@/components/theme-storefront/store-cookie-banner";

interface FooterSectionProps {
  sectionId: string;
  type: string;
  settings: Record<string, any>;
  globalSettings: GlobalThemeSettings;
  commerce: CommerceContext;
}

export function FooterSection({
  settings,
  globalSettings,
  commerce,
}: FooterSectionProps) {
  const storeSlug = commerce.store.slug;

  const aboutText = settings.aboutText || "ZEDOT delivers architectural silhouettes, curated craftsmanship, and commerce built in.";
  const col1Title = settings.col1Title || "Explore";
  const col2Title = settings.col2Title || "Client Care";

  return (
    <footer className="w-full bg-neutral-950 text-neutral-400 text-xs border-t border-neutral-800">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8 py-16"
        style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          {/* Brand Info */}
          <div className="space-y-4 md:col-span-2">
            <Link href={`/s/${storeSlug}`} className="text-white font-black text-lg tracking-tight uppercase">
              {commerce.store.name}
            </Link>
            <p className="text-neutral-400 max-w-sm leading-relaxed">
              {aboutText}
            </p>
            <div className="pt-2 flex items-center gap-4 text-neutral-500">
              <span className="flex items-center gap-1.5"><Truck className="w-4 h-4 text-emerald-400" /> Express Dispatch</span>
              <span className="flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-emerald-400" /> Cash on Delivery</span>
            </div>
          </div>

          {/* Navigation Links Column 1 */}
          <div className="space-y-3">
            <h4 className="text-white font-bold uppercase tracking-wider text-xs">{col1Title}</h4>
            <ul className="space-y-2">
              <li>
                <Link href={`/s/${storeSlug}`} className="hover:text-white transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link href={`/s/${storeSlug}#catalog`} className="hover:text-white transition-colors">
                  All Products
                </Link>
              </li>
              <li>
                <Link href={`/s/${storeSlug}/new-drops`} className="hover:text-white transition-colors text-emerald-400 font-semibold">
                  New Drops (30 Days)
                </Link>
              </li>
              {commerce.categories.slice(0, 3).map((c) => (
                <li key={c.id}>
                  <Link href={`/s/${storeSlug}/collections/${c.slug}`} className="hover:text-white transition-colors">
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Navigation Links Column 2 */}
          <div className="space-y-3">
            <h4 className="text-white font-bold uppercase tracking-wider text-xs">{col2Title}</h4>
            <ul className="space-y-2">
              <li>
                <a
                  href={`https://wa.me/${(commerce.store.whatsappNumber || "923215925249").replace(/[^0-9]/g, "")}?text=Hi%2C%20I%20need%20assistance%20tracking%20my%20order.`}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white transition-colors"
                >
                  Order Tracking
                </a>
              </li>
              <li>
                <span className="text-neutral-500">Doorstep 7-Day Size Exchanges</span>
              </li>
              <li>
                <a
                  href={`https://wa.me/${(commerce.store.whatsappNumber || "923215925249").replace(/[^0-9]/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white transition-colors"
                >
                  WhatsApp Concierge
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Published Store Policies (Tasks 61, 67, 68) */}
        <div className="mt-8 pt-4 border-t border-neutral-900/60">
          <StorePolicyModal storeSlug={storeSlug} />
        </div>

        {/* Bottom Bar */}
        <div className="mt-6 pt-6 border-t border-neutral-900 flex flex-col sm:flex-row items-center justify-between gap-4 text-neutral-500 text-[11px]">
          <p>© {new Date().getFullYear()} {commerce.store.name}. Powered by <strong className="text-neutral-300">ZEDOT</strong>.</p>
          <div className="flex items-center gap-3">
            <span className="px-2 py-0.5 rounded bg-neutral-900 border border-neutral-800 text-neutral-300 font-mono text-[10px]">
              CASH ON DELIVERY (COD)
            </span>
            <span className="px-2 py-0.5 rounded bg-neutral-900 border border-neutral-800 text-neutral-300 font-mono text-[10px]">
              TRAX / LEOPARDS
            </span>
          </div>
        </div>
      </div>

      {/* Storefront Cookie Consent Banner (Task 62) */}
      <StoreCookieBanner storeSlug={storeSlug} />
    </footer>
  );
}
