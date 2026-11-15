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
import { HoverLottieIcon } from "@/components/common/HoverLottieIcon";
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
  Sparkles,
  Bot,
} from "lucide-react";

interface NavigationProps {
  isSuperAdmin?: boolean;
  isManagingStore?: boolean;
  storeId?: string;
  storeName?: string;
  storeSlug?: string;
}

const mainNavItems = [
  { label: "Home", href: "/dashboard", icon: Home },
  { label: "Axes Agent", href: "/dashboard/axes-agent", lottiePath: "/animations/agent-bot.json", icon: Bot },
  { label: "Orders", href: "/dashboard/orders", icon: ShoppingBag },
  { label: "Products", href: "/dashboard/products", icon: Tag },
  { label: "Categories", href: "/dashboard/categories", icon: FolderTree },
  { label: "Customers", href: "/dashboard/customers", icon: Users },
  { label: "Discounts", href: "/dashboard/discounts", icon: BadgePercent },
  { label: "Upsells", href: "/dashboard/upsells", icon: TrendingUp },
  { label: "Reviews", href: "/dashboard/reviews", icon: Star },
  { label: "Marketing", href: "/dashboard/marketing", icon: Megaphone },
  { label: "Loyalty", href: "/dashboard/loyalty", icon: Award },
  { label: "Bundles", href: "/dashboard/bundles", icon: Boxes },
  { label: "Support", href: "/dashboard/support", lottiePath: "/animations/support-chat.json", icon: Headphones },
  { label: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
];

export function DashboardTopBar({
  storeSlug = "",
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
    // If not yet published or domain unverified, open the Publish Setup Modal first!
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

  return (
    <>
      <header className="h-14 w-full bg-[#bbb4c4] border-b border-black/15 px-4 grid grid-cols-3 items-center text-[#000000] shrink-0 z-40 select-none">
        {/* Left: Minimal Brand Anchor */}
        <div className="justify-self-start flex items-center">
          <Link
            href={isSuperAdmin && !isManagingStore ? "/dashboard/admin/stores" : "/dashboard"}
            className="flex items-center gap-2 hover:opacity-85 transition-opacity"
          >
            <span className="w-7 h-7 rounded-md overflow-hidden border border-black/15 bg-[#d6d1dc] flex items-center justify-center shrink-0">
              <img src="/axes-hub-logo.png" alt="Axes Hub" className="w-full h-full object-cover" />
            </span>
            <span className="font-medium text-sm tracking-[-0.01em] text-[#000000] hidden sm:inline">
              Axes Hub
            </span>
          </Link>
        </div>

        {/* Center: Search Bar */}
        <div className="justify-self-center w-full max-w-md px-2">
          <button
            type="button"
            onClick={() => setIsCommandPaletteOpen(true)}
            className="relative flex items-center w-full h-8 px-3 rounded-lg bg-[#d6d1dc] hover:bg-[#e1dde7] border border-black/15 text-left transition-colors cursor-pointer group"
          >
            <Search className="w-3.5 h-3.5 text-[#3d3745] group-hover:text-[#000000] shrink-0 stroke-[1.5] mr-2" />
            <span className="text-xs text-[#3d3745] group-hover:text-[#000000] flex-1 truncate">
              Search
            </span>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[11px] font-mono text-[#000000] bg-[#c8c2cf] rounded border border-black/15">
              Ctrl K
            </kbd>
          </button>
        </div>

        {/* Exact Top Right: Visit live store beside notification icon */}
        <div className="justify-self-end flex items-center gap-2">
          {storeSlug && (
            <a
              href={liveDomainInfo?.liveUrl || `/s/${storeSlug}`}
              onClick={handleLiveStoreClick}
              target="_blank"
              rel="noopener noreferrer"
              title={liveDomainInfo?.isPublished ? "Visit live store" : "Setup & publish live store"}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-[#d6d1dc] hover:bg-[#c1d3c1] border border-black/15 hover:border-[#87a987] text-[#000000] text-xs font-medium transition-colors"
            >
              <Eye className="w-3.5 h-3.5 text-[#1e3f20] stroke-[1.5]" />
              <span className="hidden sm:inline">
                {liveDomainInfo?.isPublished ? "Visit live store" : "Publish store live"}
              </span>
              <ExternalLink className="w-3 h-3 text-[#3d3745] stroke-[1.5]" />
            </a>
          )}

          <AxesAgentTopNotifications />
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

  async function handleExit() {
    await exitStoreManagement();
    router.push("/dashboard/admin/stores");
    router.refresh();
  }

  return (
    <aside className="hidden md:flex md:w-60 md:flex-col shrink-0 bg-[#c8c2cf] border-r border-black/15 select-none">
      {isSuperAdmin && isManagingStore && (
        <div className="p-3 border-b border-black/15">
          <button
            onClick={handleExit}
            className="w-full h-8 flex items-center gap-2 rounded-lg border border-black/15 bg-[#d6d1dc] px-2.5 text-xs font-medium text-[#000000] hover:bg-[#bbb4c4] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 stroke-[1.5] text-[#1f1c24]" />
            <span>Master control</span>
          </button>
        </div>
      )}

      <nav className="flex-1 px-3 py-4 overflow-y-auto">
        {isSuperAdmin && !isManagingStore && (
          <div className="space-y-1 mb-4">
            <Link
              href="/dashboard/admin/stores"
              className="flex items-center gap-2.5 h-9 rounded-lg px-2.5 text-sm font-medium bg-[#d6d1dc] text-[#000000] border border-black/15"
            >
              <span className="w-4 h-4 flex items-center justify-center shrink-0 text-[#000000]">
                <Building2 className="w-4 h-4 stroke-[1.5]" />
              </span>
              <span>All client stores</span>
            </Link>
            <Link
              href="/dashboard/admin/errors"
              className={`flex items-center gap-2.5 h-9 rounded-lg px-2.5 text-sm transition-colors ${
                pathname.startsWith("/dashboard/admin/errors")
                  ? "bg-[#d6d1dc] text-[#000000] font-medium border border-black/15"
                  : "text-[#000000]/85 hover:bg-[#bbb4c4] hover:text-[#000000]"
              }`}
            >
              <span className="w-4 h-4 flex items-center justify-center shrink-0 text-[#1f1c24]">
                <BarChart3 className="w-4 h-4 stroke-[1.5]" />
              </span>
              <span>Error monitor</span>
            </Link>
          </div>
        )}

        {(!isSuperAdmin || isManagingStore) && (
          <div className="space-y-1">
            {mainNavItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`group flex items-center gap-2.5 h-9 rounded-lg px-2.5 text-sm transition-colors ${
                    isActive
                      ? "bg-[#d6d1dc] text-[#000000] font-medium border border-black/15"
                      : "text-[#000000]/85 hover:bg-[#bbb4c4] hover:text-[#000000] font-normal border border-transparent"
                  }`}
                >
                  <span
                    className={`w-5 h-5 flex items-center justify-center shrink-0 ${
                      isActive ? "text-[#000000]" : "text-[#1f1c24]"
                    }`}
                  >
                    {item.lottiePath ? (
                      <HoverLottieIcon
                        animationPath={item.lottiePath}
                        size={20}
                        active={isActive}
                      />
                    ) : (
                      <Icon className="w-4 h-4 stroke-[1.5]" />
                    )}
                  </span>
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        )}

        {(!isSuperAdmin || isManagingStore) && (
          <div className="mt-6 pt-4 border-t border-black/15">
            <div className="px-2.5 mb-2 text-xs font-medium text-[#1f1c24]">
              Sales channels
            </div>

            <div className="space-y-1">
              <a
                href="/builder"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between h-9 rounded-lg px-2.5 text-sm transition-colors text-[#000000]/85 hover:bg-[#bbb4c4] hover:text-[#000000] border border-transparent"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="w-4 h-4 flex items-center justify-center shrink-0 text-[#1f1c24]">
                    <LayoutTemplate className="w-4 h-4 stroke-[1.5]" />
                  </span>
                  <span className="truncate">Page builder</span>
                </span>
                <ExternalLink className="w-3 h-3 shrink-0 text-[#3d3745]" />
              </a>

              <div
                className={`flex items-center justify-between h-9 rounded-lg px-2.5 text-sm transition-colors ${
                  pathname.startsWith("/dashboard/theme")
                    ? "bg-[#d6d1dc] text-[#000000] font-medium border border-black/15"
                    : "text-[#000000]/85 hover:bg-[#bbb4c4] hover:text-[#000000] border border-transparent"
                }`}
              >
                <Link
                  href="/dashboard/theme"
                  className="flex items-center gap-2.5 flex-1 min-w-0"
                >
                  <span className="w-4 h-4 flex items-center justify-center shrink-0 text-[#1f1c24]">
                    <Globe className="w-4 h-4 stroke-[1.5]" />
                  </span>
                  <span className="truncate">Online store</span>
                </Link>
                {storeSlug && (
                  <a
                    href={`/s/${storeSlug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="View live storefront"
                    className="p-1 rounded-md hover:bg-[#bbb4c4] text-[#1f1c24] hover:text-[#000000]"
                  >
                    <Eye className="w-3.5 h-3.5 stroke-[1.5]" />
                  </a>
                )}
              </div>

              <Link
                href="/dashboard/pos"
                className={`flex items-center gap-2.5 h-9 rounded-lg px-2.5 text-sm transition-colors ${
                  pathname.startsWith("/dashboard/pos")
                    ? "bg-[#d6d1dc] text-[#000000] font-medium border border-black/15"
                    : "text-[#000000]/85 hover:bg-[#bbb4c4] hover:text-[#000000] border border-transparent"
                }`}
              >
                <span className="w-4 h-4 flex items-center justify-center shrink-0 text-[#1f1c24]">
                  <CreditCard className="w-4 h-4 stroke-[1.5]" />
                </span>
                <span className="truncate">Point of sale</span>
              </Link>
            </div>
          </div>
        )}
      </nav>

      <div className="p-3 border-t border-black/15 space-y-1">
        {(!isSuperAdmin || isManagingStore) && (
          <Link
            href="/dashboard/axes-agent/settings"
            className={`flex items-center gap-2.5 h-9 rounded-lg px-2.5 text-sm transition-colors ${
              pathname.startsWith("/dashboard/axes-agent/settings")
                ? "bg-[#1e3f20] text-[#e1dde7] font-medium border border-[#1e3f20]"
                : "text-[#000000]/85 hover:bg-[#bbb4c4] hover:text-[#000000] border border-transparent"
            }`}
          >
            <span
              className={`w-4 h-4 flex items-center justify-center shrink-0 ${
                pathname.startsWith("/dashboard/axes-agent/settings")
                  ? "text-[#e1dde7]"
                  : "text-[#1f1c24]"
              }`}
            >
              <Sliders className="w-4 h-4 stroke-[1.5]" />
            </span>
            <span className="truncate">Axes Agent Settings</span>
          </Link>
        )}

        <Link
          href="/dashboard/settings"
          className={`flex items-center gap-2.5 h-9 rounded-lg px-2.5 text-sm transition-colors ${
            pathname.startsWith("/dashboard/settings")
              ? "bg-[#d6d1dc] text-[#000000] font-medium border border-black/15"
              : "text-[#000000]/85 hover:bg-[#bbb4c4] hover:text-[#000000] border border-transparent"
          }`}
        >
          <span className="w-4 h-4 flex items-center justify-center shrink-0 text-[#1f1c24]">
            <Settings className="w-4 h-4 stroke-[1.5]" />
          </span>
          <span>Settings</span>
        </Link>

        <div className="pt-2 mt-2 border-t border-black/12 space-y-2 px-1">
          <div className="flex items-center justify-between gap-2 text-xs text-[#000000]">
            <span className="inline-flex items-center gap-1.5 font-medium truncate">
              <span className="w-2 h-2 rounded-full bg-[#1e3f20] shrink-0" />
              <span className="truncate">{storeName}</span>
            </span>
            <LogoutButton />
          </div>
          {storeSlug && (
            <OrderSoundAlert storeId={storeId} storeSlug={storeSlug} />
          )}
        </div>
      </div>
    </aside>
  );
}

export function MobileNav({ storeSlug = "" }: NavigationProps) {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 flex md:hidden border-t border-black/15 bg-[#bbb4c4] text-[#000000]">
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
            className={`flex flex-1 flex-col items-center justify-center gap-1 h-14 text-[11px] font-medium transition-colors ${
              isActive ? "text-[#000000] bg-[#d6d1dc]" : "text-[#3d3745] hover:text-[#000000]"
            }`}
          >
            {item.lottiePath ? (
              <HoverLottieIcon
                animationPath={item.lottiePath}
                size={20}
                active={isActive}
              />
            ) : (
              <Icon className="w-4 h-4 stroke-[1.5]" />
            )}
            <span className="truncate max-w-[60px]">{item.label}</span>
          </Link>
        );
      })}
      {storeSlug && (
        <a
          href={`/s/${storeSlug}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-1 flex-col items-center justify-center gap-1 h-14 text-[11px] font-medium text-[#3d3745] hover:text-[#000000]"
        >
          <ExternalLink className="w-4 h-4 stroke-[1.5]" />
          <span>Store</span>
        </a>
      )}
    </nav>
  );
}
