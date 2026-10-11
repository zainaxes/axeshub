"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { exitStoreManagement } from "@/app/dashboard/admin/stores/actions";
import { OrderSoundAlert } from "@/components/order-sound-alert";
import { LogoutButton } from "@/components/logout-button";
import { GlobalCommandPalette } from "@/components/global-command-palette";
import { SidekickDrawer } from "@/components/sidekick-drawer";
import { Sparkles } from "lucide-react";

interface NavigationProps {
  isSuperAdmin?: boolean;
  isManagingStore?: boolean;
  storeName?: string;
  storeSlug?: string;
}

const mainNavItems = [
  {
    label: "Home",
    href: "/dashboard",
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </svg>
    ),
  },
  {
    label: "Orders",
    href: "/dashboard/orders",
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
        <line x1="3" y1="6" x2="21" y2="6" />
        <path d="M16 10a4 4 0 0 1-8 0" />
      </svg>
    ),
  },
  {
    label: "Products",
    href: "/dashboard/products",
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
        <line x1="7" y1="7" x2="7.01" y2="7" />
      </svg>
    ),
  },
  {
    label: "Categories",
    href: "/dashboard/categories",
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
      </svg>
    ),
  },
  {
    label: "Customers",
    href: "/dashboard/customers",
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    label: "Discounts",
    href: "/dashboard/discounts",
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
        <circle cx="7.5" cy="7.5" r="1.5" />
        <path d="M9 15l6-6" />
      </svg>
    ),
  },
  {
    label: "Upsells",
    href: "/dashboard/upsells",
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
      </svg>
    ),
  },
  {
    label: "Reviews",
    href: "/dashboard/reviews",
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
    ),
  },
  {
    label: "Marketing",
    href: "/dashboard/marketing",
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 17H2a3 3 0 0 0 3-3V9a7 7 0 0 1 14 0v5a3 3 0 0 0 3 3zm-8.27 4a2 2 0 0 1-3.46 0" />
      </svg>
    ),
  },
  {
    label: "Loyalty",
    href: "/dashboard/loyalty",
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="8" r="6" />
        <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
      </svg>
    ),
  },
  {
    label: "Bundles",
    href: "/dashboard/bundles",
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
        <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
      </svg>
    ),
  },
  {
    label: "Support",
    href: "/dashboard/support",
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    ),
  },
  {
    label: "Analytics",
    href: "/dashboard/analytics",
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
      </svg>
    ),
  },
  {
    label: "ZED Studio",
    href: "/dashboard/zed",
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
      </svg>
    ),
  },
];

export function DashboardTopBar({
  storeName = "My Store",
  storeSlug = "",
  isSuperAdmin = false,
  isManagingStore = false,
}: NavigationProps) {
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isSidekickOpen, setIsSidekickOpen] = useState(false);
  const initials = storeName
    ? storeName
        .split(" ")
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "MS";

  return (
    <>
      <header className="h-[52px] w-full bg-[#111111] border-b border-[#222222] px-4 flex items-center justify-between text-white shrink-0 z-40 select-none">
        {/* Left: Logo & Store Switcher */}
        <div className="flex items-center gap-3 min-w-[200px]">
          <Link
            href={isSuperAdmin && !isManagingStore ? "/dashboard/admin/stores" : "/dashboard"}
            className="flex items-center gap-2"
          >
            <div className="w-7 h-7 rounded-full overflow-hidden border border-white/20 flex items-center justify-center shadow-xs">
              <img src="/zedot-logo.png" alt="ZEDOT" className="w-full h-full object-cover" />
            </div>
            <span className="font-semibold text-sm tracking-tight text-white/95 hidden sm:inline">
              ZEDOT
            </span>
          </Link>

          {/* Store Identifier Pill */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-white/90 text-xs font-medium cursor-pointer transition-colors max-w-[160px]">
            <span className="w-2 h-2 rounded-full bg-white shrink-0 animate-pulse" />
            <span className="truncate">{storeName}</span>
            <svg className="w-3 h-3 text-white/60 ml-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </div>

          {isSuperAdmin && (
            <span className="hidden lg:inline-flex items-center rounded bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white border border-white/20">
              SUPER ADMIN
            </span>
          )}
        </div>

        {/* Center: Shopify-Style Search Bar */}
        <div className="flex-1 max-w-md mx-4 hidden md:block">
          <button
            type="button"
            onClick={() => setIsCommandPaletteOpen(true)}
            className="relative flex items-center w-full text-left group"
          >
            <div className="absolute left-3 text-white/50 group-hover:text-white/80 pointer-events-none transition-colors">
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </div>
            <div className="w-full h-8 pl-8 pr-16 text-xs text-white/60 group-hover:text-white/90 bg-white/[0.08] hover:bg-white/[0.12] border border-white/10 focus:border-white/40 rounded-lg flex items-center transition-all shadow-inner">
              Search orders, products, customers...
            </div>
            <div className="absolute right-2 flex items-center pointer-events-none">
              <kbd className="px-1.5 py-0.5 text-[10px] font-mono text-white/45 bg-white/10 rounded border border-white/10">
                Ctrl K
              </kbd>
            </div>
          </button>
        </div>

        {/* Right: Actions, View Store, Alerts, Sidekick, Profile */}
        <div className="flex items-center gap-2.5 min-w-[200px] justify-end">
          {/* Sidekick Assistant Trigger */}
          <button
            type="button"
            onClick={() => setIsSidekickOpen(true)}
            title="Open Zed Store Agent"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-[#e9e9e0] text-xs font-semibold transition-colors shadow-xs"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Zed</span>
          </button>

          {/* Prominent "View Store ↗" Button */}
          {storeSlug && (
            <a
              href={`/s/${storeSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              title="Open customer storefront in new tab"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-[#e9e9e0] text-xs font-medium transition-colors shadow-xs"
            >
              <svg className="w-3.5 h-3.5 text-[#e9e9e0]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <span className="hidden sm:inline">View store</span>
              <svg className="w-3 h-3 text-white/60" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="7" y1="17" x2="17" y2="7" />
                <polyline points="7 7 17 7 17 17" />
              </svg>
            </a>
          )}

          {/* Order Audio Sound Alert Indicator */}
          <OrderSoundAlert storeSlug={storeSlug} />

          {/* Notification Bell */}
          <button
            aria-label="Notifications"
            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 flex items-center justify-center text-white/70 hover:text-white transition-colors"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
          </button>

          {/* Store Avatar & Logout */}
          <div className="flex items-center gap-2 pl-1 border-l border-white/10">
            <div
              title={storeName}
              className="w-7 h-7 rounded-full bg-neutral-800 border border-neutral-700 text-white font-bold text-[11px] flex items-center justify-center shadow-xs"
            >
              {initials}
            </div>
            <div className="hidden sm:block text-xs font-medium text-white/80">
              <LogoutButton />
            </div>
          </div>
        </div>
      </header>

      {/* Global Command Palette Dialog */}
      <GlobalCommandPalette 
        isOpen={isCommandPaletteOpen} 
        onClose={() => setIsCommandPaletteOpen(false)} 
        storeSlug={storeSlug} 
      />

      {/* Sidekick AI Drawer */}
      <SidekickDrawer
        isOpen={isSidekickOpen}
        onClose={() => setIsSidekickOpen(false)}
        storeName={storeName}
      />
    </>
  );
}

export function Sidebar({
  isSuperAdmin = false,
  isManagingStore = false,
  storeName = "",
  storeSlug = "",
}: NavigationProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleExit() {
    await exitStoreManagement();
    router.push("/dashboard/admin/stores");
    router.refresh();
  }

  return (
    <aside className="hidden md:flex md:w-56 md:flex-col shrink-0 bg-[#e9e9e0] border-r border-[#d4d4cb] select-none">
      {/* Super Admin Back Banner */}
      {isSuperAdmin && isManagingStore && (
        <div className="p-3 border-b border-[#d4d4cb] bg-[#deded4]/60">
          <button
            onClick={handleExit}
            className="w-full flex items-center gap-1.5 rounded-md border border-[#c8c8bd] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#111111] hover:bg-[#f6f6f2] transition-colors shadow-2xs"
          >
            ← Exit to Master Control
          </button>
        </div>
      )}

      {/* Main Nav Links */}
      <nav className="flex-1 px-2.5 py-3 space-y-0.5 overflow-y-auto">
        {/* SUPER ADMIN MASTER VIEW */}
        {isSuperAdmin && !isManagingStore && (
          <div className="space-y-1 mb-2">
            <Link
              href="/dashboard/admin/stores"
              className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold bg-[#111111] text-white transition-colors"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
              All Client Stores
            </Link>
          </div>
        )}

        {/* Regular Store Nav Items */}
        {(!isSuperAdmin || isManagingStore) &&
          mainNavItems.map((item) => {
            const isActive =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors ${
                  isActive
                    ? "bg-[#d7d7cc] text-[#000000] font-semibold shadow-2xs"
                    : "text-[#1a1a1a] hover:bg-[#deded4] hover:text-[#000000] font-[450]"
                }`}
              >
                <span className={isActive ? "text-[#000000]" : "text-[#2a2a2a]"}>
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}

        {/* Sales Channels Group (Shopify Style) */}
        {(!isSuperAdmin || isManagingStore) && (
          <div className="pt-3 mt-2 border-t border-[#d8d8cc]">
            <div className="px-2.5 pb-1 text-[11px] font-bold text-[#62625a] uppercase tracking-wider">
              Sales channels
            </div>

            {/* Online Store with Eye Icon */}
            <div className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] text-[#1a1a1a] hover:bg-[#deded4] transition-colors group">
              <Link
                href="/dashboard/theme"
                className="flex items-center gap-2.5 font-[450] text-[#1a1a1a] group-hover:text-[#000000] flex-1"
              >
                <svg className="w-4 h-4 text-[#2a2a2a]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                  <path d="M3 3h18v18H3z" />
                  <path d="M3 9h18" />
                </svg>
                <span>Online Store</span>
              </Link>
              {storeSlug && (
                <a
                  href={`/s/${storeSlug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="View live website"
                  className="p-1 rounded hover:bg-[#cfcfc3] text-[#55554e] hover:text-[#000000]"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                </a>
              )}
            </div>

            {/* Theme & Design */}
            <Link
              href="/dashboard/theme"
              className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors ${
                pathname === "/dashboard/theme"
                  ? "bg-[#d7d7cc] text-[#000000] font-semibold shadow-2xs"
                  : "text-[#1a1a1a] hover:bg-[#deded4] hover:text-[#000000] font-[450]"
              }`}
            >
              <svg className="w-4 h-4 text-[#2a2a2a]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                <circle cx="12" cy="12" r="10" />
                <path d="m4.93 4.93 4.24 4.24" />
                <path d="m14.83 9.17 4.24-4.24" />
                <path d="m14.83 14.83 4.24 4.24" />
                <path d="m9.17 14.83-4.24 4.24" />
                <circle cx="12" cy="12" r="4" />
              </svg>
              <span>Themes &amp; Styling</span>
            </Link>

            {/* Point of Sale (POS) Channel */}
            <Link
              href="/dashboard/pos"
              className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors ${
                pathname.startsWith("/dashboard/pos")
                  ? "bg-[#d7d7cc] text-[#000000] font-semibold shadow-2xs"
                  : "text-[#1a1a1a] hover:bg-[#deded4] hover:text-[#000000] font-[450]"
              }`}
            >
              <svg className="w-4 h-4 text-[#2a2a2a]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                <path d="M3 3h18v18H3z" />
                <path d="M7 8h10" />
                <path d="M7 12h10" />
                <path d="M7 16h6" />
              </svg>
              <span>Point of Sale</span>
            </Link>
          </div>
        )}
      </nav>

      {/* Bottom: Settings */}
      <div className="p-2 border-t border-[#d4d4cb] space-y-1">
        <Link
          href="/dashboard/settings"
          className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors ${
            pathname === "/dashboard/settings"
              ? "bg-[#d7d7cc] text-[#000000] font-semibold"
              : "text-[#111111] hover:bg-[#deded4] font-[450]"
          }`}
        >
          <svg className="w-4 h-4 text-[#222222]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
          <span>Settings</span>
        </Link>
      </div>
    </aside>
  );
}

export function MobileNav({
  isSuperAdmin = false,
  isManagingStore = false,
  storeSlug = "",
}: NavigationProps) {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 flex md:hidden border-t border-[#262626] bg-[#111111] text-white">
      {mainNavItems.slice(0, 5).map((item) => {
        const isActive =
          item.href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex flex-1 flex-col items-center gap-1 py-2 text-[11px] font-medium transition-colors ${
              isActive ? "text-white font-semibold" : "text-white/60 hover:text-white"
            }`}
          >
            {item.icon}
            <span className="truncate max-w-[55px]">{item.label}</span>
          </Link>
        );
      })}
      {storeSlug && (
        <a
          href={`/s/${storeSlug}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-1 flex-col items-center gap-1 py-2 text-[11px] font-medium text-white/90 hover:text-white"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          <span>Store ↗</span>
        </a>
      )}
    </nav>
  );
}
