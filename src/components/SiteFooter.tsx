import React from "react";
import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-[#e4e2da] bg-[#efeee8] text-[#5c5952]">
      <div className="max-w-[1280px] mx-auto px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-[#e4e2da]">
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-2.5 text-[#1a1917]">
              <span className="w-6 h-6 rounded-md overflow-hidden border border-[#e4e2da] bg-[#fdfcf9]">
                <img
                  src="/axes-hub-logo.png"
                  alt="Axes Hub"
                  className="w-full h-full object-cover"
                />
              </span>
              <span className="text-[15px] font-medium text-[#1a1917]">Axes Hub</span>
            </div>
            <p className="text-sm leading-relaxed max-w-sm text-[#5c5952]">
              Unified commerce operating system for direct-to-consumer brands. Storefront engine, Cash-on-Delivery dispatch, and retail POS with zero platform commission.
            </p>
            <p className="text-xs font-mono text-[#68645b] tabular-nums">
              Developed by Zain ul Abidin (zainaxes) in Layyah, Pakistan
            </p>
          </div>

          <div className="md:col-span-2 space-y-2.5">
            <div className="text-sm font-medium text-[#1a1917]">Platform</div>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/features" className="hover:text-[#1a1917] transition-colors">
                  Features
                </Link>
              </li>
              <li>
                <Link href="/architecture" className="hover:text-[#1a1917] transition-colors">
                  Architecture
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="hover:text-[#1a1917] transition-colors">
                  Pricing
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-2.5">
            <div className="text-sm font-medium text-[#1a1917]">Company</div>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/about" className="hover:text-[#1a1917] transition-colors">
                  About
                </Link>
              </li>
              <li>
                <Link href="/blog" className="hover:text-[#1a1917] transition-colors">
                  Blog
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#1a1917] transition-colors">
                  Contact
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <div className="text-sm font-medium text-[#1a1917]">Direct</div>
            <ul className="space-y-2 text-sm">
              <li>
                <a
                  href="mailto:hello@axeshub.zainaxes.com"
                  className="hover:text-[#1a1917] transition-colors"
                >
                  hello@axeshub.zainaxes.com
                </a>
              </li>
              <li>
                <Link
                  href="/contact"
                  className="hover:text-[#1a1917] transition-colors"
                >
                  Contact Support
                </Link>
              </li>
              <li className="flex items-center gap-4 pt-1">
                <a
                  href="https://www.instagram.com/zainaxes"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#1a1917] transition-colors"
                >
                  Instagram
                </a>
                <a
                  href="https://www.linkedin.com/in/zainaxes"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#1a1917] transition-colors"
                >
                  LinkedIn
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#68645b]">
          <span>Axes Hub Commerce Engine</span>
          <span className="font-mono tabular-nums">2017–2026</span>
        </div>
      </div>
    </footer>
  );
}
