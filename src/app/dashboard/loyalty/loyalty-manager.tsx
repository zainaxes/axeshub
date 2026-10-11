"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CURRENCY_SYMBOL } from "@/lib/constants";
import { adjustCustomerPoints } from "./actions";
import type { CustomerProfile } from "@/lib/types";

interface LoyaltyTransactionItem {
  id: string;
  points: number;
  reason: string;
  created_at: string;
  customer?: { id: string; name: string } | null;
}

interface LoyaltyManagerProps {
  customers: CustomerProfile[];
  transactions: LoyaltyTransactionItem[];
}

export function LoyaltyManager({ customers, transactions }: LoyaltyManagerProps) {
  const router = useRouter();
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [pointsDelta, setPointsDelta] = useState<number>(100);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalPointsDistributed = customers.reduce((sum, c) => sum + (c.loyalty_points || 0), 0);
  const vipCount = customers.filter((c) => c.vip_tier === "VIP" || c.vip_tier === "Gold").length;

  async function handleAdjust(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCustomerId || !reason.trim()) return;

    setLoading(true);
    setError(null);

    const res = await adjustCustomerPoints(selectedCustomerId, pointsDelta, reason);
    setLoading(false);

    if (res.success) {
      setSelectedCustomerId(null);
      setReason("");
      router.refresh();
    } else {
      setError(res.error || "Failed to update points.");
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#111111]">Loyalty &amp; VIP Rewards Program</h1>
          <p className="text-xs text-[#55554e]">
            Drive repeat purchases with automated loyalty points, spending tiers (Bronze / Silver / Gold / VIP), and ledger auditing.
          </p>
        </div>
      </div>

      {/* Metrics Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#e2e2d9] bg-[#fbfbfa] p-3.5">
          <div className="text-[11px] font-semibold text-[#55554e] uppercase tracking-wider">Total Active Points</div>
          <div className="text-lg font-bold text-[#111111] mt-0.5">
            {totalPointsDistributed.toLocaleString()} pts
          </div>
        </div>
        <div className="rounded-xl border border-[#e2e2d9] bg-[#fbfbfa] p-3.5">
          <div className="text-[11px] font-semibold text-[#55554e] uppercase tracking-wider">High-Value VIPs</div>
          <div className="text-lg font-bold text-[#111111] mt-0.5">
            {vipCount} Members
          </div>
        </div>
        <div className="rounded-xl border border-[#e2e2d9] bg-[#fbfbfa] p-3.5">
          <div className="text-[11px] font-semibold text-[#55554e] uppercase tracking-wider">Reward Conversion Rate</div>
          <div className="text-lg font-bold text-[#111111] mt-0.5">100 pts = {CURRENCY_SYMBOL} 10</div>
        </div>
      </div>

      {/* Customers & Tiers Table */}
      <div className="rounded-xl border border-[#e2e2d9] bg-white overflow-hidden shadow-2xs">
        <div className="border-b border-[#e2e2d9] px-4 py-3 bg-[#f8f8f6]">
          <h3 className="text-xs font-bold text-[#111111] uppercase tracking-wider">
            Customer Loyalty Standings
          </h3>
        </div>

        {customers.length === 0 ? (
          <div className="p-8 text-center">
            <h3 className="text-sm font-semibold text-[#111111]">No customer profiles registered</h3>
            <p className="text-xs text-[#55554e] mt-1">
              Shoppers who create an account or check out with their profile will automatically accumulate reward points here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#e2e2d9] bg-[#fbfbfa] text-[#55554e] font-semibold">
                  <th className="py-2.5 px-4">Member</th>
                  <th className="py-2.5 px-4">Contact</th>
                  <th className="py-2.5 px-4">Tier Status</th>
                  <th className="py-2.5 px-4">Points Balance</th>
                  <th className="py-2.5 px-4">Lifetime Spend</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e2d9]">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-[#fafaf7] transition-colors">
                    <td className="py-3 px-4 font-semibold text-[#111111]">{c.name}</td>
                    <td className="py-3 px-4 text-[#55554e]">{c.phone || c.email}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                          c.vip_tier === "VIP"
                            ? "bg-purple-100 text-purple-800 border border-purple-300"
                            : c.vip_tier === "Gold"
                            ? "bg-amber-100 text-amber-800 border border-amber-300"
                            : c.vip_tier === "Silver"
                            ? "bg-slate-200 text-slate-800 border border-slate-300"
                            : "bg-orange-50 text-orange-800 border border-orange-200"
                        }`}
                      >
                        {c.vip_tier || "Bronze"}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold text-[#111111]">
                      {(c.loyalty_points || 0).toLocaleString()} pts
                    </td>
                    <td className="py-3 px-4 text-[#333330]">
                      {CURRENCY_SYMBOL} {(Number(c.total_spent) || 0).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => setSelectedCustomerId(c.id)}
                        className="rounded border border-[#d8d8cc] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#111111] hover:bg-[#f1f1eb]"
                      >
                        Adjust Points
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent Ledger Activity */}
      <div className="rounded-xl border border-[#e2e2d9] bg-white overflow-hidden shadow-2xs">
        <div className="border-b border-[#e2e2d9] px-4 py-3 bg-[#f8f8f6]">
          <h3 className="text-xs font-bold text-[#111111] uppercase tracking-wider">
            Recent Points Ledger Activity
          </h3>
        </div>

        {transactions.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#55554e]">
            No points adjustments logged yet.
          </div>
        ) : (
          <div className="divide-y divide-[#e2e2d9] text-xs">
            {transactions.map((tx) => (
              <div key={tx.id} className="py-2.5 px-4 flex items-center justify-between">
                <div>
                  <span className="font-semibold text-[#111111]">
                    {tx.customer?.name || "Customer"}
                  </span>
                  <span className="text-[#666660] ml-2">— {tx.reason}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`font-mono font-bold ${
                      tx.points > 0 ? "text-[#111111]" : "text-red-700"
                    }`}
                  >
                    {tx.points > 0 ? `+${tx.points}` : tx.points} pts
                  </span>
                  <span className="text-[11px] text-[#888880]">
                    {new Date(tx.created_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Adjust Points Modal */}
      {selectedCustomerId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-xl border border-[#d8d8cc] bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#e2e2d9] pb-3">
              <h3 className="text-sm font-bold text-[#111111]">Manual Points Adjustment</h3>
              <button
                onClick={() => setSelectedCustomerId(null)}
                className="text-[#666660] hover:text-[#111111] p-1 text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAdjust} className="space-y-4 text-xs">
              {error && (
                <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 text-red-700">
                  {error}
                </div>
              )}

              <div>
                <label className="block font-semibold text-[#111111] mb-1">Points Delta (+ or -)</label>
                <input
                  type="number"
                  required
                  value={pointsDelta}
                  onChange={(e) => setPointsDelta(Number(e.target.value))}
                  placeholder="e.g. 200 or -50"
                  className="w-full rounded-lg border border-[#d8d8cc] px-3 py-2 text-xs focus:border-[#111111] outline-none font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#111111] mb-1">Reason / Note</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Purchase reward bonus or Goodwill credit"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full rounded-lg border border-[#d8d8cc] px-3 py-2 text-xs focus:border-[#111111] outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#e2e2d9] pt-3">
                <button
                  type="button"
                  onClick={() => setSelectedCustomerId(null)}
                  className="rounded-lg border border-[#d8d8cc] bg-white px-3 py-1.5 text-xs font-semibold text-[#111111] hover:bg-[#f1f1eb]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-lg bg-[#111111] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#222222] disabled:opacity-50 transition-colors"
                >
                  {loading ? "Saving..." : "Apply Adjustment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
