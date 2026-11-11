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
      className="min-h-screen bg-[#f7f6f2] pb-20"
      style={{
        fontFamily: globalSettings.typography.bodyFont,
        color: globalSettings.colors.text,
      }}
    >
      {/* Top Breadcrumb & Store Context */}
      <div className="bg-[#fdfcf9] border-b border-[#e4e2da]">
        <div
          className="mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between"
          style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
        >
          <div className="flex items-center gap-2 text-xs text-[#5c5952]">
            <Link
              href={`/s/${storeSlug}`}
              className="hover:text-[#1a1917] transition-colors font-semibold"
            >
              {storeName}
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-[#68645b]" strokeWidth={1.5} />
            <span className="text-[#1a1917] font-medium">Customer account</span>
          </div>

          <Link
            href={`/s/${storeSlug}/shop`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5c5952] hover:text-[#1a1917] transition-colors"
          >
            <ShoppingBag className="w-3.5 h-3.5" strokeWidth={1.5} />
            Continue shopping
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
          className="rounded-lg p-6 sm:p-8 mb-8 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-6 border border-[#262421]"
          style={{
            backgroundColor: globalSettings.colors.primary || "#161513",
            borderRadius: `${globalSettings.buttons?.borderRadius ?? 8}px`,
          }}
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-white/15 flex items-center justify-center font-semibold text-lg uppercase border border-white/25">
              {customer?.name?.charAt(0) || "U"}
            </div>
            <div>
              <h1
                className="text-xl sm:text-2xl font-semibold tracking-tight"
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
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-white/10 hover:bg-white/20 border border-white/25 transition-colors self-start sm:self-auto cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
            Sign out
          </button>
        </div>

        {/* Layout Grid: Left Navigation + Right Content */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Navigation Sidebar */}
          <aside className="lg:col-span-1">
            <div className="bg-[#fdfcf9] rounded-lg border border-[#e4e2da] overflow-hidden sticky top-24">
              <div className="px-3.5 py-2.5 bg-[#efeee8]/70 border-b border-[#e4e2da] text-xs font-medium text-[#5c5952]">
                Account navigation
              </div>
              <nav className="p-2 space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors ${
                        isActive
                          ? "bg-[#1a1917] text-[#fdfcf9]"
                          : "text-[#5c5952] hover:bg-[#efeee8] hover:text-[#1a1917]"
                      }`}
                    >
                      <Icon className={`w-4 h-4 ${isActive ? "text-[#fdfcf9]" : "text-[#68645b]"}`} strokeWidth={1.5} />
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
