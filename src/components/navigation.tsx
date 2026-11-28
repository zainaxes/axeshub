"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { exitStoreManagement } from "@/app/dashboard/admin/stores/actions";
import { OrderSoundAlert } from "@/components/order-sound-alert";
import { LogoutButton } from "@/components/logout-button";
import { GlobalCommandPalette } from "@/components/global-command-palette";
import { AxesAgentTopNotifications } from "@/components/axes-agent/AxesAgentTopNotifications";
import { PublishStoreModal } from "@/components/storefront/PublishStoreModal";
import { axesAgentSidebarStore } from "@/lib/axes-agent/sidebar-store";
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
  Globe,
  CreditCard,
  Settings,
  Search,
  ExternalLink,
  Building2,
  Eye,
  ArrowLeft,
  LayoutTemplate,
  Sliders,
  Terminal,
  Menu,
  X,
  AppWindow,
  Smartphone,
  Plus,
} from "lucide-react";
import type { MobileRemoteConfig, RemoteNavItem } from "@/lib/mobile/remote-config";

export interface NavigationProps {
  isSuperAdmin?: boolean;
  isManagingStore?: boolean;
  storeId?: string;
  storeName?: string;
  storeSlug?: string;
  userEmail?: string;
}

// Core Primary Items
const coreNavItems = [
  { label: "Home", href: "/dashboard", icon: Home },
  { label: "Orders", href: "/dashboard/orders", icon: ShoppingBag },
  { label: "Products", href: "/dashboard/products", icon: Tag },
  { label: "Collections", href: "/dashboard/categories", icon: FolderTree },
  { label: "Customers", href: "/dashboard/customers", icon: Users },
  { label: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
  { label: "Marketing", href: "/dashboard/marketing", icon: Megaphone },
  { label: "Discounts", href: "/dashboard/discounts", icon: BadgePercent },
];

// Sales Channels
const salesChannelItems = [
  { label: "Online Store", href: "/dashboard/theme", icon: Globe },
  { label: "Page Builder", href: "/builder", icon: LayoutTemplate, external: true },
  { label: "Point of Sale", href: "/dashboard/pos", icon: CreditCard },
];

// Extended Commerce Apps & Tools
const appsNavItems = [
  { label: "App Store", href: "/dashboard/apps", icon: AppWindow },
  { label: "Bundles", href: "/dashboard/bundles", icon: Boxes },
  { label: "Upsells", href: "/dashboard/upsells", icon: TrendingUp },
  { label: "Reviews", href: "/dashboard/reviews", icon: Star },
  { label: "Loyalty", href: "/dashboard/loyalty", icon: Award },
  { label: "Support", href: "/dashboard/support", icon: Headphones },
];

function useRemoteNavFilter() {
  const [remoteConfig, setRemoteConfig] = useState<MobileRemoteConfig | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/mobile/config")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: MobileRemoteConfig | null) => {
        if (active && data) setRemoteConfig(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const disabled = new Set(remoteConfig?.disabledFeatures || []);
  const isEnabled = (href: string, label: string) => {
    const slug = href.split("/").pop()?.toLowerCase() || "";
    return (
      !disabled.has(href.toLowerCase()) &&
      !disabled.has(label.toLowerCase()) &&
      !disabled.has(slug)
    );
  };

  const mergeSection = <T extends { label: string; href: string; icon: any; external?: boolean }>(
    base: T[],
    section: RemoteNavItem["section"]
  ) => {
    const filtered = base.filter((item) => isEnabled(item.href, item.label));
    const extras = (remoteConfig?.customNavItems || [])
      .filter((item) => item.section === section && isEnabled(item.href, item.label))
      .map((item) => ({
        label: item.label,
        href: item.href,
        icon: ExternalLink,
        external: item.external,
      }));
    return [...filtered, ...extras];
  };

  return {
    coreItems: mergeSection(coreNavItems, "core"),
    channelItems: mergeSection(salesChannelItems, "channels"),
    appItems: mergeSection(appsNavItems, "apps"),
    remoteVersion: remoteConfig?.latestVersionName,
  };
}

// Lightweight cross-component mobile drawer signal
let mobileDrawerListener: ((open: boolean) => void) | null = null;
let isMobileDrawerCurrentlyOpen = false;

export function toggleMobileDrawer(forced?: boolean) {
  isMobileDrawerCurrentlyOpen = forced !== undefined ? forced : !isMobileDrawerCurrentlyOpen;
  if (mobileDrawerListener) {
    mobileDrawerListener(isMobileDrawerCurrentlyOpen);
  }
}

export function DashboardTopBar({
  storeName = "Store",
  storeSlug = "",
  userEmail = "owner",
  isSuperAdmin = false,
  isManagingStore = false,
}: NavigationProps) {
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);
  const [liveDomainInfo, setLiveDomainInfo] = useState<{
    isPublished: boolean;
    liveUrl: string;
  } | null>(null);

  useEffect(() => {
    if (!storeSlug) return;
    let isMounted = true;
    fetch("/api/admin/domains")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.store && isMounted) {
          setLiveDomainInfo({
            isPublished: Boolean(data.store.isPublished),
            liveUrl: data.store.liveUrl || `https://${data.store.slug}.zainaxes.com`,
          });
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, [storeSlug]);

  const handleLiveStoreClick = (e: React.MouseEvent) => {
    if (!liveDomainInfo?.isPublished) {
      e.preventDefault();
      setIsPublishModalOpen(true);
    }
  };

  useEffect(() => {
    function handleShortcut(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  const storeInitial = (storeName || "A").charAt(0).toUpperCase();

  return (
    <>
      <header className="h-14 w-full bg-black border-b border-[#1F1F1F] px-4 flex items-center justify-between text-white shrink-0 z-40 select-none">
        {/* Left: Minimal Monochrome Brand Anchor */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => toggleMobileDrawer()}
            className="md:hidden p-1.5 rounded text-white hover:bg-[#1A1A1A] transition-colors cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            <Menu className="w-4 h-4 stroke-[1.75]" />
          </button>

          <Link
            href={isSuperAdmin && !isManagingStore ? "/dashboard/admin/stores" : "/dashboard"}
            className="flex items-center gap-2.5"
          >
            <div className="w-7 h-7 min-w-[28px] max-w-[28px] h-[28px] min-h-[28px] max-h-[28px] rounded overflow-hidden flex items-center justify-center shrink-0 bg-black border border-[#2E2E2E]">
              <img
                src="/axes-hub-logo.png"
                alt="Axes Hub"
                width={28}
                height={28}
                className="w-7 h-7 block object-contain"
                style={{ width: "28px", height: "28px", maxWidth: "28px", maxHeight: "28px" }}
              />
            </div>
            <div className="flex flex-col text-left">
              <span className="font-medium text-xs tracking-tight text-white flex items-center gap-1.5">
                {storeName}
                <span className="text-[10px] text-[#A3A3A3] font-mono border border-[#333333] px-1 py-0.2 rounded-xs hidden sm:inline">
                  LIVE
                </span>
              </span>
              <span className="text-[10px] text-[#737373] font-mono leading-none truncate max-w-[120px] hidden sm:inline">
                {storeSlug ? `${storeSlug}.zainaxes.com` : "axes hub"}
              </span>
            </div>
          </Link>
        </div>

        {/* Center: Command Search Input */}
        <div className="flex-1 max-w-md mx-4">
          <button
            type="button"
            onClick={() => setIsCommandPaletteOpen(true)}
            className="w-full h-8.5 flex items-center justify-between px-3 rounded bg-[#111111] hover:bg-[#1A1A1A] border border-[#262626] hover:border-[#383838] text-xs text-[#8C8C8C] hover:text-white transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 text-[#737373] shrink-0 stroke-[1.75]" />
              <span className="truncate">Search orders, products, settings...</span>
            </span>
            <kbd className="hidden sm:inline-block px-1 py-0.5 text-[10px] font-mono text-[#737373] bg-black rounded border border-[#2E2E2E]">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {storeSlug && (
            <a
              href={liveDomainInfo?.liveUrl || `/s/${storeSlug}`}
              onClick={handleLiveStoreClick}
              target="_blank"
              rel="noopener noreferrer"
              title={liveDomainInfo?.isPublished ? "Visit live store" : "Setup & publish live store"}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded bg-transparent hover:bg-[#1A1A1A] border border-[#2E2E2E] text-white text-xs font-medium transition-colors"
            >
              <Eye className="w-3.5 h-3.5 stroke-[1.75]" />
              <span className="hidden lg:inline text-xs">Live store</span>
              <ExternalLink className="w-3 h-3 text-[#737373] stroke-[1.5]" />
            </a>
          )}

          {/* Axes Agent Button */}
          <button
            type="button"
            onClick={() => axesAgentSidebarStore.toggle()}
            title="Toggle Axes Agent"
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded bg-white hover:bg-neutral-200 text-black text-xs font-medium transition-colors cursor-pointer"
          >
            <Terminal className="w-3.5 h-3.5 stroke-[1.75]" />
            <span className="hidden sm:inline">Axes Agent</span>
          </button>

          <AxesAgentTopNotifications />

          {/* User Profile Pill */}
          <div className="flex items-center gap-2 pl-2 border-l border-[#262626]">
            <div className="w-7 h-7 bg-[#1A1A1A] border border-[#333333] text-white flex items-center justify-center text-xs font-semibold shrink-0">
              {storeInitial}
            </div>
            <div className="hidden xl:flex flex-col text-left">
              <span className="text-xs font-medium text-white leading-tight truncate max-w-[80px]">
                {storeName}
              </span>
              <span className="text-[10px] text-[#737373] font-mono leading-none truncate max-w-[80px]">
                owner
              </span>
            </div>
          </div>
        </div>
      </header>

      <PublishStoreModal
        isOpen={isPublishModalOpen}
        onClose={() => setIsPublishModalOpen(false)}
        storeSlug={storeSlug}
        onPublished={(newUrl) => {
          setLiveDomainInfo({ isPublished: true, liveUrl: newUrl });
          window.open(newUrl, "_blank");
        }}
      />

      <GlobalCommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        storeSlug={storeSlug}
      />
    </>
  );
}

export function Sidebar({
  isSuperAdmin = false,
  isManagingStore = false,
  storeId = "",
  storeName = "My Store",
  storeSlug = "",
}: NavigationProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { coreItems, channelItems, appItems } = useRemoteNavFilter();

  async function handleExit() {
    await exitStoreManagement();
    router.push("/dashboard/admin/stores");
    router.refresh();
  }

  return (
    <aside className="hidden md:flex md:w-60 md:flex-col shrink-0 bg-white border-r border-[#E5E5E5] select-none text-black">
      {isSuperAdmin && isManagingStore && (
        <div className="p-3 border-b border-[#E5E5E5]">
          <button
            onClick={handleExit}
            className="w-full h-8 flex items-center gap-2 rounded border border-[#E5E5E5] bg-white px-2.5 text-xs font-medium text-black hover:bg-[#F5F5F5] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 stroke-[1.75]" />
            <span>Master control</span>
          </button>
        </div>
      )}

      {/* Flat Monochrome Navigation List */}
      <nav className="flex-1 px-3 py-3 overflow-y-auto space-y-4">
        {isSuperAdmin && !isManagingStore && (
          <div className="space-y-0.5 mb-2">
            <Link
              href="/dashboard/admin/stores"
              className="flex items-center gap-2.5 h-8.5 rounded-md px-2.5 text-xs font-medium bg-[#F5F5F5] text-black"
            >
              <Building2 className="w-4 h-4 stroke-[1.75]" />
              <span>All client stores</span>
            </Link>
            <Link
              href="/dashboard/admin/errors"
              className={`flex items-center gap-2.5 h-8.5 rounded-md px-2.5 text-xs transition-colors ${
                pathname.startsWith("/dashboard/admin/errors")
                  ? "bg-[#F5F5F5] text-black font-semibold"
                  : "text-[#525252] hover:text-black hover:bg-[#F5F5F5]"
              }`}
            >
              <BarChart3 className="w-4 h-4 stroke-[1.75]" />
              <span>Error monitor</span>
            </Link>
            <Link
              href="/dashboard/admin/mobile"
              className={`flex items-center gap-2.5 h-8.5 rounded-md px-2.5 text-xs transition-colors ${
                pathname.startsWith("/dashboard/admin/mobile")
                  ? "bg-[#F5F5F5] text-black font-semibold"
                  : "text-[#525252] hover:text-black hover:bg-[#F5F5F5]"
              }`}
            >
              <Smartphone className="w-4 h-4 stroke-[1.75]" />
              <span>Mobile & OTA config</span>
            </Link>
          </div>
        )}

        {/* 1. Core Section */}
        {(!isSuperAdmin || isManagingStore) && (
          <div className="space-y-0.5">
            {coreItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`group flex items-center gap-2.5 h-8.5 rounded-md px-2.5 text-xs transition-colors ${
                    isActive
                      ? "bg-[#F5F5F5] text-black font-semibold"
                      : "text-[#525252] hover:text-black hover:bg-[#F5F5F5] font-normal"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 stroke-[1.75] ${
                      isActive ? "text-black" : "text-[#737373] group-hover:text-black"
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        )}

        {/* 2. Sales Channels */}
        {(!isSuperAdmin || isManagingStore) && (
          <div className="pt-3 border-t border-[#E5E5E5] space-y-0.5">
            <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#737373]">
              Sales channels
            </div>

            {channelItems.map((item) => {
              const Icon = item.icon;
              const isActive = !item.external && pathname.startsWith(item.href);

              if (item.external) {
                return (
                  <a
                    key={item.href}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center justify-between h-8.5 rounded-md px-2.5 text-xs transition-colors text-[#525252] hover:text-black hover:bg-[#F5F5F5] font-normal"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 stroke-[1.75] text-[#737373] group-hover:text-black" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <ExternalLink className="w-3 h-3 text-[#A3A3A3] shrink-0" />
                  </a>
                );
              }

              return (
                <div
                  key={item.href}
                  className={`flex items-center justify-between h-8.5 rounded-md px-2.5 text-xs transition-colors ${
                    isActive
                      ? "bg-[#F5F5F5] text-black font-semibold"
                      : "text-[#525252] hover:text-black hover:bg-[#F5F5F5] font-normal"
                  }`}
                >
                  <Link href={item.href} className="flex items-center gap-2.5 flex-1 min-w-0">
                    <Icon
                      className={`w-4 h-4 stroke-[1.75] ${
                        isActive ? "text-black" : "text-[#737373]"
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                  {storeSlug && item.href === "/dashboard/theme" && (
                    <a
                      href={`/s/${storeSlug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="View live storefront"
                      className="p-1 rounded text-[#737373] hover:text-black"
                    >
                      <Eye className="w-3.5 h-3.5 stroke-[1.75]" />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* 3. Apps & Tools */}
        {(!isSuperAdmin || isManagingStore) && (
          <div className="pt-3 border-t border-[#E5E5E5] space-y-0.5">
            <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#737373]">
              Apps & Tools
            </div>

            {appItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`group flex items-center gap-2.5 h-8.5 rounded-md px-2.5 text-xs transition-colors ${
                    isActive
                      ? "bg-[#F5F5F5] text-black font-semibold"
                      : "text-[#525252] hover:text-black hover:bg-[#F5F5F5] font-normal"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 stroke-[1.75] ${
                      isActive ? "text-black" : "text-[#737373] group-hover:text-black"
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        )}
      </nav>

      {/* 4. Bottom Dock */}
      <div className="p-3 border-t border-[#E5E5E5] space-y-1 bg-white">
        {(!isSuperAdmin || isManagingStore) && (
          <Link
            href="/dashboard/axes-agent/settings"
            className={`flex items-center gap-2.5 h-8.5 rounded-md px-2.5 text-xs transition-colors ${
              pathname.startsWith("/dashboard/axes-agent/settings")
                ? "bg-[#F5F5F5] text-black font-semibold"
                : "text-[#525252] hover:text-black hover:bg-[#F5F5F5]"
            }`}
          >
            <Sliders className="w-4 h-4 stroke-[1.75] text-[#737373]" />
            <span className="truncate">Axes Agent Settings</span>
          </Link>
        )}

        <Link
          href="/dashboard/settings"
          className={`flex items-center gap-2.5 h-8.5 rounded-md px-2.5 text-xs transition-colors ${
            pathname.startsWith("/dashboard/settings")
              ? "bg-[#F5F5F5] text-black font-semibold"
              : "text-[#525252] hover:text-black hover:bg-[#F5F5F5]"
          }`}
        >
          <Settings className="w-4 h-4 stroke-[1.75] text-[#737373]" />
          <span>Settings</span>
        </Link>

        <div className="pt-2 mt-2 border-t border-[#E5E5E5] space-y-2 px-1">
          <div className="flex items-center justify-between gap-2 text-xs text-black">
            <span className="inline-flex items-center gap-1.5 font-medium truncate">
              <span className="w-1.5 h-1.5 bg-black shrink-0" />
              <span className="truncate">{storeName}</span>
            </span>
            <LogoutButton />
          </div>
          {storeSlug && <OrderSoundAlert storeId={storeId} storeSlug={storeSlug} />}
        </div>
      </div>
    </aside>
  );
}

export function MobileNav({
  isSuperAdmin = false,
  isManagingStore = false,
  storeSlug = "",
  storeName = "Store",
}: NavigationProps) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { coreItems, channelItems, appItems, remoteVersion } = useRemoteNavFilter();

  useEffect(() => {
    mobileDrawerListener = (open: boolean) => {
      setDrawerOpen(open);
    };
    return () => {
      mobileDrawerListener = null;
    };
  }, []);

  const quickItems = [
    { label: "Home", href: "/dashboard", icon: Home },
    { label: "Orders", href: "/dashboard/orders", icon: ShoppingBag },
    { label: "Products", href: "/dashboard/products", icon: Tag },
    { label: "Apps", href: "/dashboard/apps", icon: AppWindow },
  ];

  return (
    <>
      {/* Fixed Bottom Dock */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex md:hidden border-t border-[#E5E5E5] bg-white text-black pb-[env(safe-area-inset-bottom)]">
        {quickItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-1 flex-col items-center justify-center gap-1 h-14 text-[10px] transition-colors ${
                isActive ? "text-black font-semibold bg-[#F5F5F5]" : "text-[#737373] hover:text-black"
              }`}
            >
              <Icon className="w-4 h-4 stroke-[1.75]" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={() => toggleMobileDrawer(true)}
          className={`flex flex-1 flex-col items-center justify-center gap-1 h-14 text-[10px] transition-colors cursor-pointer ${
            drawerOpen ? "text-black font-semibold bg-[#F5F5F5]" : "text-[#737373] hover:text-black"
          }`}
        >
          <Menu className="w-4 h-4 stroke-[1.75]" />
          <span>Menu</span>
        </button>
      </nav>

      {/* Slide-out Mobile Drawer (Zero Glassmorphism, Strict Black & White) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/60 transition-opacity"
            onClick={() => toggleMobileDrawer(false)}
          />

          <div className="relative w-[290px] max-w-[85vw] bg-white h-full flex flex-col z-10 text-black border-r border-[#E5E5E5]">
            <div className="p-4 border-b border-[#E5E5E5] flex items-center justify-between bg-white">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-6 h-6 min-w-[24px] max-w-[24px] h-[24px] min-h-[24px] max-h-[24px] rounded overflow-hidden flex items-center justify-center shrink-0 bg-black">
                  <img
                    src="/axes-hub-logo.png"
                    alt="Axes Hub"
                    width={24}
                    height={24}
                    className="w-6 h-6 block object-contain"
                    style={{ width: "24px", height: "24px", maxWidth: "24px", maxHeight: "24px" }}
                  />
                </div>
                <span className="font-semibold text-sm text-black truncate">{storeName}</span>
              </div>
              <button
                type="button"
                onClick={() => toggleMobileDrawer(false)}
                aria-label="Close menu"
                className="p-1.5 text-[#737373] hover:text-black cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[1.75]" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-4">
              {(!isSuperAdmin || isManagingStore) && (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/dashboard/products/new"
                    onClick={() => toggleMobileDrawer(false)}
                    className="h-9 px-2.5 rounded-md bg-black text-white text-xs font-medium flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[1.75]" />
                    <span>Add product</span>
                  </Link>
                  {storeSlug ? (
                    <a
                      href={`/s/${storeSlug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => toggleMobileDrawer(false)}
                      className="h-9 px-2.5 rounded-md border border-[#E5E5E5] bg-white text-black text-xs font-medium flex items-center justify-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5 stroke-[1.75]" />
                      <span>View store</span>
                    </a>
                  ) : null}
                </div>
              )}

              {isSuperAdmin && !isManagingStore && (
                <div className="space-y-0.5">
                  <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#737373]">
                    Master Control
                  </div>
                  <Link
                    href="/dashboard/admin/stores"
                    onClick={() => toggleMobileDrawer(false)}
                    className="flex items-center gap-2.5 h-9 rounded-md px-2.5 text-xs text-black hover:bg-[#F5F5F5]"
                  >
                    <Building2 className="w-4 h-4 stroke-[1.75]" />
                    <span>All client stores</span>
                  </Link>
                  <Link
                    href="/dashboard/admin/errors"
                    onClick={() => toggleMobileDrawer(false)}
                    className="flex items-center gap-2.5 h-9 rounded-md px-2.5 text-xs text-black hover:bg-[#F5F5F5]"
                  >
                    <BarChart3 className="w-4 h-4 stroke-[1.75]" />
                    <span>Error monitor</span>
                  </Link>
                  <Link
                    href="/dashboard/admin/mobile"
                    onClick={() => toggleMobileDrawer(false)}
                    className="flex items-center gap-2.5 h-9 rounded-md px-2.5 text-xs text-black hover:bg-[#F5F5F5]"
                  >
                    <Smartphone className="w-4 h-4 stroke-[1.75]" />
                    <span>Mobile & OTA config</span>
                  </Link>
                </div>
              )}

              {(!isSuperAdmin || isManagingStore) && (
                <>
                  <div>
                    <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#737373]">
                      Core
                    </div>
                    <div className="space-y-0.5">
                      {coreItems.map((item) => {
                        const Icon = item.icon;
                        const isActive =
                          item.href === "/dashboard"
                            ? pathname === "/dashboard"
                            : pathname.startsWith(item.href);

                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => toggleMobileDrawer(false)}
                            className={`flex items-center gap-2.5 h-9 rounded-md px-2.5 text-xs ${
                              isActive
                                ? "bg-[#F5F5F5] text-black font-semibold"
                                : "text-[#525252] hover:bg-[#F5F5F5]"
                            }`}
                          >
                            <Icon className="w-4 h-4 stroke-[1.75]" />
                            <span>{item.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#737373]">
                      Sales channels
                    </div>
                    <div className="space-y-0.5">
                      {channelItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = !item.external && pathname.startsWith(item.href);

                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => toggleMobileDrawer(false)}
                            className={`flex items-center gap-2.5 h-9 rounded-md px-2.5 text-xs ${
                              isActive
                                ? "bg-[#F5F5F5] text-black font-semibold"
                                : "text-[#525252] hover:bg-[#F5F5F5]"
                            }`}
                          >
                            <Icon className="w-4 h-4 stroke-[1.75]" />
                            <span>{item.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#737373]">
                      Apps & Tools
                    </div>
                    <div className="space-y-0.5">
                      {appItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = pathname.startsWith(item.href);

                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => toggleMobileDrawer(false)}
                            className={`flex items-center gap-2.5 h-9 rounded-md px-2.5 text-xs ${
                              isActive
                                ? "bg-[#F5F5F5] text-black font-semibold"
                                : "text-[#525252] hover:bg-[#F5F5F5]"
                            }`}
                          >
                            <Icon className="w-4 h-4 stroke-[1.75]" />
                            <span>{item.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="p-3 border-t border-[#E5E5E5] bg-white space-y-1 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
              <Link
                href="/dashboard/axes-agent/settings"
                onClick={() => toggleMobileDrawer(false)}
                className="flex items-center gap-2.5 h-9 rounded-md px-2.5 text-xs text-[#525252] hover:bg-[#F5F5F5]"
              >
                <Sliders className="w-4 h-4 stroke-[1.75]" />
                <span>Axes Agent Settings</span>
              </Link>
              <Link
                href="/dashboard/settings"
                onClick={() => toggleMobileDrawer(false)}
                className="flex items-center gap-2.5 h-9 rounded-md px-2.5 text-xs text-[#525252] hover:bg-[#F5F5F5]"
              >
                <Settings className="w-4 h-4 stroke-[1.75]" />
                <span>Settings</span>
              </Link>
              <div className="pt-2 border-t border-[#E5E5E5] flex justify-between items-center px-1">
                <span className="text-[11px] font-mono text-[#737373] truncate">
                  {storeName} {remoteVersion ? `· v${remoteVersion}` : ""}
                </span>
                <LogoutButton />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
