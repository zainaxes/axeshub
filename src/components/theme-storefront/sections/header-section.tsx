"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Search, ShoppingBag, Menu, X, ArrowRight, User } from "lucide-react";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";
import { CommerceContext } from "@/lib/theme-engine/bindings";
import { resolveStoreHref } from "@/lib/theme-engine/utils";

interface HeaderSectionProps {
  sectionId: string;
  type: string;
  settings: Record<string, any>;
  globalSettings: GlobalThemeSettings;
  commerce: CommerceContext;
  onOpenCart?: () => void;
  cartCount?: number;
}

export function HeaderSection({
  type,
  settings,
  globalSettings,
  commerce,
  onOpenCart,
  cartCount = 0,
}: HeaderSectionProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const storeSlug = commerce.store.slug;

  // 1. Announcement Bar
  if (type === "announcement-bar") {
    const text = settings.text || "COMPLIMENTARY EXPRESS DELIVERY ON ORDERS OVER PKR 3,000";
    const linkUrl = resolveStoreHref(settings.linkUrl, storeSlug, `/s/${storeSlug}#catalog`);
    const bgColor = settings.bgColor || globalSettings.colors.primary;
    const textColor = settings.textColor || "#ffffff";

    return (
      <aside
        aria-label="Announcement"
        className="w-full py-2 px-4 text-center text-xs font-semibold tracking-wider uppercase transition-colors"
        style={{ backgroundColor: bgColor, color: textColor }}
      >
        <Link href={linkUrl} className="hover:underline inline-flex items-center gap-1.5 justify-center">
          <span>{text}</span>
          <ArrowRight className="w-3 h-3 opacity-80" />
        </Link>
      </aside>
    );
  }

  // 2. Main Store Header
  const isSticky = settings.isSticky !== false;
  const layout = settings.layout || "left"; // left | center | minimal
  const rawLinks = typeof settings.navLinks === "string" ? settings.navLinks.split(",") : ["Catalogue", "New Drops", "Best Sellers", "About"];
  const navLinks = rawLinks.map((l: string) => l.trim()).filter(Boolean);

  const filteredProducts = searchQuery.trim()
    ? commerce.products.filter(p => p.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : [];

  return (
    <>
      <header
        className={`w-full z-40 transition-all border-b border-neutral-200/80 bg-white/95 backdrop-blur-md ${
          isSticky ? "sticky top-0 shadow-2xs" : "relative"
        }`}
      >
        <div
          className="mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-4"
          style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
        >
          {/* Mobile Menu Button */}
          <div className="flex items-center gap-2 lg:hidden">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open Navigation Menu"
              className="p-2 text-neutral-800 hover:text-neutral-950"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>

          {/* Brand Logo / Title */}
          <div className={`flex items-center ${layout === "center" ? "lg:flex-1 lg:justify-center" : ""}`}>
            <Link
              href={`/s/${storeSlug}`}
              className="flex items-center gap-2.5 text-decoration-none group"
            >
              {globalSettings.brand.logoUrl ? (
                <img
                  src={globalSettings.brand.logoUrl}
                  alt={commerce.store.name}
                  className="h-9 w-auto object-contain"
                />
              ) : (
                <span
                  className="font-black text-xl tracking-tight text-neutral-950 uppercase"
                  style={{ fontFamily: globalSettings.typography.headingFont }}
                >
                  {commerce.store.name}
                </span>
              )}
            </Link>
          </div>

          {/* Desktop Navigation Links */}
          {layout !== "center" && (
            <nav className="hidden lg:flex items-center gap-6 flex-1 justify-center">
              <Link
                href={`/s/${storeSlug}`}
                className="text-xs font-bold uppercase tracking-wider text-neutral-800 hover:text-neutral-950 transition-colors"
              >
                Home
              </Link>
              <Link
                href={`/s/${storeSlug}#catalog`}
                className="text-xs font-bold uppercase tracking-wider text-neutral-600 hover:text-neutral-950 transition-colors"
              >
                Catalogue
              </Link>
              <Link
                href={`/s/${storeSlug}/new-drops`}
                className="text-xs font-bold uppercase tracking-wider text-neutral-600 hover:text-neutral-950 transition-colors flex items-center gap-1.5"
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: globalSettings.colors.accent }}
                />
                New Drops
              </Link>
              {commerce.categories.slice(0, 4).map((cat) => (
                <Link
                  key={cat.id}
                  href={`/s/${storeSlug}/collections/${cat.slug}`}
                  className="text-xs font-bold uppercase tracking-wider text-neutral-600 hover:text-neutral-950 transition-colors"
                >
                  {cat.name}
                </Link>
              ))}
            </nav>
          )}

          {/* Right Header Controls (Search, Account & Cart) */}
          <div className="flex items-center gap-2 sm:gap-3">
            {settings.enableSearch !== false && (
              <button
                onClick={() => setSearchOpen(!searchOpen)}
                aria-label="Search Catalog"
                className="p-2 text-neutral-700 hover:text-neutral-950 rounded-full hover:bg-neutral-100 transition-colors"
              >
                <Search className="w-4 h-4" />
              </button>
            )}

            {/* Customer Account Button (Section 4.1 Requirement) */}
            <Link
              href={`/s/${storeSlug}/account`}
              aria-label="Customer Account"
              className="p-2 text-neutral-700 hover:text-neutral-950 rounded-full hover:bg-neutral-100 transition-colors"
            >
              <User className="w-4.5 h-4.5" />
            </Link>

            <button
              onClick={onOpenCart}
              aria-label="Open Shopping Cart"
              className="relative p-2 text-neutral-800 hover:text-neutral-950 rounded-full hover:bg-neutral-100 transition-colors"
            >
              <ShoppingBag className="w-5 h-5" />
              {cartCount > 0 && (
                <span
                  className="absolute top-1 right-1 w-4 h-4 rounded-full text-[10px] font-bold text-white flex items-center justify-center"
                  style={{ backgroundColor: globalSettings.colors.primary }}
                >
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Predictive Search Dropdown */}
        {searchOpen && (
          <div className="border-t border-neutral-200 bg-white p-4 shadow-xl animate-in slide-in-from-top-2">
            <div
              className="mx-auto max-w-2xl"
              style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
            >
              <div className="relative">
                <Search className="absolute left-3.5 top-3 w-4 h-4 text-neutral-600" />
                <input
                  type="text"
                  placeholder="Search products by title, category, or style..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoFocus
                  className="w-full pl-10 pr-10 py-2.5 text-sm bg-neutral-50 border border-neutral-200 rounded-lg focus:outline-none focus:border-neutral-950 text-neutral-900"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3 top-3 text-neutral-600 hover:text-neutral-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Search Results */}
              {searchQuery.trim() && (
                <div className="mt-3 max-h-60 overflow-y-auto divide-y divide-neutral-100">
                  {filteredProducts.length === 0 ? (
                    <div className="p-4 text-center text-xs text-neutral-600">
                      No products matching &ldquo;{searchQuery}&rdquo;
                    </div>
                  ) : (
                    filteredProducts.slice(0, 5).map((prod) => (
                      <Link
                        key={prod.id}
                        href={`/s/${storeSlug}/products/${prod.slug}`}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center gap-3 p-2.5 hover:bg-neutral-50 transition-colors rounded"
                      >
                        <img
                          src={prod.images[0]?.url || "https://images.unsplash.com/photo-1523381294911-8d3cead13475?q=80&w=200&auto=format&fit=crop"}
                          alt={prod.name}
                          className="w-10 h-12 object-cover rounded bg-neutral-100"
                        />
                        <div className="flex-1">
                          <p className="text-xs font-bold text-neutral-900 line-clamp-1">{prod.name}</p>
                          <p className="text-[11px] font-semibold text-neutral-500">PKR {prod.price.toLocaleString()}</p>
                        </div>
                      </Link>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-4/5 max-w-sm bg-white h-full p-6 flex flex-col z-10 shadow-2xl animate-in slide-in-from-left">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200">
              <span className="font-bold text-base text-neutral-950">{commerce.store.name}</span>
              <button onClick={() => setMobileMenuOpen(false)} className="p-1 text-neutral-500">
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto py-6 space-y-4">
              <Link
                href={`/s/${storeSlug}`}
                onClick={() => setMobileMenuOpen(false)}
                className="block text-sm font-bold uppercase text-neutral-900"
              >
                Home
              </Link>
              <Link
                href={`/s/${storeSlug}#catalog`}
                onClick={() => setMobileMenuOpen(false)}
                className="block text-sm font-bold uppercase text-neutral-900"
              >
                All Products
              </Link>
              <Link
                href={`/s/${storeSlug}/new-drops`}
                onClick={() => setMobileMenuOpen(false)}
                className="block text-sm font-bold uppercase text-neutral-900 flex items-center gap-2"
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: globalSettings.colors.accent }}
                />
                New Drops (30 Days)
              </Link>
              <Link
                href={`/s/${storeSlug}/account`}
                onClick={() => setMobileMenuOpen(false)}
                className="block text-sm font-bold uppercase text-neutral-900 flex items-center gap-2"
              >
                <User className="w-4 h-4 text-neutral-500" />
                My Account
              </Link>

              <div className="pt-4 border-t border-neutral-100">
                <p className="text-xs font-semibold text-neutral-600 uppercase tracking-wider mb-2">Categories</p>
                {commerce.categories.map((c) => (
                  <Link
                    key={c.id}
                    href={`/s/${storeSlug}/collections/${c.slug}`}
                    onClick={() => setMobileMenuOpen(false)}
                    className="block py-1.5 text-xs font-medium text-neutral-700"
                  >
                    {c.name}
                  </Link>
                ))}
              </div>
            </nav>

            <div className="pt-4 border-t border-neutral-200">
              <p className="text-xs text-neutral-500">Need styling assistance?</p>
              <a
                href={`https://wa.me/${(commerce.store.whatsappNumber || "923215925249").replace(/[^0-9]/g, "")}`}
                target="_blank"
                rel="noreferrer"
                className="mt-2 block w-full py-2.5 text-center text-xs font-bold uppercase tracking-wider text-white rounded transition-opacity hover:opacity-90"
                style={{ backgroundColor: globalSettings.colors.primary }}
              >
                WhatsApp Concierge
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
