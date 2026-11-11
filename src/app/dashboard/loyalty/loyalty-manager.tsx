"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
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
          <h1 className="text-xl font-semibold tracking-tight text-[#000000]">Loyalty &amp; VIP rewards</h1>
          <p className="text-xs text-[#1f1c24] mt-0.5">
            Track repeat customer points, spending tiers (Bronze / Silver / Gold / VIP), and ledger adjustments.
          </p>
        </div>
      </div>

      {/* Metrics summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-4">
          <div className="text-xs font-medium text-[#1f1c24]">Total active points</div>
          <div className="text-xl font-semibold font-mono text-[#000000] mt-1 tabular-nums">
            {totalPointsDistributed.toLocaleString("en-US")} pts
          </div>
        </div>
        <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-4">
          <div className="text-xs font-medium text-[#1f1c24]">High-value VIPs</div>
          <div className="text-xl font-semibold font-mono text-[#000000] mt-1 tabular-nums">
            {vipCount} members
          </div>
        </div>
        <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-4">
          <div className="text-xs font-medium text-[#1f1c24]">Reward conversion rate</div>
          <div className="text-xl font-semibold font-mono text-[#000000] mt-1 tabular-nums">
            100 pts = {CURRENCY_SYMBOL} 10
          </div>
        </div>
      </div>

      {/* Customers & tiers table */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] overflow-hidden">
        <div className="border-b border-[#a59cb0] px-4 py-3 bg-[#c8c2cf]">
          <h2 className="text-xs font-medium text-[#1f1c24]">
            Customer loyalty standings
          </h2>
        </div>

        {customers.length === 0 ? (
          <div className="p-10 text-center">
            <h3 className="text-sm font-semibold text-[#000000]">No customer profiles registered</h3>
            <p className="text-xs text-[#1f1c24] mt-1.5 max-w-sm mx-auto leading-relaxed">
              Shoppers who create an account or check out with their profile accumulate reward points here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#a59cb0] bg-[#c8c2cf] text-[#1f1c24] font-medium">
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Tier status</th>
                  <th className="py-3 px-4 text-right">Points balance</th>
                  <th className="py-3 px-4 text-right">Lifetime spend</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#a59cb0]">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-[#c8c2cf]/70 transition-colors">
                    <td className="py-3.5 px-4 font-medium text-[#000000]">{c.name}</td>
                    <td className="py-3.5 px-4 text-[#1f1c24] font-mono tabular-nums">{c.phone || c.email}</td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                          c.vip_tier === "VIP"
                            ? "bg-[#000000] text-[#e1dde7] border-[#262421]"
                            : c.vip_tier === "Gold"
                            ? "bg-[#c1d3c1] text-[#1e3f20] border-[#87a987]"
                            : c.vip_tier === "Silver"
                            ? "bg-[#000000] text-[#e1dde7] border-[#262421]"
                            : "bg-[#c8c2cf] text-[#1f1c24] border-[#a59cb0]"
                        }`}
                      >
                        {c.vip_tier || "Bronze"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-medium text-[#000000] tabular-nums">
                      {(c.loyalty_points || 0).toLocaleString("en-US")} pts
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-[#1f1c24] tabular-nums">
                      {CURRENCY_SYMBOL} {(Number(c.total_spent) || 0).toLocaleString("en-US")}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => setSelectedCustomerId(c.id)}
                        className="h-7 rounded-md border border-[#968da3] bg-[#d6d1dc] px-2.5 text-[11px] font-medium text-[#000000] hover:bg-[#bbb4c4] transition-colors"
                      >
                        Adjust points
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent ledger activity */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] overflow-hidden">
        <div className="border-b border-[#a59cb0] px-4 py-3 bg-[#c8c2cf]">
          <h2 className="text-xs font-medium text-[#1f1c24]">
            Recent points ledger activity
          </h2>
        </div>

        {transactions.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#1f1c24]">
            No points adjustments logged yet.
          </div>
        ) : (
          <div className="divide-y divide-[#a59cb0] text-xs">
            {transactions.map((tx) => (
              <div key={tx.id} className="py-3 px-4 flex items-center justify-between gap-4">
                <div className="truncate">
                  <span className="font-medium text-[#000000]">
                    {tx.customer?.name || "Customer"}
                  </span>
                  <span className="text-[#1f1c24] ml-2">— {tx.reason}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0 tabular-nums">
                  <span
                    className={`font-mono font-medium ${
                      tx.points > 0 ? "text-[#1e3f20]" : "text-[#7f1d1d]"
                    }`}
                  >
                    {tx.points > 0 ? `+${tx.points}` : tx.points} pts
                  </span>
                  <span className="text-[11px] text-[#3d3745]">
                    {new Date(tx.created_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Adjust points modal */}
      {selectedCustomerId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/50 p-4"
          onClick={() => setSelectedCustomerId(null)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#a59cb0] pb-3">
              <h3 className="text-sm font-semibold text-[#000000]">Manual points adjustment</h3>
              <button
                type="button"
                onClick={() => setSelectedCustomerId(null)}
                aria-label="Close modal"
                className="text-[#1f1c24] hover:text-[#000000] p-1 rounded-md hover:bg-[#bbb4c4] transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleAdjust} className="space-y-4 text-xs">
              {error && (
                <div className="rounded-lg bg-[#dfc5cc] border border-[#b98390] p-2.5 text-[#7f1d1d]">
                  {error}
                </div>
              )}

              <div>
                <label className="block font-medium text-[#000000] mb-1.5">Points delta (+ or -)</label>
                <input
                  type="number"
                  required
                  value={pointsDelta}
                  onChange={(e) => setPointsDelta(Number(e.target.value))}
                  placeholder="e.g. 200 or -50"
                  className="w-full h-9 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3 text-xs text-[#000000] focus:border-[#000000] outline-none font-mono tabular-nums"
                />
              </div>

              <div>
                <label className="block font-medium text-[#000000] mb-1.5">Reason / note</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Purchase reward bonus or Goodwill credit"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3 text-xs text-[#000000] placeholder:text-[#3d3745] focus:border-[#000000] outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#a59cb0] pt-3">
                <button
                  type="button"
                  onClick={() => setSelectedCustomerId(null)}
                  className="h-8 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3 text-xs font-medium text-[#000000] hover:bg-[#bbb4c4] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="h-8 rounded-lg bg-[#000000] px-4 text-xs font-medium text-[#e1dde7] hover:bg-[#1d1a22] disabled:opacity-50 transition-colors"
                >
                  {loading ? "Saving..." : "Apply adjustment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
