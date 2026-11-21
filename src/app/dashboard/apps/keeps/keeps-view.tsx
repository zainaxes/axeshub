'use client';

import React, { useState } from 'react';
import { WishlistAnalytics } from '@/lib/apps/keeps/service';

interface KeepsViewProps {
  storeId: string;
  initialAnalytics: WishlistAnalytics;
}

export function KeepsView({ storeId, initialAnalytics }: KeepsViewProps) {
  const [analytics] = useState<WishlistAnalytics>(initialAnalytics);
  const [activeTab, setActiveTab] = useState<'overview' | 'items' | 'settings'>('overview');

  return (
    <div className="space-y-6">
      {/* Specimen Header */}
      <div className="border-b border-[#E7E3D8] pb-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div>
            <h1 className="text-base font-semibold text-[#292923] tracking-tight">Keeps</h1>
            <p className="text-xs text-[#68665D] mt-0.5">Customer wishlists, demand signals, and list-to-cart conversion intent.</p>
          </div>
          <div className="text-xs text-[#68665D] font-mono">
            {analytics.totalWishlists} active lists
          </div>
        </div>

        {/* Typographic Navigation Strip */}
        <nav aria-label="Keeps navigation" className="mt-4 flex items-center gap-6 text-xs border-t border-[#E7E3D8] pt-3">
          {[
            { id: 'overview', label: 'Overview & Telemetry' },
            { id: 'items', label: 'Top Saved Products', count: analytics.topSavedProducts.length },
            { id: 'settings', label: 'Wishlist Policies' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`pb-1 transition-colors relative ${
                activeTab === tab.id
                  ? 'text-[#292923] font-semibold border-b-2 border-[#292923]'
                  : 'text-[#68665D] hover:text-[#292923]'
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className="ml-1.5 text-[11px] font-mono text-[#68665D]">({tab.count})</span>
              )}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab 1: Overview & Telemetry */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Summary Strip (Flat Rule, No Bento Grid, No Cards) */}
          <div className="py-2.5 px-4 bg-[#FFFEFA] border border-[#E7E3D8] flex flex-wrap items-center gap-6 text-xs">
            <span className="text-[#292923]">
              Active Wishlists: <strong className="font-semibold">{analytics.totalWishlists}</strong>
            </span>
            <span className="text-[#68665D]">
              Total Saved Items: <strong className="text-[#292923] font-semibold">{analytics.totalSavedItems}</strong>
            </span>
            <span className="text-[#68665D]">
              List-to-Cart Conversions: <strong className="text-[#292923] font-semibold">{analytics.listToCartConversions}</strong>
            </span>
            <span className="text-[#68665D]">
              Identity Merge: <strong className="text-[#292923] font-semibold">Deterministic (Zero Duplicates)</strong>
            </span>
          </div>

          {/* Demand Signal Table */}
          <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
            <div className="p-3 border-b border-[#E7E3D8] bg-[#F7F5EE] flex justify-between items-center text-xs">
              <span className="font-medium text-[#292923]">Top Saved Inventory Demand</span>
              <span className="text-[#68665D] font-mono">{analytics.topSavedProducts.length} items</span>
            </div>
            {analytics.topSavedProducts.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#68665D]">
                No customer wishlists recorded yet. Items saved by shoppers will rank here automatically.
              </div>
            ) : (
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E7E3D8] text-[#68665D]">
                    <th className="py-2.5 px-4 font-medium">Product Title</th>
                    <th className="py-2.5 px-4 font-medium">Product ID</th>
                    <th className="py-2.5 px-4 font-medium text-right">Save Count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E3D8]">
                  {analytics.topSavedProducts.map((p) => (
                    <tr key={p.productId} className="hover:bg-[#FAF9F5] transition-colors">
                      <td className="py-3 px-4 font-medium text-[#292923]">{p.title}</td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#68665D]">{p.productId}</td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-[#292923]">
                        {p.saveCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Top Saved Products */}
      {activeTab === 'items' && (
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
          {analytics.topSavedProducts.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#68665D]">
              No saved items recorded yet.
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                  <th className="py-2.5 px-4 font-medium">Product Title</th>
                  <th className="py-2.5 px-4 font-medium">Product ID</th>
                  <th className="py-2.5 px-4 font-medium text-right">Save Count</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E3D8]">
                {analytics.topSavedProducts.map((p) => (
                  <tr key={p.productId} className="hover:bg-[#FAF9F5] transition-colors">
                    <td className="py-3 px-4 font-medium text-[#292923]">{p.title}</td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#68665D]">{p.productId}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-[#292923]">
                      {p.saveCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Tab 3: Wishlist Policies */}
      {activeTab === 'settings' && (
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-4 max-w-xl text-xs">
          <div>
            <h2 className="text-xs font-semibold text-[#292923] uppercase tracking-wide">Wishlist Operating Policies</h2>
            <p className="text-xs text-[#68665D] mt-0.5">Session management, identity linking, and link expiration.</p>
          </div>

          <div className="space-y-3 pt-2 border-t border-[#E7E3D8]">
            <div className="flex items-center justify-between py-2 border-b border-[#E7E3D8]">
              <div>
                <span className="font-medium text-[#292923] block">Anonymous Guest Wishlists</span>
                <span className="text-[#68665D]">High-entropy cryptographically secure visitor session tokens.</span>
              </div>
              <span className="text-[11px] font-mono text-[#292923]">Enabled</span>
            </div>

            <div className="flex items-center justify-between py-2 border-b border-[#E7E3D8]">
              <div>
                <span className="font-medium text-[#292923] block">Deterministic Login Merge</span>
                <span className="text-[#68665D]">Automatically links guest selections into customer accounts upon sign-in.</span>
              </div>
              <span className="text-[11px] font-mono text-[#292923]">Active</span>
            </div>

            <div className="flex items-center justify-between py-2">
              <div>
                <span className="font-medium text-[#292923] block">Public Share Token Lifetime</span>
                <span className="text-[#68665D]">Revocable shareable links expire automatically after 30 days.</span>
              </div>
              <span className="font-mono text-[#292923]">30 Days</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
