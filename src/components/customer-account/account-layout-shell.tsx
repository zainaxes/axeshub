"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  User,
  Package,
  MapPin,
  Heart,
  LogOut,
  ChevronRight,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";
import { CustomerProfileData } from "@/lib/customer-accounts/types";

interface AccountLayoutShellProps {
  storeSlug: string;
  storeName: string;
  customer: CustomerProfileData | null;
  globalSettings: GlobalThemeSettings;
  children: React.ReactNode;
}

export function AccountLayoutShell({
  storeSlug,
  storeName,
  customer,
  globalSettings,
  children,
}: AccountLayoutShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    try {
      await fetch(`/api/storefront/auth/logout?storeSlug=${storeSlug}`, {
        method: "POST",
      });
      router.push(`/s/${storeSlug}/account/login`);
      router.refresh();
    } catch {
      router.push(`/s/${storeSlug}/account/login`);
    }
  };

  const navItems = [
    { label: "Overview", href: `/s/${storeSlug}/account`, icon: User },
    { label: "Orders", href: `/s/${storeSlug}/account/orders`, icon: Package },
    { label: "Addresses", href: `/s/${storeSlug}/account/addresses`, icon: MapPin },
    { label: "Profile & Settings", href: `/s/${storeSlug}/account/profile`, icon: ShieldCheck },
    { label: "Saved Items", href: `/s/${storeSlug}/account/saved-items`, icon: Heart },
  ];

  return (
    <div
      className="min-h-screen bg-neutral-50/60 pb-20"
      style={{
        fontFamily: globalSettings.typography.bodyFont,
        color: globalSettings.colors.text,
      }}
    >
      {/* Top Breadcrumb & Store Context */}
      <div className="bg-white border-b border-neutral-200">
        <div
          className="mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between"
          style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
        >
          <div className="flex items-center gap-2 text-xs text-neutral-500">
            <Link
              href={`/s/${storeSlug}`}
              className="hover:text-neutral-900 transition-colors uppercase font-bold tracking-wider"
            >
              {storeName}
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-neutral-900 font-semibold">Customer Account</span>
          </div>

          <Link
            href={`/s/${storeSlug}/shop`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-neutral-950 transition-colors"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Continue Shopping
          </Link>
        </div>
      </div>

      {/* Main Account Area */}
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8 py-8"
        style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
      >
        {/* Customer Header Banner */}
        <div
          className="rounded-2xl p-6 sm:p-8 mb-8 text-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-6"
          style={{
            backgroundColor: globalSettings.colors.primary,
            borderRadius: `${globalSettings.buttons?.borderRadius ?? 16}px`,
          }}
        >
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center font-bold text-xl uppercase tracking-wider border border-white/30">
              {customer?.name?.charAt(0) || "U"}
            </div>
            <div>
              <h1
                className="text-2xl font-bold tracking-tight"
                style={{ fontFamily: globalSettings.typography.headingFont }}
              >
                Welcome back, {customer?.name || "Shopper"}
              </h1>
              <p className="text-xs sm:text-sm text-white/80 mt-1">
                {customer?.email} • Account verified
              </p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-lg bg-white/10 hover:bg-white/20 border border-white/25 transition-colors self-start sm:self-auto cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>

        {/* Layout Grid: Left Navigation + Right Content */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Navigation Sidebar */}
          <aside className="lg:col-span-1">
            <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden shadow-xs sticky top-24">
              <div className="p-3 bg-neutral-50/70 border-b border-neutral-200 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Account Navigation
              </div>
              <nav className="p-2 space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                        isActive
                          ? "bg-neutral-900 text-white shadow-xs"
                          : "text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950"
                      }`}
                    >
                      <Icon className={`w-4 h-4 ${isActive ? "text-white" : "text-neutral-400"}`} />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </div>
          </aside>

          {/* Main View Container */}
          <main className="lg:col-span-3">{children}</main>
        </div>
      </div>
    </div>
  );
}
