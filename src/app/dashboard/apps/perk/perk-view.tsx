"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  VIPTier,
  RewardDefinition,
  EarningRule,
  PointsLedgerEntry,
  PerkAnalytics,
} from "@/lib/apps/perk/service";
import {
  awardPointsAction,
  createRewardDefinitionAction,
  createVIPTierAction,
  createEarningRuleAction,
} from "./actions";

interface PerkViewProps {
  storeId: string;
  initialTiers: VIPTier[];
  initialRules: EarningRule[];
  initialRewards: RewardDefinition[];
  initialLedger: PointsLedgerEntry[];
  initialAnalytics: PerkAnalytics;
}

export function PerkView({
  storeId,
  initialTiers,
  initialRules,
  initialRewards,
  initialLedger,
  initialAnalytics,
}: PerkViewProps) {
  const [tiers, setTiers] = useState<VIPTier[]>(initialTiers);
  const [rules, setRules] = useState<EarningRule[]>(initialRules);
  const [rewards, setRewards] = useState<RewardDefinition[]>(initialRewards);
  const [ledger, setLedger] = useState<PointsLedgerEntry[]>(initialLedger);
  const [analytics, setAnalytics] = useState<PerkAnalytics>(initialAnalytics);
  const [activeTab, setActiveTab] = useState<
    "overview" | "rewards" | "tiers" | "rules" | "ledger" | "award"
  >("overview");
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // New reward state
  const [newRewardTitle, setNewRewardTitle] = useState("");
  const [newRewardCost, setNewRewardCost] = useState("500");
  const [newRewardType, setNewRewardType] = useState<"fixed_discount" | "percentage_discount" | "free_shipping">("fixed_discount");
  const [newRewardValue, setNewRewardValue] = useState("10.00");

  // New VIP Tier state
  const [newTierName, setNewTierName] = useState("");
  const [newTierLevel, setNewTierLevel] = useState("2");
  const [newTierThreshold, setNewTierThreshold] = useState("1000");
  const [newTierMultiplier, setNewTierMultiplier] = useState("1.5");
  const [newTierSummary, setNewTierSummary] = useState("");

  // Award points state
  const [awardCustomerId, setAwardCustomerId] = useState("");
  const [awardPoints, setAwardPoints] = useState("100");
  const [awardReason, setAwardReason] = useState("manual_adjustment");
  const [awardNote, setAwardNote] = useState("");

  const handleCreateReward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRewardTitle.trim()) {
      alert("Please enter a reward title.");
      return;
    }
    const cost = parseInt(newRewardCost, 10);
    if (isNaN(cost) || cost <= 0) {
      alert("Cost must be positive integer points.");
      return;
    }

    setSaving(true);
    setStatusMessage(null);
    const valCents = Math.round(parseFloat(newRewardValue || "0") * 100);
    const res = await createRewardDefinitionAction(storeId, {
      title: newRewardTitle,
      pointsCost: cost,
      rewardType: newRewardType,
      discountValueCents: newRewardType === "fixed_discount" ? valCents : 0,
      discountPercent: newRewardType === "percentage_discount" ? parseInt(newRewardValue, 10) : 0,
      minOrderCents: 0,
    });
    setSaving(false);

    if (res.success && res.reward) {
      setRewards([...rewards, res.reward]);
      setNewRewardTitle("");
      setStatusMessage("Reward definition saved successfully.");
      setTimeout(() => setStatusMessage(null), 3000);
    } else {
      setStatusMessage("Failed to save reward: " + res.error);
    }
  };

  const handleCreateTier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTierName.trim()) {
      alert("Please enter a tier name.");
      return;
    }

    setSaving(true);
    setStatusMessage(null);
    const res = await createVIPTierAction(storeId, {
      name: newTierName,
      tierLevel: parseInt(newTierLevel, 10),
      entryPointsThreshold: parseInt(newTierThreshold, 10),
      pointsMultiplier: parseFloat(newTierMultiplier),
      perksSummary: newTierSummary,
    });
    setSaving(false);

    if (res.success && res.tier) {
      setTiers([...tiers, res.tier].sort((a, b) => a.tier_level - b.tier_level));
      setNewTierName("");
      setNewTierSummary("");
      setStatusMessage("VIP Tier created successfully.");
      setTimeout(() => setStatusMessage(null), 3000);
    } else {
      setStatusMessage("Failed to create tier: " + res.error);
    }
  };

  const handleAwardPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!awardCustomerId.trim()) {
      alert("Please enter a valid Customer ID.");
      return;
    }
    const pts = parseInt(awardPoints, 10);
    if (isNaN(pts) || pts <= 0) {
      alert("Points must be a positive integer.");
      return;
    }

    setSaving(true);
    setStatusMessage(null);
    const res = await awardPointsAction(storeId, {
      customerId: awardCustomerId.trim(),
      points: pts,
      reason: awardReason,
      note: awardNote.trim() || null,
    });
    setSaving(false);

    if (res.success && res.result) {
      setLedger([res.result.ledgerEntry, ...ledger]);
      setAnalytics((prev) => ({
        ...prev,
        totalPointsIssued: prev.totalPointsIssued + pts,
        totalActivePointsBalance: prev.totalActivePointsBalance + pts,
      }));
      setAwardCustomerId("");
      setAwardNote("");
      setStatusMessage(`Awarded ${pts} points successfully.`);
      setTimeout(() => setStatusMessage(null), 3000);
    } else {
      setStatusMessage("Failed to award points: " + res.error);
    }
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
            <span className="text-xs text-[#292923] font-medium">Perk</span>
          </div>
          <h1 className="text-xl font-semibold text-[#292923] mt-1 tracking-tight">
            Perk
          </h1>
          <p className="text-xs text-[#68665D] mt-0.5">
            Loyalty points earning rules, reward vouchers, VIP tiers, and referral attribution.
          </p>
        </div>

        <Link
          href="/dashboard/apps/perk"
          className="text-xs text-[#68665D] hover:text-[#292923] transition-colors self-start"
        >
          App details
        </Link>
      </div>

      {statusMessage && (
        <div className="py-2 px-3 text-xs border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]">
          {statusMessage}
        </div>
      )}

      {/* Horizontal Metric Ledger */}
      <div className="py-2.5 px-4 bg-[#FFFEFA] border border-[#E7E3D8] flex flex-wrap items-center gap-6 text-xs">
        <div>
          <span className="text-[#68665D]">Active balance: </span>
          <span className="font-semibold text-[#292923]">{analytics.totalActivePointsBalance.toLocaleString()} pts</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Total issued: </span>
          <span className="font-semibold text-[#292923]">{analytics.totalPointsIssued.toLocaleString()} pts</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Total redeemed: </span>
          <span className="font-semibold text-[#292923]">
            {analytics.totalPointsRedeemed.toLocaleString()} pts ({analytics.totalRedemptionsCount} rewards)
          </span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Referrals converted: </span>
          <span className="font-medium text-[#292923]">{analytics.referralsConvertedCount}</span>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="border-b border-[#E7E3D8] flex items-center gap-6 text-xs overflow-x-auto">
        {[
          { id: "overview", label: "Overview & safeguards" },
          { id: "rewards", label: `Reward vouchers (${rewards.length})` },
          { id: "tiers", label: `VIP tiers (${tiers.length})` },
          { id: "rules", label: `Earning rules (${rules.length})` },
          { id: "ledger", label: `Points ledger (${ledger.length})` },
          { id: "award", label: "Award points" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as any)}
            className={`pb-2.5 whitespace-nowrap transition-colors ${
              activeTab === tab.id
                ? "border-b-2 border-[#292923] text-[#292923] font-medium"
                : "text-[#68665D] hover:text-[#292923]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab: Overview */}
      {activeTab === "overview" && (
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] divide-y divide-[#E7E3D8]">
          <div className="p-4 space-y-1">
            <h2 className="text-xs font-semibold text-[#292923]">Append-only points ledger</h2>
            <p className="text-xs text-[#68665D] leading-relaxed">
              Points are tracked in an append-only ledger with integer precision, eliminating floating-point rounding errors and balance drifting.
            </p>
          </div>
          <div className="p-4 space-y-1">
            <h2 className="text-xs font-semibold text-[#292923]">Automatic refund &amp; return reversal</h2>
            <p className="text-xs text-[#68665D] leading-relaxed">
              Order cancellations and line-item refunds automatically reverse qualifying earned points, preventing point exploitation.
            </p>
          </div>
          <div className="p-4 space-y-1">
            <h2 className="text-xs font-semibold text-[#292923]">Anti-self-referral guard</h2>
            <p className="text-xs text-[#68665D] leading-relaxed">
              Referral mechanisms enforce strict account separation, blocking referrers from redeeming codes generated from their own account.
            </p>
          </div>
          <div className="p-4 space-y-1">
            <h2 className="text-xs font-semibold text-[#292923]">Atomic voucher generation</h2>
            <p className="text-xs text-[#68665D] leading-relaxed">
              Point deductions and single-use discount coupon issuance occur within an atomic database transaction.
            </p>
          </div>
        </div>
      )}

      {/* Tab: Rewards Catalog */}
      {activeTab === "rewards" && (
        <div className="space-y-6">
          <form onSubmit={handleCreateReward} className="border border-[#E7E3D8] bg-[#FFFEFA] p-4 space-y-4">
            <div className="border-b border-[#E7E3D8] pb-2">
              <h2 className="text-xs font-semibold text-[#292923]">Create reward definition</h2>
              <p className="text-xs text-[#68665D] mt-0.5">
                Define redeemable customer vouchers and their required points balance.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="block text-xs font-medium text-[#292923] mb-1">Reward title</label>
                <input
                  type="text"
                  placeholder="e.g. $10 Off Order Voucher"
                  value={newRewardTitle}
                  onChange={(e) => setNewRewardTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#292923] mb-1">Points cost</label>
                <input
                  type="number"
                  placeholder="500"
                  value={newRewardCost}
                  onChange={(e) => setNewRewardCost(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#292923] mb-1">Reward type</label>
                <select
                  value={newRewardType}
                  onChange={(e) => setNewRewardType(e.target.value as any)}
                  className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                >
                  <option value="fixed_discount">Fixed Dollar Discount ($)</option>
                  <option value="percentage_discount">Percentage Discount (%)</option>
                  <option value="free_shipping">Free Shipping</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#292923] mb-1">Discount value ($ or %)</label>
                <input
                  type="text"
                  placeholder="10.00"
                  value={newRewardValue}
                  onChange={(e) => setNewRewardValue(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save reward definition"}
            </button>
          </form>

          <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
            {rewards.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#68665D]">
                No reward vouchers defined yet.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                    <th className="py-2.5 px-4 font-medium">Reward</th>
                    <th className="py-2.5 px-4 font-medium">Type</th>
                    <th className="py-2.5 px-4 font-medium">Benefit value</th>
                    <th className="py-2.5 px-4 font-medium text-right">Points cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E3D8]">
                  {rewards.map((r) => (
                    <tr key={r.id} className="hover:bg-[#F7F5EE]/40 transition-colors">
                      <td className="py-3 px-4 font-medium text-[#292923]">{r.title}</td>
                      <td className="py-3 px-4 text-[#68665D] font-mono text-[11px] capitalize">
                        {r.reward_type.replace(/_/g, " ")}
                      </td>
                      <td className="py-3 px-4 text-[#292923]">
                        {r.reward_type === "fixed_discount" && `$${(r.discount_value_cents / 100).toFixed(2)} off`}
                        {r.reward_type === "percentage_discount" && `${r.discount_percent}% off`}
                        {r.reward_type === "free_shipping" && "Free shipping voucher"}
                      </td>
                      <td className="py-3 px-4 text-right font-medium text-[#292923]">
                        {r.points_cost.toLocaleString()} pts
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Tab: VIP Tiers */}
      {activeTab === "tiers" && (
        <div className="space-y-6">
          <form onSubmit={handleCreateTier} className="border border-[#E7E3D8] bg-[#FFFEFA] p-4 space-y-4">
            <div className="border-b border-[#E7E3D8] pb-2">
              <h2 className="text-xs font-semibold text-[#292923]">New VIP tier</h2>
              <p className="text-xs text-[#68665D] mt-0.5">
                Define membership tier thresholds and earning multipliers.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="block text-xs font-medium text-[#292923] mb-1">Tier name</label>
                <input
                  type="text"
                  placeholder="e.g. Gold VIP"
                  value={newTierName}
                  onChange={(e) => setNewTierName(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#292923] mb-1">Tier level</label>
                <input
                  type="number"
                  placeholder="2"
                  value={newTierLevel}
                  onChange={(e) => setNewTierLevel(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#292923] mb-1">Points threshold</label>
                <input
                  type="number"
                  placeholder="1000"
                  value={newTierThreshold}
                  onChange={(e) => setNewTierThreshold(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#292923] mb-1">Points multiplier</label>
                <input
                  type="text"
                  placeholder="1.5"
                  value={newTierMultiplier}
                  onChange={(e) => setNewTierMultiplier(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                  required
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-xs font-medium text-[#292923] mb-1">Perks summary</label>
                <input
                  type="text"
                  placeholder="e.g. 1.5x points on all orders, early access to new releases"
                  value={newTierSummary}
                  onChange={(e) => setNewTierSummary(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors disabled:opacity-50"
            >
              {saving ? "Saving..." : "Add VIP tier"}
            </button>
          </form>

          <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
            {tiers.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#68665D]">
                No VIP tiers configured yet.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                    <th className="py-2.5 px-4 font-medium">Tier</th>
                    <th className="py-2.5 px-4 font-medium">Level</th>
                    <th className="py-2.5 px-4 font-medium">Multiplier</th>
                    <th className="py-2.5 px-4 font-medium">Perks summary</th>
                    <th className="py-2.5 px-4 font-medium text-right">Entry threshold</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E3D8]">
                  {tiers.map((t) => (
                    <tr key={t.id} className="hover:bg-[#F7F5EE]/40 transition-colors">
                      <td className="py-3 px-4 font-medium text-[#292923]">{t.name}</td>
                      <td className="py-3 px-4 text-[#68665D] font-mono text-[11px]">Level {t.tier_level}</td>
                      <td className="py-3 px-4 text-[#292923] font-mono text-[11px]">{t.points_multiplier}x</td>
                      <td className="py-3 px-4 text-[#68665D]">{t.perks_summary || "—"}</td>
                      <td className="py-3 px-4 text-right text-[#292923]">
                        {t.entry_points_threshold.toLocaleString()} pts
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Tab: Earning Rules */}
      {activeTab === "rules" && (
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
          {rules.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#68665D]">
              Using default baseline: 1 point per $1 spent on orders.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                  <th className="py-2.5 px-4 font-medium">Rule name</th>
                  <th className="py-2.5 px-4 font-medium">Trigger event</th>
                  <th className="py-2.5 px-4 font-medium text-right">Points awarded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E3D8]">
                {rules.map((rule) => (
                  <tr key={rule.id} className="hover:bg-[#F7F5EE]/40 transition-colors">
                    <td className="py-3 px-4 font-medium text-[#292923]">{rule.name}</td>
                    <td className="py-3 px-4 text-[#68665D] font-mono text-[11px] capitalize">
                      {rule.rule_type.replace(/_/g, " ")}
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-[#292923]">
                      +{rule.points_amount} pts
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Tab: Points Ledger */}
      {activeTab === "ledger" && (
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
          {ledger.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#68665D]">
              No points transactions recorded yet.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                  <th className="py-2.5 px-4 font-medium">Timestamp</th>
                  <th className="py-2.5 px-4 font-medium">Customer</th>
                  <th className="py-2.5 px-4 font-medium">Reason</th>
                  <th className="py-2.5 px-4 font-medium text-right">Points change</th>
                  <th className="py-2.5 px-4 font-medium text-right">Balance after</th>
                  <th className="py-2.5 px-4 font-medium">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E3D8]">
                {ledger.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#F7F5EE]/40 transition-colors">
                    <td className="py-3 px-4 text-[#68665D] font-mono text-[11px]">
                      {new Date(entry.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#292923]">
                      {entry.customer_id.substring(0, 8)}...
                    </td>
                    <td className="py-3 px-4 capitalize text-[#292923]">
                      {entry.reason.replace(/_/g, " ")}
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-[#292923]">
                      {entry.points_change >= 0 ? `+${entry.points_change}` : entry.points_change} pts
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-[#292923]">
                      {entry.balance_after} pts
                    </td>
                    <td className="py-3 px-4 text-[#68665D] max-w-xs truncate">
                      {entry.note || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Tab: Award Points */}
      {activeTab === "award" && (
        <form onSubmit={handleAwardPoints} className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-4 max-w-lg">
          <div className="border-b border-[#E7E3D8] pb-2">
            <h2 className="text-xs font-semibold text-[#292923]">Manual points adjustment</h2>
            <p className="text-xs text-[#68665D] mt-0.5">
              Award promotional or customer satisfaction points directly to a customer account.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#292923] mb-1">Customer profile ID</label>
            <input
              type="text"
              placeholder="UUID of customer"
              value={awardCustomerId}
              onChange={(e) => setAwardCustomerId(e.target.value)}
              className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923] font-mono text-xs"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#292923] mb-1">Points amount</label>
            <input
              type="number"
              placeholder="100"
              value={awardPoints}
              onChange={(e) => setAwardPoints(e.target.value)}
              className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#292923] mb-1">Reason</label>
            <select
              value={awardReason}
              onChange={(e) => setAwardReason(e.target.value)}
              className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
            >
              <option value="manual_adjustment">Manual Goodwill Adjustment</option>
              <option value="signup_bonus">Signup Bonus</option>
              <option value="review_submitted">Product Review Bonus</option>
              <option value="referral_earned">Referral Earned</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#292923] mb-1">Note (optional)</label>
            <input
              type="text"
              placeholder="e.g. VIP community promotion"
              value={awardNote}
              onChange={(e) => setAwardNote(e.target.value)}
              className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors disabled:opacity-50"
          >
            {saving ? "Processing..." : "Award points"}
          </button>
        </form>
      )}
    </div>
  );
}
