"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ShoppingBag, User, Menu, X, ChevronRight, Search } from "lucide-react";
import { getStorefrontCart } from "./cart-store";

export interface StorefrontNavPage {
  slug: string;
  title: string;
}

interface StorefrontHeaderProps {
  storeName: string;
  storeSlug: string;
  pages?: StorefrontNavPage[];
  activePath?: string;
}

export function StorefrontHeader({
  storeName,
  storeSlug,
  pages = [],
  activePath = "",
}: StorefrontHeaderProps) {
  const [cartCount, setCartCount] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    // Initial cart count
    const items = getStorefrontCart(storeSlug);
    setCartCount(items.reduce((sum, i) => sum + i.quantity, 0));

    // Listen to real-time cart updates
    const handleCartUpdate = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail?.storeSlug === storeSlug) {
        setCartCount(customEvent.detail.count || 0);
      }
    };

    window.addEventListener("axes_cart_updated", handleCartUpdate);
    return () => window.removeEventListener("axes_cart_updated", handleCartUpdate);
  }, [storeSlug]);

  const navLinks = [
    { label: "Home", href: `/s/${storeSlug}` },
    { label: "Shop", href: `/s/${storeSlug}/shop` },
    ...pages
      .filter((p) => p.slug !== "home" && p.slug !== "shop")
      .map((p) => ({
        label: p.title || p.slug.toUpperCase(),
        href: `/s/${storeSlug}/pages/${p.slug}`,
      })),
    { label: "Contact", href: `/s/${storeSlug}/contact` },
  ];

  return (
    <header className="sticky top-0 z-50 bg-[#09090c]/90 backdrop-blur-md border-b border-white/10 font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Left: Mobile menu toggle + Store Brand */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="md:hidden p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>

          <Link
            href={`/s/${storeSlug}`}
            className="flex items-center gap-2.5 text-white font-bold tracking-tight text-lg hover:opacity-90 transition-opacity"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400/50" />
            <span>{storeName}</span>
          </Link>
        </div>

        {/* Center: Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-400">
          {navLinks.map((link) => {
            const isActive =
              activePath === link.href ||
              (link.href !== `/s/${storeSlug}` && activePath.startsWith(link.href));
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`transition-colors hover:text-white ${
                  isActive ? "text-emerald-400 font-semibold" : ""
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Actions */}
        <div className="flex items-center gap-3">
          <Link
            href={`/s/${storeSlug}/account`}
            aria-label="Account"
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <User className="w-4 h-4" />
          </Link>

          <Link
            href={`/s/${storeSlug}/cart`}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-zinc-800/80 hover:bg-zinc-700/80 border border-white/10 text-xs font-semibold text-white transition-all shadow-sm cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-emerald-400" />
            <span>Cart</span>
            {cartCount > 0 && (
              <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-emerald-500 text-black text-[10px] font-bold font-mono">
                {cartCount}
              </span>
            )}
          </Link>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[100] md:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-4/5 max-w-sm bg-[#101017] border-r border-white/10 h-full p-6 flex flex-col justify-between text-zinc-100 z-10 shadow-2xl">
            <div>
              <div className="flex items-center justify-between pb-6 border-b border-white/10 mb-6">
                <Link
                  href={`/s/${storeSlug}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className="font-bold text-lg text-white flex items-center gap-2"
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                  {storeName}
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="flex flex-col gap-2">
                {navLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-between py-2.5 px-3 rounded-lg text-zinc-300 hover:text-white hover:bg-white/5 text-sm font-medium transition-colors"
                  >
                    <span>{link.label}</span>
                    <ChevronRight className="w-4 h-4 text-zinc-600" />
                  </Link>
                ))}
              </nav>
            </div>

            <div className="pt-6 border-t border-white/10 space-y-3">
              <Link
                href={`/s/${storeSlug}/cart`}
                onClick={() => setMobileMenuOpen(false)}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 text-black font-semibold text-xs flex items-center justify-center gap-2"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>View Cart ({cartCount})</span>
              </Link>
              <Link
                href={`/s/${storeSlug}/account`}
                onClick={() => setMobileMenuOpen(false)}
                className="w-full py-2.5 px-4 rounded-xl bg-zinc-800 text-zinc-300 hover:text-white font-medium text-xs flex items-center justify-center gap-2 border border-white/10"
              >
                <User className="w-4 h-4" />
                <span>My Account</span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
