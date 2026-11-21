"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck, Truck, RefreshCw } from "lucide-react";
import type { StorefrontNavPage } from "./StorefrontHeader";

interface StorefrontFooterProps {
  storeName: string;
  storeSlug: string;
  pages?: StorefrontNavPage[];
}

export function StorefrontFooter({
  storeName,
  storeSlug,
  pages = [],
}: StorefrontFooterProps) {
  const customPages = pages.filter((p) => p.slug !== "home" && p.slug !== "shop");

  return (
    <footer className="bg-[#050508] border-t border-white/10 text-zinc-400 font-sans mt-auto">
      {/* Trust Badges */}
      <div className="border-b border-white/5 py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center md:text-left">
          <div className="flex items-center justify-center md:justify-start gap-3">
            <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-zinc-200">Express Delivery</h4>
              <p className="text-xs text-zinc-500">Fast nationwide courier service</p>
            </div>
          </div>

          <div className="flex items-center justify-center md:justify-start gap-3">
            <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-zinc-200">Direct Doorstep COD</h4>
              <p className="text-xs text-zinc-500">Pay safely upon package inspection</p>
            </div>
          </div>

          <div className="flex items-center justify-center md:justify-start gap-3">
            <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-zinc-200">Hassle-Free Returns</h4>
              <p className="text-xs text-zinc-500">30-day verified replacement policy</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Links */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8">
        {/* Brand Info */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-white font-bold text-base">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
            <span>{storeName}</span>
          </div>
          <p className="text-xs text-zinc-500 leading-relaxed">
            Curated collections and seamless shopping experience powered by Axes Hub.
          </p>
        </div>

        {/* Navigation */}
        <div className="space-y-3">
          <h5 className="text-xs font-semibold text-zinc-200 uppercase tracking-wider">
            Explore Store
          </h5>
          <ul className="space-y-2 text-xs">
            <li>
              <Link href={`/s/${storeSlug}`} className="hover:text-white transition-colors">
                Store Home
              </Link>
            </li>
            <li>
              <Link href={`/s/${storeSlug}/shop`} className="hover:text-white transition-colors">
                Catalog & Shop
              </Link>
            </li>
            <li>
              <Link href={`/s/${storeSlug}/cart`} className="hover:text-white transition-colors">
                Shopping Cart
              </Link>
            </li>
            <li>
              <Link href={`/s/${storeSlug}/checkout`} className="hover:text-white transition-colors">
                Checkout
              </Link>
            </li>
          </ul>
        </div>

        {/* Pages */}
        <div className="space-y-3">
          <h5 className="text-xs font-semibold text-zinc-200 uppercase tracking-wider">
            Company & Pages
          </h5>
          <ul className="space-y-2 text-xs">
            {customPages.length > 0 ? (
              customPages.map((p) => (
                <li key={p.slug}>
                  <Link
                    href={`/s/${storeSlug}/pages/${p.slug}`}
                    className="hover:text-white transition-colors"
                  >
                    {p.title || p.slug.toUpperCase()}
                  </Link>
                </li>
              ))
            ) : (
              <>
                <li>
                  <Link href={`/s/${storeSlug}/contact`} className="hover:text-white transition-colors">
                    Customer Support
                  </Link>
                </li>
              </>
            )}
            <li>
              <Link href={`/s/${storeSlug}/contact`} className="hover:text-white transition-colors">
                Contact Concierge
              </Link>
            </li>
          </ul>
        </div>

        {/* Account & Orders */}
        <div className="space-y-3">
          <h5 className="text-xs font-semibold text-zinc-200 uppercase tracking-wider">
            Customer Account
          </h5>
          <ul className="space-y-2 text-xs">
            <li>
              <Link href={`/s/${storeSlug}/account`} className="hover:text-white transition-colors">
                My Profile
              </Link>
            </li>
            <li>
              <Link href={`/s/${storeSlug}/account/orders`} className="hover:text-white transition-colors">
                Order History
              </Link>
            </li>
          </ul>
        </div>
      </div>

      {/* Copyright */}
      <div className="border-t border-white/5 py-6 px-4 text-center text-xs text-zinc-600">
        <p>© {new Date().getFullYear()} {storeName}. Built with Axes Hub Modern Visual Engine.</p>
      </div>
    </footer>
  );
}
