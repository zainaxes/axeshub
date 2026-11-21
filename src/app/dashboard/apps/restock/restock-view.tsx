"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  RestockSubscription,
  RestockAnalytics,
} from "@/lib/apps/restock/service";
import { triggerManualRestockAction } from "./actions";

interface RestockViewProps {
  storeId: string;
  initialWaitlist: RestockSubscription[];
  initialAnalytics: RestockAnalytics;
}

export function RestockView({
  storeId,
  initialWaitlist,
  initialAnalytics,
}: RestockViewProps) {
  const [waitlist, setWaitlist] = useState<RestockSubscription[]>(initialWaitlist);
  const [analytics, setAnalytics] = useState<RestockAnalytics>(initialAnalytics);
  const [activeTab, setActiveTab] = useState<"pending" | "notified" | "all">("pending");
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleTriggerAlert = async (sub: RestockSubscription) => {
    const qtyStr = prompt("Enter replenished inventory quantity to alert waiting shoppers:", "10");
    if (!qtyStr) return;
    const qty = parseInt(qtyStr, 10);
    if (isNaN(qty) || qty <= 0) {
      alert("Inventory count must be greater than zero.");
      return;
    }

    setSaving(true);
    setStatusMessage(null);
    const res = await triggerManualRestockAction(storeId, sub.product_id, sub.variant_id || null, qty);
    setSaving(false);
    if (res.success) {
      setStatusMessage(`Restock notification cycle complete: ${res.notifiedCount} shoppers notified.`);
      setWaitlist(
        waitlist.map((w) =>
          w.product_id === sub.product_id && w.variant_id === sub.variant_id
            ? { ...w, status: "notified" }
            : w
        )
      );
      setAnalytics((prev) => ({
        ...prev,
        activeSubscribers: Math.max(0, prev.activeSubscribers - (res.notifiedCount || 0)),
        totalNotified: prev.totalNotified + (res.notifiedCount || 0),
        totalCycles: prev.totalCycles + 1,
      }));
      setTimeout(() => setStatusMessage(null), 4000);
    } else {
      setStatusMessage("Failed to execute cycle: " + res.error);
    }
  };

  const filtered =
    activeTab === "pending"
      ? waitlist.filter((w) => w.status === "pending")
      : activeTab === "notified"
      ? waitlist.filter((w) => w.status === "notified")
      : waitlist;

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
            <span className="text-xs text-[#292923] font-medium">Restock</span>
          </div>
          <h1 className="text-xl font-semibold text-[#292923] mt-1 tracking-tight">
            Restock
          </h1>
          <p className="text-xs text-[#68665D] mt-0.5">
            Back-in-stock subscriptions, replenishment alerts, and unfulfilled demand tracking.
          </p>
        </div>

        <Link
          href="/dashboard/apps/restock"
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
          <span className="text-[#68665D]">Active waitlist: </span>
          <span className="font-semibold text-[#292923]">{analytics.activeSubscribers}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Notified shoppers: </span>
          <span className="font-semibold text-[#292923]">{analytics.totalNotified}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Restock cycles run: </span>
          <span className="font-semibold text-[#292923]">{analytics.totalCycles}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Reservation policy: </span>
          <span className="font-medium text-[#292923]">Non-reserving notice</span>
        </div>
      </div>

      {/* Top Demanded Items Ledger */}
      {analytics.topDemandedProducts.length > 0 && (
        <div className="border border-[#E7E3D8] bg-[#FFFEFA]">
          <div className="px-4 py-2.5 border-b border-[#E7E3D8] bg-[#F7F5EE]">
            <h2 className="text-xs font-semibold text-[#292923]">Top demanded sold-out inventory</h2>
          </div>
          <div className="divide-y divide-[#E7E3D8]">
            {analytics.topDemandedProducts.map((p) => (
              <div key={p.productId} className="px-4 py-2.5 flex items-center justify-between text-xs">
                <span className="font-medium text-[#292923]">{p.title}</span>
                <span className="text-[#68665D] font-mono">
                  {p.waitingCount} {p.waitingCount === 1 ? "shopper" : "shoppers"} waiting
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Navigation tabs */}
      <div className="border-b border-[#E7E3D8] flex items-center gap-6 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab("pending")}
          className={`pb-2.5 transition-colors ${
            activeTab === "pending"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Waiting shoppers ({waitlist.filter((w) => w.status === "pending").length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("notified")}
          className={`pb-2.5 transition-colors ${
            activeTab === "notified"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Notified history ({waitlist.filter((w) => w.status === "notified").length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("all")}
          className={`pb-2.5 transition-colors ${
            activeTab === "all"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          All subscriptions ({waitlist.length})
        </button>
      </div>

      {/* Table */}
      <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#68665D]">
            No restock subscriptions in this view.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                <th className="py-2.5 px-4 font-medium">Customer email</th>
                <th className="py-2.5 px-4 font-medium">Product / variant</th>
                <th className="py-2.5 px-4 font-medium">Channel</th>
                <th className="py-2.5 px-4 font-medium">Signed up</th>
                <th className="py-2.5 px-4 font-medium">Status</th>
                <th className="py-2.5 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E3D8]">
              {filtered.map((sub) => (
                <tr key={sub.id} className="hover:bg-[#F7F5EE]/40 transition-colors">
                  <td className="py-3 px-4 font-medium text-[#292923]">{sub.email}</td>
                  <td className="py-3 px-4 text-[#68665D] font-mono text-[11px]">
                    {sub.product?.title || sub.product_id.slice(0, 8)}
                    {sub.variant_id && ` (${sub.variant_id.slice(0, 6)})`}
                  </td>
                  <td className="py-3 px-4 uppercase text-[#292923]">{sub.channel}</td>
                  <td className="py-3 px-4 text-[#68665D]">
                    {new Date(sub.created_at).toLocaleDateString()}
                  </td>
                  <td className="py-3 px-4 capitalize text-[#292923]">
                    {sub.status}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {sub.status === "pending" && (
                      <button
                        type="button"
                        onClick={() => handleTriggerAlert(sub)}
                        disabled={saving}
                        className="px-2.5 py-1 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors"
                      >
                        Trigger restock
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
