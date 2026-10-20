import React from "react";
import Link from "next/link";
import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { redirect } from "next/navigation";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Point of Sale",
  description: "Retail register, hardware terminals, in-person cash sales, and barcode scanning.",
};

export const dynamic = "force-dynamic";

export default async function PointOfSalePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Fetch POS specific orders or aggregate
  const { data: posOrders } = await supabase
    .from("orders")
    .select("total_price, discount_amount, created_at")
    .eq("store_id", ctx.storeId)
    .ilike("notes", "%POS%")
    .limit(50);

  const grossSales = (posOrders || []).reduce((acc, o) => acc + (Number(o.total_price) || 0), 0);
  const discountsTotal = (posOrders || []).reduce((acc, o) => acc + (Number(o.discount_amount) || 0), 0);
  const ordersCount = (posOrders || []).length;

  return (
    <div className="space-y-6">
      {/* Top Header matching Screenshot (156) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center font-bold text-sm">
            🛍️
          </div>
          <div>
            <h1 className="text-xl font-bold text-neutral-900 tracking-tight">Point of Sale</h1>
            <p className="text-xs text-neutral-500">Sell in person at retail locations, pop-ups, and markets</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/pos/register-sessions"
            className="px-3 py-1.5 text-xs font-medium text-neutral-700 bg-white border border-neutral-300 hover:bg-neutral-50 rounded-lg transition-colors shadow-2xs"
          >
            Register sessions
          </Link>
          <Link
            href="/dashboard/pos/devices"
            className="px-3 py-1.5 text-xs font-medium text-neutral-700 bg-white border border-neutral-300 hover:bg-neutral-50 rounded-lg transition-colors shadow-2xs"
          >
            Devices
          </Link>
          <Link
            href="/dashboard/pos/settings"
            className="px-3 py-1.5 text-xs font-medium text-neutral-700 bg-white border border-neutral-300 hover:bg-neutral-50 rounded-lg transition-colors shadow-2xs"
          >
            Settings
          </Link>
        </div>
      </div>

      {/* Sleek Dark QR Code Banner complying with strict green ban */}
      <div className="rounded-2xl bg-[#111111] text-white p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 border border-neutral-800 shadow-md">
        <div className="text-center md:text-left space-y-2">
          <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-xl mx-auto md:mx-0">
            📱
          </div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            Sign in and start selling with ZEDOT POS
          </h2>
          <p className="text-xs text-neutral-700 max-w-md">
            Scan the QR code with your phone or tablet to download the ZEDOT POS companion app. Commerce, Built In — all in-store transactions synchronize live with your store.
          </p>
        </div>

        <a 
          href="https://pub-2d74ef5720014a50b17f3a9a5cf2be0a.r2.dev/updates/zedot-manager.apk"
          target="_blank"
          rel="noopener noreferrer"
          className="bg-white p-3 rounded-2xl shadow-xl shrink-0 flex flex-col items-center hover:scale-105 transition-transform"
          title="Click or scan to download ZEDOT APK"
        >
          {/* Stylized QR Code Visual */}
          <div className="w-28 h-28 bg-neutral-950 rounded-lg p-2 flex flex-col justify-between">
            <div className="flex justify-between">
              <div className="w-7 h-7 bg-white rounded-xs p-1 flex items-center justify-center">
                <div className="w-3.5 h-3.5 bg-neutral-950 rounded-2xs" />
              </div>
              <div className="w-7 h-7 bg-white rounded-xs p-1 flex items-center justify-center">
                <div className="w-3.5 h-3.5 bg-neutral-950 rounded-2xs" />
              </div>
            </div>
            <div className="flex items-center justify-center">
              <span className="text-[9px] font-bold text-[#e9e9e0] font-mono">ZEDOT</span>
            </div>
            <div className="flex justify-between">
              <div className="w-7 h-7 bg-white rounded-xs p-1 flex items-center justify-center">
                <div className="w-3.5 h-3.5 bg-neutral-950 rounded-2xs" />
              </div>
              <div className="w-4 h-4 bg-white/70 rounded-xs" />
            </div>
          </div>
          <span className="text-[10px] font-semibold text-neutral-800 mt-2">Tap / Scan to install</span>
        </a>
      </div>

      {/* Analytics Card matching Screenshot (156) */}
      <div className="rounded-2xl border border-neutral-200/90 bg-white p-5 shadow-2xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-neutral-900 uppercase tracking-wider">Analytics</span>
          </div>
          <div className="text-xs font-medium text-neutral-600 bg-neutral-100 px-2.5 py-1 rounded-md border border-neutral-200">
            📅 Last 30 days
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-3 rounded-xl bg-neutral-50/80 border border-neutral-200/70">
            <div className="text-[11px] font-medium text-neutral-500">Gross sales</div>
            <div className="text-base font-bold text-neutral-900 font-mono mt-0.5">
              PKR {grossSales.toLocaleString()}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-neutral-50/80 border border-neutral-200/70">
            <div className="text-[11px] font-medium text-neutral-500">Orders</div>
            <div className="text-base font-bold text-neutral-900 font-mono mt-0.5">
              {ordersCount}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-neutral-50/80 border border-neutral-200/70">
            <div className="text-[11px] font-medium text-neutral-500">Discounts</div>
            <div className="text-base font-bold text-neutral-900 font-mono mt-0.5">
              PKR {discountsTotal.toLocaleString()}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-neutral-50/80 border border-neutral-200/70">
            <div className="text-[11px] font-medium text-neutral-500">Returns</div>
            <div className="text-base font-bold text-neutral-900 font-mono mt-0.5">
              PKR 0
            </div>
          </div>
        </div>
      </div>

      {/* Recommended for You Banner matching Screenshot (156) */}
      <div className="rounded-2xl border border-neutral-200/90 bg-white p-4 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-neutral-100 flex items-center justify-center text-2xl shrink-0">
            👥
          </div>
          <div>
            <h3 className="text-xs font-bold text-neutral-900">What&apos;s new in ZEDOT POS</h3>
            <p className="text-[11px] text-neutral-500">
              Stay current on retail releases, hardware compatibility, and cash tracking workflows.
            </p>
          </div>
        </div>

        <Link
          href="/dashboard/pos/settings"
          className="px-3.5 py-1.5 text-xs font-semibold text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-lg transition-colors shrink-0"
        >
          See the latest
        </Link>
      </div>
    </div>
  );
}
