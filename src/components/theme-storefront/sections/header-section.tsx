"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Search, ShoppingBag, Menu, X, ChevronRight, User } from "lucide-react";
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
    const text = settings.text || "Complimentary express delivery on orders over PKR 3,000";
    const linkUrl = resolveStoreHref(settings.linkUrl, storeSlug, `/s/${storeSlug}#catalog`);
    const bgColor = settings.bgColor || globalSettings.colors.primary;
    const textColor = settings.textColor || "#ffffff";

    return (
      <aside
        aria-label="Announcement"
        className="w-full py-2 px-4 text-center text-xs font-medium transition-colors"
        style={{ backgroundColor: bgColor, color: textColor }}
      >
        <Link href={linkUrl} className="hover:underline inline-flex items-center gap-1.5 justify-center">
          <span>{text}</span>
          <ChevronRight className="w-3.5 h-3.5 opacity-80" strokeWidth={1.5} />
        </Link>
      </aside>
    );
  }

  // 2. Main Store Header
  const isSticky = settings.isSticky !== false;
  const layout = settings.layout || "left"; // left | center | minimal

  const filteredProducts = searchQuery.trim()
    ? commerce.products.filter(p => p.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : [];

  return (
    <>
      <header
        className={`w-full z-40 transition-colors border-b border-[#e4e2da] bg-[#fdfcf9] ${
          isSticky ? "sticky top-0" : "relative"
        }`}
      >
        <div
          className="mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4"
          style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
        >
          {/* Mobile Menu Button */}
          <div className="flex items-center gap-2 lg:hidden">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="p-2 text-[#1a1917] hover:bg-[#efeee8] rounded-md transition-colors"
            >
              <Menu className="w-5 h-5" strokeWidth={1.5} />
            </button>
          </div>

          {/* Brand Logo / Title */}
          <div className={`flex items-center ${layout === "center" ? "lg:flex-1 lg:justify-center" : ""}`}>
            <Link
              href={`/s/${storeSlug}`}
              className="flex items-center gap-2.5 text-decoration-none"
            >
              {globalSettings.brand.logoUrl ? (
                <img
                  src={globalSettings.brand.logoUrl}
                  alt={commerce.store.name}
                  className="h-9 w-auto object-contain"
                />
              ) : (
                <span
                  className="font-semibold text-lg tracking-tight text-[#1a1917]"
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
                className="text-xs font-medium text-[#1a1917] hover:text-[#5c5952] transition-colors"
              >
                Home
              </Link>
              <Link
                href={`/s/${storeSlug}#catalog`}
                className="text-xs font-medium text-[#5c5952] hover:text-[#1a1917] transition-colors"
              >
                Catalogue
              </Link>
              <Link
                href={`/s/${storeSlug}/new-drops`}
                className="text-xs font-medium text-[#5c5952] hover:text-[#1a1917] transition-colors flex items-center gap-1.5"
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: globalSettings.colors.accent }}
                />
                New drops
              </Link>
              {commerce.categories.slice(0, 4).map((cat) => (
                <Link
                  key={cat.id}
                  href={`/s/${storeSlug}/collections/${cat.slug}`}
                  className="text-xs font-medium text-[#5c5952] hover:text-[#1a1917] transition-colors"
                >
                  {cat.name}
                </Link>
              ))}
            </nav>
          )}

          {/* Right Header Controls (Search, Account & Cart) */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {settings.enableSearch !== false && (
              <button
                onClick={() => setSearchOpen(!searchOpen)}
                aria-label="Search catalog"
                className="p-2 text-[#5c5952] hover:text-[#1a1917] rounded-md hover:bg-[#efeee8] transition-colors"
              >
                <Search className="w-4 h-4" strokeWidth={1.5} />
              </button>
            )}

            <Link
              href={`/s/${storeSlug}/account`}
              aria-label="Customer account"
              className="p-2 text-[#5c5952] hover:text-[#1a1917] rounded-md hover:bg-[#efeee8] transition-colors"
            >
              <User className="w-4 h-4" strokeWidth={1.5} />
            </Link>

            <button
              onClick={onOpenCart}
              aria-label="Open shopping cart"
              className="relative p-2 text-[#1a1917] hover:bg-[#efeee8] rounded-md transition-colors"
            >
              <ShoppingBag className="w-4 h-4" strokeWidth={1.5} />
              {cartCount > 0 && (
                <span
                  className="absolute top-1 right-1 w-4 h-4 rounded-full text-[10px] font-semibold font-mono tabular-nums text-white flex items-center justify-center"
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
          <div className="border-t border-[#e4e2da] bg-[#fdfcf9] p-4 shadow-md">
            <div
              className="mx-auto max-w-2xl"
              style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
            >
              <div className="relative">
                <Search className="absolute left-3.5 top-3 w-4 h-4 text-[#68645b]" strokeWidth={1.5} />
                <input
                  type="text"
                  placeholder="Search products by title, category, or style..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoFocus
                  className="w-full pl-10 pr-10 py-2.5 text-sm bg-[#f7f6f2] border border-[#dcd9cf] rounded-md focus:outline-none focus:border-[#1a1917] text-[#1a1917]"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="absolute right-3 top-3 text-[#68645b] hover:text-[#1a1917]"
                  >
                    <X className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                )}
              </div>

              {/* Search Results */}
              {searchQuery.trim() && (
                <div className="mt-3 max-h-60 overflow-y-auto divide-y divide-[#e4e2da]">
                  {filteredProducts.length === 0 ? (
                    <div className="p-4 text-center text-xs text-[#5c5952]">
                      No products matching &ldquo;{searchQuery}&rdquo;
                    </div>
                  ) : (
                    filteredProducts.slice(0, 5).map((prod) => (
                      <Link
                        key={prod.id}
                        href={`/s/${storeSlug}/products/${prod.slug}`}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center gap-3 p-2.5 hover:bg-[#f7f6f2] transition-colors rounded-md"
                      >
                        <img
                          src={prod.images[0]?.url || "https://images.unsplash.com/photo-1523381294911-8d3cead13475?q=80&w=200&auto=format&fit=crop"}
                          alt={prod.name}
                          className="w-10 h-12 object-cover rounded bg-[#efeee8] border border-[#e4e2da]"
                        />
                        <div className="flex-1">
                          <p className="text-xs font-semibold text-[#1a1917] line-clamp-1">{prod.name}</p>
                          <p className="text-xs font-medium font-mono tabular-nums text-[#5c5952]">PKR {prod.price.toLocaleString()}</p>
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
          <div className="fixed inset-0 bg-[#161513]/50" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-4/5 max-w-sm bg-[#fdfcf9] border-r border-[#dcd9cf] h-full p-6 flex flex-col z-10 shadow-xl">
            <div className="flex items-center justify-between pb-4 border-b border-[#e4e2da]">
              <span className="font-semibold text-base text-[#1a1917]">{commerce.store.name}</span>
              <button
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-md text-[#5c5952] hover:text-[#1a1917] hover:bg-[#efeee8]"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto py-6 space-y-4">
              <Link
                href={`/s/${storeSlug}`}
                onClick={() => setMobileMenuOpen(false)}
                className="block text-sm font-semibold text-[#1a1917]"
              >
                Home
              </Link>
              <Link
                href={`/s/${storeSlug}#catalog`}
                onClick={() => setMobileMenuOpen(false)}
                className="block text-sm font-semibold text-[#1a1917]"
              >
                All products
              </Link>
              <Link
                href={`/s/${storeSlug}/new-drops`}
                onClick={() => setMobileMenuOpen(false)}
                className="block text-sm font-semibold text-[#1a1917] flex items-center gap-2"
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: globalSettings.colors.accent }}
                />
                New drops (30 days)
              </Link>
              <Link
                href={`/s/${storeSlug}/account`}
                onClick={() => setMobileMenuOpen(false)}
                className="block text-sm font-semibold text-[#1a1917] flex items-center gap-2"
              >
                <User className="w-4 h-4 text-[#5c5952]" strokeWidth={1.5} />
                My account
              </Link>

              <div className="pt-4 border-t border-[#e4e2da]">
                <p className="text-xs font-medium text-[#68645b] mb-2">Categories</p>
                {commerce.categories.map((c) => (
                  <Link
                    key={c.id}
                    href={`/s/${storeSlug}/collections/${c.slug}`}
                    onClick={() => setMobileMenuOpen(false)}
                    className="block py-1.5 text-xs font-medium text-[#5c5952] hover:text-[#1a1917]"
                  >
                    {c.name}
                  </Link>
                ))}
              </div>
            </nav>

            {commerce.store.whatsappNumber && (
              <div className="pt-4 border-t border-[#e4e2da]">
                <p className="text-xs text-[#5c5952]">Need styling assistance?</p>
                <a
                  href={`https://wa.me/${commerce.store.whatsappNumber.replace(/[^0-9]/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 block w-full py-2.5 text-center text-xs font-medium text-white rounded-md transition-opacity hover:opacity-90"
                  style={{ backgroundColor: globalSettings.colors.primary }}
                >
                  WhatsApp concierge
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
