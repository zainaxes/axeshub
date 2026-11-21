"use client";

import React, { useState } from "react";
import Link from "next/link";
import { PulseFunnelStep } from "@/lib/apps/pulse/service";
import { getPulseFinancialSummaryAction, getPulseFunnelAction } from "./actions";

interface PulseViewProps {
  storeId: string;
  initialSummary: {
    grossSalesCents: number;
    discountsCents: number;
    shippingCents: number;
    taxesCents: number;
    refundsCents: number;
    netSalesCents: number;
    estimatedCogsCents: number;
    estimatedProfitCents: number;
    totalOrders: number;
    averageOrderValueCents: number;
  };
  initialFunnel: PulseFunnelStep[];
  initialAttribution: Array<{ source: string; orderCount: number }>;
}

export function PulseView({
  storeId,
  initialSummary,
  initialFunnel,
  initialAttribution,
}: PulseViewProps) {
  const [days, setDays] = useState<number>(30);
  const [summary, setSummary] = useState(initialSummary);
  const [funnel, setFunnel] = useState<PulseFunnelStep[]>(initialFunnel);
  const [loading, setLoading] = useState(false);

  const formatCents = (cents: number) => {
    return "$" + (cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const handleTimeChange = async (newDays: number) => {
    setDays(newDays);
    setLoading(true);
    const [sumRes, funRes] = await Promise.all([
      getPulseFinancialSummaryAction(storeId, newDays),
      getPulseFunnelAction(storeId, newDays),
    ]);
    setLoading(false);
    if (sumRes.success) setSummary(sumRes.summary);
    if (funRes.success) setFunnel(funRes.funnel);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-4 pb-4 border-b border-[#E7E3D8]">
        <div>
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/apps"
              className="text-xs text-[#68665D] hover:text-[#292923] transition-colors"
            >
              Apps
            </Link>
            <span className="text-xs text-[#E7E3D8]">/</span>
            <span className="text-xs text-[#292923] font-medium">Pulse</span>
          </div>
          <h1 className="text-xl font-semibold text-[#292923] mt-1 tracking-tight">
            Pulse
          </h1>
          <p className="text-xs text-[#68665D] mt-0.5">
            Storefront telemetry, integer-cent financial ledger, and canonical checkout funnel.
          </p>
        </div>

        <div className="flex items-center gap-4 self-start">
          <div className="flex items-center border border-[#E7E3D8] text-xs">
            {[7, 14, 30].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleTimeChange(d)}
                className={`px-3 py-1 font-medium transition-colors ${
                  days === d ? "bg-[#292923] text-[#FFFEFA]" : "text-[#68665D] hover:text-[#292923]"
                }`}
              >
                {d} days
              </button>
            ))}
          </div>
          <Link
            href="/dashboard/apps/pulse"
            className="text-xs text-[#68665D] hover:text-[#292923] transition-colors"
          >
            App details
          </Link>
        </div>
      </div>

      {/* Horizontal Metric Ledger */}
      <div className="py-2.5 px-4 bg-[#FFFEFA] border border-[#E7E3D8] flex flex-wrap items-center gap-6 text-xs">
        <div>
          <span className="text-[#68665D]">Gross sales: </span>
          <span className="font-semibold text-[#292923]">
            {loading ? "..." : formatCents(summary.grossSalesCents)}
          </span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Net sales: </span>
          <span className="font-semibold text-[#292923]">
            {loading ? "..." : formatCents(summary.netSalesCents)}
          </span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Estimated profit: </span>
          <span className="font-semibold text-[#292923]">
            {loading ? "..." : formatCents(summary.estimatedProfitCents)}
          </span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Orders &amp; AOV: </span>
          <span className="font-medium text-[#292923]">
            {loading ? "..." : `${summary.totalOrders} orders (AOV: ${formatCents(summary.averageOrderValueCents)})`}
          </span>
        </div>
      </div>

      {/* Revenue & Cost Ledger Table */}
      <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
        <div className="px-4 py-2.5 border-b border-[#E7E3D8] bg-[#F7F5EE] flex items-center justify-between text-xs">
          <h2 className="font-medium text-[#292923]">Revenue &amp; Cost Reconciliation (Integer-Cent Precision)</h2>
          <span className="text-[#68665D] font-mono text-[11px]">Trailing {days} days</span>
        </div>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#E7E3D8] text-[#68665D]">
              <th className="py-2.5 px-4 font-medium">Metric component</th>
              <th className="py-2.5 px-4 font-medium text-right">Value (USD)</th>
              <th className="py-2.5 px-4 font-medium">Financial definition</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E7E3D8]">
            <tr className="hover:bg-[#F7F5EE]/40 transition-colors">
              <td className="py-2.5 px-4 font-medium text-[#292923]">Gross Cart Merchandise</td>
              <td className="py-2.5 px-4 text-right font-mono font-medium text-[#292923]">{formatCents(summary.grossSalesCents)}</td>
              <td className="py-2.5 px-4 text-[#68665D]">Initial line items total before discounts</td>
            </tr>
            <tr className="hover:bg-[#F7F5EE]/40 transition-colors">
              <td className="py-2.5 px-4 font-medium text-[#292923]">Discounts &amp; Promos</td>
              <td className="py-2.5 px-4 text-right font-mono text-[#68665D]">&minus;{formatCents(summary.discountsCents)}</td>
              <td className="py-2.5 px-4 text-[#68665D]">Coupon deductions and automated price reductions</td>
            </tr>
            <tr className="hover:bg-[#F7F5EE]/40 transition-colors">
              <td className="py-2.5 px-4 font-medium text-[#292923]">Refunds Deducted</td>
              <td className="py-2.5 px-4 text-right font-mono text-[#68665D]">&minus;{formatCents(summary.refundsCents)}</td>
              <td className="py-2.5 px-4 text-[#68665D]">Returned items settled back to shoppers</td>
            </tr>
            <tr className="hover:bg-[#F7F5EE]/40 transition-colors">
              <td className="py-2.5 px-4 font-medium text-[#292923]">Shipping Revenue Collected</td>
              <td className="py-2.5 px-4 text-right font-mono text-[#292923]">+{formatCents(summary.shippingCents)}</td>
              <td className="py-2.5 px-4 text-[#68665D]">Freight rates charged to customers</td>
            </tr>
            <tr className="hover:bg-[#F7F5EE]/40 transition-colors">
              <td className="py-2.5 px-4 font-medium text-[#292923]">Sales Taxes Collected</td>
              <td className="py-2.5 px-4 text-right font-mono text-[#292923]">+{formatCents(summary.taxesCents)}</td>
              <td className="py-2.5 px-4 text-[#68665D]">State &amp; local VAT/GST liabilities held for remittance</td>
            </tr>
            <tr className="hover:bg-[#F7F5EE]/40 transition-colors">
              <td className="py-2.5 px-4 font-medium text-[#292923]">Estimated Cost of Goods (COGS)</td>
              <td className="py-2.5 px-4 text-right font-mono text-[#68665D]">&minus;{formatCents(summary.estimatedCogsCents)}</td>
              <td className="py-2.5 px-4 text-[#68665D]">Modelled cost benchmark (30% baseline)</td>
            </tr>
            <tr className="bg-[#F7F5EE]/50 font-medium">
              <td className="py-2.5 px-4 text-[#292923]">Contribution Margin</td>
              <td className="py-2.5 px-4 text-right font-mono text-[#292923]">
                {summary.netSalesCents > 0
                  ? `${Math.round((summary.estimatedProfitCents / summary.netSalesCents) * 100)}%`
                  : "0%"}
              </td>
              <td className="py-2.5 px-4 text-[#68665D]">Net sales converted to gross profit</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Funnel & Attribution Grids */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Canonical Funnel */}
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
          <div className="px-4 py-2.5 border-b border-[#E7E3D8] bg-[#F7F5EE] flex items-center justify-between text-xs">
            <h2 className="font-medium text-[#292923]">Canonical Storefront Funnel</h2>
            <span className="text-[#68665D]">Drop-off analysis</span>
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E7E3D8] text-[#68665D]">
                <th className="py-2.5 px-4 font-medium">Funnel stage</th>
                <th className="py-2.5 px-4 font-medium text-right">Visitors</th>
                <th className="py-2.5 px-4 font-medium text-right">Conversion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E3D8]">
              {funnel.map((step) => (
                <tr key={step.step} className="hover:bg-[#F7F5EE]/40 transition-colors">
                  <td className="py-2.5 px-4 font-medium text-[#292923]">{step.step}</td>
                  <td className="py-2.5 px-4 text-right font-mono text-[#292923]">{step.count.toLocaleString()}</td>
                  <td className="py-2.5 px-4 text-right font-mono text-[#292923]">{step.conversionPercent}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Traffic Attribution */}
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
          <div className="px-4 py-2.5 border-b border-[#E7E3D8] bg-[#F7F5EE] flex items-center justify-between text-xs">
            <h2 className="font-medium text-[#292923]">Traffic Attribution Channels</h2>
            <span className="text-[#68665D]">Last-touch orders</span>
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E7E3D8] text-[#68665D]">
                <th className="py-2.5 px-4 font-medium">Acquisition channel</th>
                <th className="py-2.5 px-4 font-medium text-right">Attributed orders</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E3D8]">
              {initialAttribution.length === 0 ? (
                <tr>
                  <td colSpan={2} className="p-8 text-center text-xs text-[#68665D]">
                    No attribution traffic recorded yet.
                  </td>
                </tr>
              ) : (
                initialAttribution.map((attr) => (
                  <tr key={attr.source} className="hover:bg-[#F7F5EE]/40 transition-colors">
                    <td className="py-2.5 px-4 font-medium capitalize text-[#292923]">{attr.source}</td>
                    <td className="py-2.5 px-4 text-right font-mono text-[#292923]">{attr.orderCount} orders</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
