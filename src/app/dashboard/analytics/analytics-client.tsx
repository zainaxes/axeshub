"use client";

import React, { useState } from "react";
import { useAgentPageContext } from "@/components/agent/AgentProvider";
import { Calendar } from "lucide-react";

interface DailySeriesPoint {
  label: string;
  revenue: number;
  orders: number;
}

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
  dailySeries: DailySeriesPoint[];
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
  dailySeries,
  currencySymbol,
}: AnalyticsClientProps) {
  useAgentPageContext(
    "active_analytics",
    "Active store analytics dashboard metrics currently on screen.",
    {
      netSales,
      grossSales,
      totalOrdersCount,
      completedOrdersCount,
      averageOrderValue,
      grossProfit,
      profitMargin,
      topProducts,
      currencySymbol,
    }
  );
  const [windowDays, setWindowDays] = useState<7 | 14>(14);

  const totalSales = netSales + shippingCharges + taxesAmount;
  const visibleSeries = windowDays === 7 ? dailySeries.slice(-7) : dailySeries;
  const maxVal = Math.max(1, ...visibleSeries.map((d) => d.revenue));
  const fulfillmentRate =
    totalOrdersCount > 0 ? Math.round((completedOrdersCount / totalOrdersCount) * 100) : 0;

  // SVG chart geometry
  const svgW = 720;
  const svgH = 260;
  const padL = 16;
  const padR = 16;
  const padT = 20;
  const padB = 34;
  const innerW = svgW - padL - padR;
  const innerH = svgH - padT - padB;

  const points = visibleSeries.map((pt, idx) => {
    const x =
      visibleSeries.length > 1
        ? padL + (idx / (visibleSeries.length - 1)) * innerW
        : padL + innerW / 2;
    const y = padT + innerH - (pt.revenue / maxVal) * innerH;
    return { ...pt, x, y };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
      : "";

  const windowRevenue = visibleSeries.reduce((sum, p) => sum + p.revenue, 0);
  const windowOrders = visibleSeries.reduce((sum, p) => sum + p.orders, 0);

  return (
    <div className="space-y-8 text-[#000000]">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E5E5E5]">
        <div>
          <h1 className="text-[28px] font-medium tracking-[-0.02em] leading-[1.15] text-[#000000]">
            Analytics
          </h1>
          <p className="text-xs text-[#737373] mt-1 font-mono tabular-nums">
            Store timezone: GMT+5 · Currency: {currencySymbol}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-lg bg-white border border-[#E5E5E5]">
            {([7, 14] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setWindowDays(days)}
                className={`h-7 px-3 rounded-md text-xs font-medium cursor-pointer transition-colors tabular-nums ${
                  windowDays === days
                    ? "bg-white text-[#000000] border border-[#E5E5E5]"
                    : "text-black hover:text-[#000000]"
                }`}
              >
                Last {days} days
              </button>
            ))}
          </div>
          <span className="inline-flex items-center gap-1.5 h-9 px-3 bg-[#FAFAFA] border border-[#E5E5E5] rounded-lg text-xs font-mono text-black">
            <Calendar className="w-3.5 h-3.5 stroke-[1.5]" />
            <span>PKR</span>
          </span>
        </div>
      </div>

      {/* 4 Compact Stat Cards (Numbers Only) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-5">
          <div className="text-xs text-[#737373]">Gross sales</div>
          <div className="text-[28px] font-medium text-[#000000] mt-2 font-mono tabular-nums leading-none">
            {currencySymbol} {grossSales.toLocaleString()}
          </div>
          <div className="text-xs text-black mt-2 tabular-nums">
            {totalOrdersCount} non-cancelled orders
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-5">
          <div className="text-xs text-[#737373]">Average order value</div>
          <div className="text-[28px] font-medium text-[#000000] mt-2 font-mono tabular-nums leading-none">
            {currencySymbol} {averageOrderValue.toLocaleString()}
          </div>
          <div className="text-xs text-black mt-2 tabular-nums">
            {profitMargin}% gross margin
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-5">
          <div className="text-xs text-[#737373]">Orders fulfilled</div>
          <div className="text-[28px] font-medium text-[#000000] mt-2 font-mono tabular-nums leading-none">
            {completedOrdersCount}
          </div>
          <div className="text-xs text-black mt-2 tabular-nums">
            {fulfillmentRate}% of total orders
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-5">
          <div className="text-xs text-[#737373]">Returning customers</div>
          <div className="text-[28px] font-medium text-[#000000] mt-2 font-mono tabular-nums leading-none">
            {returningCustomerRate}%
          </div>
          <div className="text-xs text-black mt-2 tabular-nums">
            Repeat buyer share
          </div>
        </div>
      </div>

      {/* Main Chart (2/3 width) + Ranked Product List (1/3 width) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 rounded-xl border border-[#E5E5E5] bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E5E5] pb-4">
            <div>
              <h2 className="text-base font-medium text-[#000000]">
                Sales over the last {windowDays} days
              </h2>
              <p className="text-xs text-black mt-0.5 font-mono tabular-nums">
                {currencySymbol} {windowRevenue.toLocaleString()} across {windowOrders} orders
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-black">
              <span className="w-2.5 h-2.5 rounded-sm bg-black text-white" />
              <span>Daily order revenue</span>
            </div>
          </div>

          <div className="w-full">
            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-72 overflow-visible">
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = padT + innerH * ratio;
                return (
                  <line
                    key={ratio}
                    x1={padL}
                    x2={svgW - padR}
                    y1={y}
                    y2={y}
                    stroke='#E5E5E5'
                    strokeWidth="1"
                  />
                );
              })}

              {areaPath && <path d={areaPath} fill="rgba(21, 128, 61, 0.08)" />}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#000000"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {points.map((pt, idx) => {
                const showTick =
                  windowDays === 7 || idx === 0 || idx === points.length - 1 || idx % 3 === 0;
                return (
                  <g key={pt.label}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={pt.revenue > 0 ? 3.5 : 2.5}
                      fill={pt.revenue > 0 ? "#006b6b" : "#F5F5F5"}
                      stroke="#000000"
                      strokeWidth="1.5"
                    />
                    <title>
                      {pt.label}: {currencySymbol} {pt.revenue.toLocaleString()} ({pt.orders} orders)
                    </title>
                    {showTick && (
                      <text
                        x={pt.x}
                        y={svgH - 10}
                        textAnchor="middle"
                        className="fill-[#737373] text-[10px] font-mono"
                      >
                        {pt.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Ranked Top Products (Narrow List with Thin Progress Bars) */}
        <div className="lg:col-span-4 rounded-xl border border-[#E5E5E5] bg-white p-5 space-y-4">
          <div className="border-b border-[#E5E5E5] pb-3">
            <h2 className="text-base font-medium text-[#000000]">Top products</h2>
            <p className="text-xs text-[#737373] mt-0.5">Ranked by net revenue</p>
          </div>

          {topProducts.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#737373]">
              No product sales recorded yet.
            </div>
          ) : (
            <div className="space-y-4">
              {topProducts.map((prod, idx) => {
                const share = netSales > 0 ? Math.round((prod.revenue / netSales) * 100) : 0;
                const widthPct = Math.max(4, share);
                return (
                  <div key={prod.name} className="space-y-1.5 text-xs">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-medium text-[#000000] truncate">
                        <span className="font-mono text-[#737373] mr-1.5">{idx + 1}.</span>
                        {prod.name}
                      </span>
                      <span className="font-mono font-medium text-[#000000] tabular-nums shrink-0">
                        {currencySymbol} {prod.revenue.toLocaleString()}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-white overflow-hidden">
                      <div
                        className="h-full rounded-full bg-black text-white"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] text-[#737373] font-mono tabular-nums">
                      <span>{prod.units} units</span>
                      <span>{share}% of net sales</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Total Sales Breakdown Ledger */}
      <div className="rounded-xl border border-[#E5E5E5] bg-white p-5 sm:p-6 max-w-2xl space-y-4">
          <div className="border-b border-[#E5E5E5] pb-3">
          <h2 className="text-base font-medium text-[#000000]">Sales breakdown</h2>
          <p className="text-xs text-[#737373] mt-0.5">
            Gross revenue, adjustments, and net collected total
          </p>
        </div>

        <div className="divide-y divide-[#E5E5E5] text-xs">
          <div className="flex items-center justify-between py-2.5 text-black">
            <span>Gross sales</span>
            <span className="font-mono font-medium text-[#000000] tabular-nums">
              {currencySymbol} {grossSales.toLocaleString()}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5 text-[#b91c1c]">
            <span>Discounts</span>
            <span className="font-mono font-medium tabular-nums">
              -{currencySymbol} {totalDiscountAmount.toLocaleString()}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5 text-[#b91c1c]">
            <span>Returns and refunds</span>
            <span className="font-mono font-medium tabular-nums">
              -{currencySymbol} {totalRefundsAmount.toLocaleString()}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5 font-medium text-[#000000]">
            <span>Net sales</span>
            <span className="font-mono tabular-nums">
              {currencySymbol} {netSales.toLocaleString()}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5 text-black">
            <span>Shipping fees</span>
            <span className="font-mono font-medium text-[#000000] tabular-nums">
              {currencySymbol} {shippingCharges.toLocaleString()}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5 text-black">
            <span>Taxes</span>
            <span className="font-mono font-medium text-[#000000] tabular-nums">
              {currencySymbol} {taxesAmount.toLocaleString()}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5 text-black">
            <span>Estimated gross profit</span>
            <span className="font-mono font-medium text-black tabular-nums">
              {currencySymbol} {grossProfit.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between bg-white px-4 py-3 rounded-lg border border-[#E5E5E5] text-sm font-medium text-[#000000]">
          <span>Total sales</span>
          <span className="font-mono tabular-nums">
            {currencySymbol} {totalSales.toLocaleString()}
          </span>
        </div>
      </div>
    </div>
  );
}
