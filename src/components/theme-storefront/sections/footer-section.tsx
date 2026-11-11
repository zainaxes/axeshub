"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck, Truck } from "lucide-react";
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

  const aboutText = settings.aboutText || "Axes Hub delivers tailored apparel silhouettes and integrated storefront commerce.";
  const col1Title = settings.col1Title || "Explore";
  const col2Title = settings.col2Title || "Client care";

  return (
    <footer className="w-full bg-[#161513] text-[#b0a99d] text-xs border-t border-[#262421]">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8 py-16"
        style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          {/* Brand Info */}
          <div className="space-y-4 md:col-span-2">
            <Link href={`/s/${storeSlug}`} className="text-[#efe9de] font-semibold text-lg tracking-tight">
              {commerce.store.name}
            </Link>
            <p className="text-[#b0a99d] max-w-sm leading-relaxed">
              {aboutText}
            </p>
            <div className="pt-2 flex items-center gap-4 text-[#b0a99d]">
              <span className="flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-[#8e887d]" strokeWidth={1.5} />
                Express dispatch
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#8e887d]" strokeWidth={1.5} />
                Cash on Delivery
              </span>
            </div>
          </div>

          {/* Navigation Links Column 1 */}
          <div className="space-y-3">
            <h4 className="text-[#efe9de] font-semibold text-xs">{col1Title}</h4>
            <ul className="space-y-2">
              <li>
                <Link href={`/s/${storeSlug}`} className="hover:text-[#efe9de] transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link href={`/s/${storeSlug}#catalog`} className="hover:text-[#efe9de] transition-colors">
                  All products
                </Link>
              </li>
              <li>
                <Link href={`/s/${storeSlug}/new-drops`} className="hover:text-[#efe9de] transition-colors font-medium">
                  New drops (30 days)
                </Link>
              </li>
              {commerce.categories.slice(0, 3).map((c) => (
                <li key={c.id}>
                  <Link href={`/s/${storeSlug}/collections/${c.slug}`} className="hover:text-[#efe9de] transition-colors">
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Navigation Links Column 2 */}
          <div className="space-y-3">
            <h4 className="text-[#efe9de] font-semibold text-xs">{col2Title}</h4>
            <ul className="space-y-2">
              <li>
                <a
                  href={`https://wa.me/${(commerce.store.whatsappNumber || "923215925249").replace(/[^0-9]/g, "")}?text=Hi%2C%20I%20need%20assistance%20tracking%20my%20order.`}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#efe9de] transition-colors"
                >
                  Order tracking
                </a>
              </li>
              <li>
                <span className="text-[#8e887d]">Doorstep 7-day size exchanges</span>
              </li>
              <li>
                <a
                  href={`https://wa.me/${(commerce.store.whatsappNumber || "923215925249").replace(/[^0-9]/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#efe9de] transition-colors"
                >
                  WhatsApp concierge
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Published Store Policies */}
        <div className="mt-8 pt-4 border-t border-[#262421] text-[#b0a99d]">
          <StorePolicyModal storeSlug={storeSlug} />
        </div>

        {/* Bottom Bar */}
        <div className="mt-6 pt-6 border-t border-[#262421] flex flex-col sm:flex-row items-center justify-between gap-4 text-[#8e887d] text-[11px]">
          <p>© {new Date().getFullYear()} {commerce.store.name}. Powered by <strong className="font-medium text-[#efe9de]">Axes Hub</strong>.</p>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-[#1c1a18] border border-[#262421] text-[#b0a99d] font-mono text-[10px]">
              Cash on Delivery (COD)
            </span>
            <span className="px-2 py-0.5 rounded bg-[#1c1a18] border border-[#262421] text-[#b0a99d] font-mono text-[10px]">
              Trax / Leopards
            </span>
          </div>
        </div>
      </div>

      {/* Storefront Cookie Consent Banner */}
      <StoreCookieBanner storeSlug={storeSlug} />
    </footer>
  );
}
