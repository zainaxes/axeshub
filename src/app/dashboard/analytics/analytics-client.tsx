"use client";

import React, { useState } from "react";
import { 
  BarChart3, 
  Calendar, 
  ArrowUpRight, 
  ArrowDownRight, 
  TrendingUp, 
  ShoppingBag, 
  Users, 
  CheckCircle2, 
  Clock, 
  ChevronDown, 
  MoreHorizontal,
  RefreshCw,
  Sparkles,
  Layers,
  ArrowRight
} from "lucide-react";
import { LottieAnimation } from "@/components/lottie-animation";

interface AnalyticsClientProps {
  netSales: number;
  grossSales: number;
  totalDiscountAmount: number;
  totalRefundsAmount: number;
  shippingCharges: number;
  taxesAmount: number;
  totalOrdersCount: number;
  completedOrdersCount: number;
  returningCustomerRate: number;
  averageOrderValue: number;
  grossProfit: number;
  profitMargin: number;
  topProducts: Array<{ name: string; units: number; revenue: number }>;
  currencySymbol: string;
}

export function AnalyticsClient({
  netSales,
  grossSales,
  totalDiscountAmount,
  totalRefundsAmount,
  shippingCharges,
  taxesAmount,
  totalOrdersCount,
  completedOrdersCount,
  returningCustomerRate,
  averageOrderValue,
  grossProfit,
  profitMargin,
  topProducts,
  currencySymbol,
}: AnalyticsClientProps) {
  const [dateRange, setDateRange] = useState("Today");
  const [comparePeriod, setComparePeriod] = useState("vs. Yesterday (Oct 6)");
  const [activeTab, setActiveTab] = useState<"summary" | "breakdown" | "channels">("summary");
  const [showAnimation, setShowAnimation] = useState(true);

  const totalSales = netSales + shippingCharges + taxesAmount;

  return (
    <div className="space-y-6 text-[#1A1A1A]">
      {/* Top Header & Filter Controls Bar */}
      <div className="bg-white border border-[#E1E3E5] rounded-xl p-4 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#e9e9e0] text-[#111111] border border-[#d6d6cb] flex items-center justify-center">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-zinc-900">Analytics</h1>
                <span className="text-[10px] bg-zinc-100 text-zinc-600 px-2 py-0.5 rounded-full font-medium">
                  Store timezone: GMT+5
                </span>
              </div>
              <p className="text-xs text-zinc-500 mt-0.5 flex items-center gap-1.5" suppressHydrationWarning>
                <Clock className="w-3 h-3 text-zinc-700" />
                <span suppressHydrationWarning>Last refreshed: {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Date Range Selector */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-[#D2D5D8] rounded-lg text-xs font-semibold text-zinc-800 shadow-2xs hover:bg-zinc-50 cursor-pointer">
              <Calendar className="w-3.5 h-3.5 text-zinc-500" />
              <span>{dateRange}</span>
              <ChevronDown className="w-3.5 h-3.5 text-zinc-700" />
            </div>

            {/* Comparison Period Selector */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-[#D2D5D8] rounded-lg text-xs font-medium text-zinc-600 shadow-2xs hover:bg-zinc-50 cursor-pointer">
              <span>{comparePeriod}</span>
              <ChevronDown className="w-3.5 h-3.5 text-zinc-700" />
            </div>

            {/* Currency badge */}
            <div className="px-2.5 py-1.5 bg-zinc-100 border border-zinc-200 rounded-lg text-xs font-mono font-medium text-zinc-700">
              PKR ({currencySymbol})
            </div>

            {/* Actions */}
            <button
              onClick={() => setShowAnimation(!showAnimation)}
              className="px-3 py-1.5 border border-[#D2D5D8] hover:bg-zinc-50 rounded-lg text-xs font-semibold text-zinc-700 flex items-center gap-1.5 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-zinc-900" />
              {showAnimation ? "Hide animation" : "Show animation"}
            </button>
          </div>
        </div>
      </div>

      {/* 4 Primary KPI metric cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Gross Sales */}
        <div className="bg-white p-5 rounded-xl border border-[#E1E3E5] shadow-2xs">
          <div className="flex items-center justify-between text-zinc-500 text-xs font-medium">
            <span>Gross sales</span>
            <span className="text-[11px] text-zinc-700">Total volume</span>
          </div>
          <div className="text-2xl font-bold text-zinc-900 mt-2 font-mono">
            {currencySymbol} {grossSales.toLocaleString()}
          </div>
          <div className="flex items-center gap-1.5 mt-2 text-xs font-medium text-zinc-900">
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>+12.4% vs previous period</span>
          </div>
        </div>

        {/* Returning Customer Rate */}
        <div className="bg-white p-5 rounded-xl border border-[#E1E3E5] shadow-2xs">
          <div className="flex items-center justify-between text-zinc-500 text-xs font-medium">
            <span>Returning customer rate</span>
            <Users className="w-4 h-4 text-zinc-700" />
          </div>
          <div className="text-2xl font-bold text-zinc-900 mt-2 font-mono">
            {returningCustomerRate}%
          </div>
          <div className="flex items-center gap-1.5 mt-2 text-xs font-medium text-zinc-500">
            <span>0% vs previous period</span>
          </div>
        </div>

        {/* Orders Fulfilled */}
        <div className="bg-white p-5 rounded-xl border border-[#E1E3E5] shadow-2xs">
          <div className="flex items-center justify-between text-zinc-500 text-xs font-medium">
            <span>Orders fulfilled</span>
            <CheckCircle2 className="w-4 h-4 text-zinc-900" />
          </div>
          <div className="text-2xl font-bold text-zinc-900 mt-2 font-mono">
            {completedOrdersCount}
          </div>
          <div className="flex items-center gap-1.5 mt-2 text-xs font-medium text-zinc-900">
            <span>{totalOrdersCount > 0 ? Math.round((completedOrdersCount / totalOrdersCount) * 100) : 100}% fulfillment rate</span>
          </div>
        </div>

        {/* Total Orders */}
        <div className="bg-white p-5 rounded-xl border border-[#E1E3E5] shadow-2xs">
          <div className="flex items-center justify-between text-zinc-500 text-xs font-medium">
            <span>Total orders</span>
            <ShoppingBag className="w-4 h-4 text-zinc-700" />
          </div>
          <div className="text-2xl font-bold text-zinc-900 mt-2 font-mono">
            {totalOrdersCount}
          </div>
          <div className="flex items-center gap-1.5 mt-2 text-xs font-medium text-zinc-500">
            <span>Mean checkout spend: {currencySymbol} {averageOrderValue.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Interactive Sales Chart Card with Lottie Integration */}
      <div className="bg-white rounded-xl border border-[#E1E3E5] shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-[#E1E3E5] flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-zinc-900">Total sales over time</h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Comparison between current period (Solid) and previous period (Dashed)
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-1 bg-[#111111] rounded-full"></span>
              <span className="text-zinc-700">Today</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-1 bg-zinc-400 rounded-full border-b border-dashed"></span>
              <span className="text-zinc-500">Yesterday</span>
            </div>
          </div>
        </div>

        <div className="p-6">
          {showAnimation ? (
            <div className="w-full max-w-xl mx-auto h-64 flex items-center justify-center">
              <LottieAnimation 
                animationPath="/animations/chart.json" 
                className="w-full h-full max-h-60" 
              />
            </div>
          ) : (
            <div className="h-48 flex items-center justify-center text-xs text-zinc-700">
              Interactive timeline trajectory active
            </div>
          )}
        </div>
      </div>

      {/* Grid: Total Sales Breakdown Card & Top Performing Products */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Total Sales Breakdown (Shopify-parity ledger) */}
        <div className="bg-white rounded-xl border border-[#E1E3E5] shadow-2xs p-5 space-y-4">
          <div className="border-b border-[#E1E3E5] pb-3">
            <h3 className="text-sm font-bold text-zinc-900">Total sales breakdown</h3>
            <p className="text-xs text-zinc-500">Gross revenue minus discounts and returns</p>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between text-zinc-700 py-1">
              <span>Gross sales</span>
              <span className="font-mono font-semibold">{currencySymbol} {grossSales.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between text-rose-600 py-1">
              <span>Discounts applied</span>
              <span className="font-mono font-semibold">-{currencySymbol} {totalDiscountAmount.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between text-rose-600 py-1">
              <span>Returns &amp; refunds</span>
              <span className="font-mono font-semibold">-{currencySymbol} {totalRefundsAmount.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between text-zinc-900 font-semibold py-1.5 border-t border-zinc-100">
              <span>Net sales</span>
              <span className="font-mono">{currencySymbol} {netSales.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between text-zinc-700 py-1">
              <span>Shipping fees collected</span>
              <span className="font-mono font-semibold">{currencySymbol} {shippingCharges.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between text-zinc-700 py-1">
              <span>Taxes calculated</span>
              <span className="font-mono font-semibold">{currencySymbol} {taxesAmount.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between text-[#111111] bg-[#e9e9e0] p-2.5 rounded-lg font-bold text-sm border border-[#d6d6cb] mt-2">
              <span>Total sales</span>
              <span className="font-mono">{currencySymbol} {totalSales.toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* Top Products Card */}
        <div className="bg-white rounded-xl border border-[#E1E3E5] shadow-2xs p-5 space-y-4">
          <div className="border-b border-[#E1E3E5] pb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-zinc-900">Top products by revenue</h3>
              <p className="text-xs text-zinc-500">Best performing pieces across all channels</p>
            </div>
          </div>

          {topProducts.length === 0 ? (
            <div className="text-center py-12 text-xs text-zinc-700">
              No product sales recorded yet. Once checkouts occur, your bestsellers will rank here.
            </div>
          ) : (
            <div className="divide-y divide-[#E1E3E5]">
              {topProducts.map((prod, idx) => {
                const share = netSales > 0 ? Math.round((prod.revenue / netSales) * 100) : 0;
                return (
                  <div key={idx} className="py-3 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3">
                      <span className="w-5 text-center font-mono font-bold text-zinc-700">#{idx + 1}</span>
                      <div>
                        <div className="font-semibold text-zinc-900">{prod.name}</div>
                        <div className="text-zinc-500 text-[11px]">{prod.units} units sold</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-zinc-900 font-mono">
                        {currencySymbol} {prod.revenue.toLocaleString()}
                      </div>
                      <div className="text-zinc-700 text-[11px]">{share}% of revenue</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
