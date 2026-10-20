"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { exitStoreManagement } from "@/app/dashboard/admin/stores/actions";
import { OrderSoundAlert } from "@/components/order-sound-alert";
import { LogoutButton } from "@/components/logout-button";
import { GlobalCommandPalette } from "@/components/global-command-palette";
import { SidekickDrawer } from "@/components/sidekick-drawer";
import {
  Home,
  ShoppingBag,
  Tag,
  FolderTree,
  Users,
  BadgePercent,
  TrendingUp,
  Star,
  Megaphone,
  Award,
  Boxes,
  Headphones,
  BarChart3,
  Zap,
  Globe,
  CreditCard,
  Settings,
  ChevronDown,
  Search,
  ExternalLink,
  Bell,
  Sparkles,
  Building2,
  Eye,
} from "lucide-react";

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
    icon: Home,
  },
  {
    label: "Orders",
    href: "/dashboard/orders",
    icon: ShoppingBag,
  },
  {
    label: "Products",
    href: "/dashboard/products",
    icon: Tag,
  },
  {
    label: "Categories",
    href: "/dashboard/categories",
    icon: FolderTree,
  },
  {
    label: "Customers",
    href: "/dashboard/customers",
    icon: Users,
  },
  {
    label: "Discounts",
    href: "/dashboard/discounts",
    icon: BadgePercent,
  },
  {
    label: "Upsells",
    href: "/dashboard/upsells",
    icon: TrendingUp,
  },
  {
    label: "Reviews",
    href: "/dashboard/reviews",
    icon: Star,
  },
  {
    label: "Marketing",
    href: "/dashboard/marketing",
    icon: Megaphone,
  },
  {
    label: "Loyalty",
    href: "/dashboard/loyalty",
    icon: Award,
  },
  {
    label: "Bundles",
    href: "/dashboard/bundles",
    icon: Boxes,
  },
  {
    label: "Support",
    href: "/dashboard/support",
    icon: Headphones,
  },
  {
    label: "Analytics",
    href: "/dashboard/analytics",
    icon: BarChart3,
  },
  {
    label: "ZED Studio",
    href: "/dashboard/zed",
    icon: Zap,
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

          {/* Store Identifier Pill with static active status dot */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/15 border border-white/15 text-white/90 text-xs font-medium cursor-pointer transition-colors max-w-[160px]">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span className="truncate">{storeName}</span>
            <ChevronDown className="w-3 h-3 text-white/60 ml-0.5 shrink-0" />
          </div>

          {isSuperAdmin && (
            <span className="hidden lg:inline-flex items-center rounded bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white border border-white/20">
              SUPER ADMIN
            </span>
          )}
        </div>

        {/* Center: Search Bar */}
        <div className="flex-1 max-w-md mx-4 hidden md:block">
          <button
            type="button"
            onClick={() => setIsCommandPaletteOpen(true)}
            className="relative flex items-center w-full text-left group"
          >
            <div className="absolute left-3 text-white/50 group-hover:text-white/80 pointer-events-none transition-colors">
              <Search className="w-3.5 h-3.5" />
            </div>
            <div className="w-full h-8 pl-8 pr-16 text-xs text-white/70 group-hover:text-white bg-white/10 hover:bg-white/15 border border-white/15 focus:border-white/40 rounded-lg flex items-center transition-all shadow-inner">
              Search orders, products, customers...
            </div>
            <div className="absolute right-2 flex items-center pointer-events-none">
              <kbd className="px-1.5 py-0.5 text-[10px] font-mono text-white/50 bg-white/10 rounded border border-white/15">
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
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold transition-colors shadow-xs"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Zed</span>
          </button>

          {/* Prominent "View Store" Button */}
          {storeSlug && (
            <a
              href={`/s/${storeSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              title="Open customer storefront in new tab"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-medium transition-colors shadow-xs"
            >
              <Eye className="w-3.5 h-3.5 text-white/80" />
              <span className="hidden sm:inline">View store</span>
              <ExternalLink className="w-3 h-3 text-white/60 ml-0.5" />
            </a>
          )}

          {/* Order Audio Sound Alert Indicator */}
          <OrderSoundAlert storeSlug={storeSlug} />

          {/* Notification Bell */}
          <button
            aria-label="Notifications"
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white/70 hover:text-white transition-colors"
          >
            <Bell className="w-4 h-4" />
          </button>

          {/* Store Avatar & Logout */}
          <div className="flex items-center gap-2 pl-1 border-l border-white/15">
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
    <aside className="hidden md:flex md:w-56 md:flex-col shrink-0 bg-[#f7f7f4] border-r border-border select-none">
      {/* Super Admin Back Banner */}
      {isSuperAdmin && isManagingStore && (
        <div className="p-3 border-b border-border bg-neutral-100/60">
          <button
            onClick={handleExit}
            className="w-full flex items-center gap-1.5 rounded-md border border-border bg-white px-2.5 py-1.5 text-xs font-semibold text-foreground hover:bg-neutral-50 transition-colors shadow-2xs"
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
              className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold bg-neutral-900 text-white transition-colors"
            >
              <Building2 className="w-4 h-4 text-white" />
              All Client Stores
            </Link>
          </div>
        )}

        {/* Regular Store Nav Items */}
        {(!isSuperAdmin || isManagingStore) &&
          mainNavItems.map((item) => {
            const Icon = item.icon;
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
                    ? "bg-neutral-200/80 text-foreground font-semibold shadow-2xs"
                    : "text-neutral-700 hover:bg-neutral-200/50 hover:text-foreground font-[450]"
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? "text-foreground" : "text-neutral-600"}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}

        {/* Sales Channels Group */}
        {(!isSuperAdmin || isManagingStore) && (
          <div className="pt-3 mt-2 border-t border-border">
            <div className="px-2.5 pb-1 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              Sales channels
            </div>

            {/* Online Store & Theme Customizer */}
            <div className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] text-neutral-700 hover:bg-neutral-200/50 transition-colors group">
              <Link
                href="/dashboard/theme"
                className={`flex items-center gap-2.5 font-[450] flex-1 ${
                  pathname === "/dashboard/theme" ? "font-semibold text-foreground" : "text-neutral-700 group-hover:text-foreground"
                }`}
              >
                <Globe className="w-4 h-4 text-neutral-600" />
                <span>Online Store</span>
              </Link>
              {storeSlug && (
                <a
                  href={`/s/${storeSlug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="View live storefront"
                  className="p-1 rounded hover:bg-neutral-200 text-muted-foreground hover:text-foreground"
                >
                  <Eye className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            {/* Point of Sale (POS) Channel */}
            <Link
              href="/dashboard/pos"
              className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors ${
                pathname.startsWith("/dashboard/pos")
                  ? "bg-neutral-200/80 text-foreground font-semibold shadow-2xs"
                  : "text-neutral-700 hover:bg-neutral-200/50 hover:text-foreground font-[450]"
              }`}
            >
              <CreditCard className="w-4 h-4 text-neutral-600" />
              <span>Point of Sale</span>
            </Link>

            {/* Shopify Polaris Architecture Suite */}
            <Link
              href="/shopify-preview"
              className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors ${
                pathname === "/shopify-preview"
                  ? "bg-[#008060] text-white font-semibold shadow-2xs"
                  : "text-emerald-800 hover:bg-emerald-100/60 font-semibold"
              }`}
            >
              <Sparkles className="w-4 h-4 text-emerald-600" />
              <span>Polaris Suite ⚡</span>
            </Link>
          </div>
        )}
      </nav>

      {/* Bottom: Settings */}
      <div className="p-2 border-t border-border space-y-1">
        <Link
          href="/dashboard/settings"
          className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors ${
            pathname === "/dashboard/settings"
              ? "bg-neutral-200/80 text-foreground font-semibold"
              : "text-neutral-800 hover:bg-neutral-200/50 font-[450]"
          }`}
        >
          <Settings className="w-4 h-4 text-neutral-700" />
          <span>Settings</span>
        </Link>
      </div>
    </aside>
  );
}

export function MobileNav({
  storeSlug = "",
}: NavigationProps) {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 flex md:hidden border-t border-neutral-800 bg-[#111111] text-white">
      {mainNavItems.slice(0, 5).map((item) => {
        const Icon = item.icon;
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
            <Icon className="w-4 h-4" />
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
          <ExternalLink className="w-4 h-4" />
          <span>Store ↗</span>
        </a>
      )}
    </nav>
  );
}
