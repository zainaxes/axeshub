import React from "react";
import Link from "next/link";
import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { Store, Smartphone, Calendar, ArrowRight } from "lucide-react";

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

  const { data: posOrders } = await supabase
    .from("orders")
    .select("total_price, discount_amount, created_at")
    .eq("store_id", ctx.storeId)
    .ilike("notes", "%POS%")
    .limit(50);

  const grossSales = (posOrders || []).reduce((acc, o) => acc + (Number(o.total_price) || 0), 0);
  const discountsTotal = (posOrders || []).reduce(
    (acc, o) => acc + (Number(o.discount_amount) || 0),
    0
  );
  const ordersCount = (posOrders || []).length;

  return (
    <div className="space-y-6 text-[#000000]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#a59cb0]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#bbb4c4] border border-[#a59cb0] text-[#1f1c24] flex items-center justify-center shrink-0">
            <Store className="w-5 h-5 stroke-[1.5]" />
          </div>
          <div>
            <h1 className="text-[28px] font-medium tracking-[-0.02em] leading-[1.15] text-[#000000]">
              Point of sale
            </h1>
            <p className="text-xs text-[#3d3745] mt-1">
              In-person retail registers, cash sessions, and barcode sales
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/pos/register-sessions"
            className="inline-flex items-center h-9 px-3 text-xs font-medium text-[#000000] bg-[#d6d1dc] border border-[#968da3] hover:bg-[#bbb4c4] rounded-lg transition-colors"
          >
            Register sessions
          </Link>
          <Link
            href="/dashboard/pos/devices"
            className="inline-flex items-center h-9 px-3 text-xs font-medium text-[#000000] bg-[#d6d1dc] border border-[#968da3] hover:bg-[#bbb4c4] rounded-lg transition-colors"
          >
            Devices
          </Link>
          <Link
            href="/dashboard/pos/settings"
            className="inline-flex items-center h-9 px-3 text-xs font-medium text-[#000000] bg-[#d6d1dc] border border-[#968da3] hover:bg-[#bbb4c4] rounded-lg transition-colors"
          >
            Settings
          </Link>
        </div>
      </div>

      {/* POS Companion App Banner */}
      <div className="rounded-2xl bg-[#000000] text-[#e1dde7] p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 border border-[rgba(239,233,222,0.12)]">
        <div className="space-y-2 max-w-lg">
          <div className="w-9 h-9 rounded-lg bg-[#262421] border border-[rgba(239,233,222,0.14)] flex items-center justify-center text-[#e1dde7]">
            <Smartphone className="w-4 h-4 stroke-[1.5]" />
          </div>
          <h2 className="text-xl font-medium tracking-[-0.01em] text-[#e1dde7]">
            Sign in and sell in store with Axes Hub POS
          </h2>
          <p className="text-xs text-[#3d3745] leading-relaxed">
            Scan the QR code with your phone or tablet to install the Axes Hub POS companion APK. Every register transaction syncs with your central stock ledger.
          </p>
        </div>

        <Link
          href="/dashboard/pos/devices"
          className="bg-[#d6d1dc] p-4 rounded-xl border border-[#a59cb0] shrink-0 flex flex-col items-center hover:bg-[#bbb4c4] transition-colors min-w-[148px]"
        >
          <div className="w-12 h-12 rounded-xl bg-[#000000] text-[#e1dde7] flex items-center justify-center mb-2">
            <Store className="w-5 h-5 stroke-[1.5]" />
          </div>
          <span className="text-xs font-medium text-[#000000]">
            Pair POS Device
          </span>
          <span className="text-[11px] text-[#3d3745] mt-0.5">
            Manage terminals
          </span>
        </Link>
      </div>

      {/* Register Analytics */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#a59cb0]">
          <h2 className="text-sm font-medium text-[#000000]">Retail sales summary</h2>
          <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#1f1c24] bg-[#c8c2cf] px-2.5 py-1 rounded-md border border-[#a59cb0]">
            <Calendar className="w-3.5 h-3.5 stroke-[1.5]" />
            <span>Last 30 days</span>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-4 rounded-xl bg-[#c8c2cf] border border-[#a59cb0]">
            <div className="text-xs text-[#3d3745]">Gross sales</div>
            <div className="text-lg font-medium text-[#000000] font-mono tabular-nums mt-1">
              PKR {grossSales.toLocaleString()}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#c8c2cf] border border-[#a59cb0]">
            <div className="text-xs text-[#3d3745]">Orders</div>
            <div className="text-lg font-medium text-[#000000] font-mono tabular-nums mt-1">
              {ordersCount}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#c8c2cf] border border-[#a59cb0]">
            <div className="text-xs text-[#3d3745]">Discounts</div>
            <div className="text-lg font-medium text-[#000000] font-mono tabular-nums mt-1">
              PKR {discountsTotal.toLocaleString()}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#c8c2cf] border border-[#a59cb0]">
            <div className="text-xs text-[#3d3745]">Returns</div>
            <div className="text-lg font-medium text-[#000000] font-mono tabular-nums mt-1">
              PKR 0
            </div>
          </div>
        </div>
      </div>

      {/* Hardware & Cash Settings Shortcut */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#c8c2cf] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h3 className="text-sm font-medium text-[#000000]">Register and cash drawer controls</h3>
          <p className="text-xs text-[#1f1c24]">
            Manage retail staff permissions, physical branches, and cash float reason codes.
          </p>
        </div>

        <Link
          href="/dashboard/pos/settings"
          className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-[#000000] bg-[#d6d1dc] border border-[#968da3] hover:bg-[#bbb4c4] rounded-lg transition-colors shrink-0"
        >
          <span>Configure POS</span>
          <ArrowRight className="w-3.5 h-3.5 stroke-[1.5]" />
        </Link>
      </div>
    </div>
  );
}
