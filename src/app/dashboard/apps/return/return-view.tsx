"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ReturnCase,
  ReturnPolicy,
  ReturnAnalytics,
  ReturnStatus,
  RestockDisposition,
} from "@/lib/apps/return/service";
import {
  transitionReturnCaseAction,
  updateReturnPolicyAction,
} from "./actions";

interface ReturnViewProps {
  storeId: string;
  initialCases: ReturnCase[];
  initialPolicy: ReturnPolicy;
  initialAnalytics: ReturnAnalytics;
}

export function ReturnView({
  storeId,
  initialCases,
  initialPolicy,
  initialAnalytics,
}: ReturnViewProps) {
  const [cases, setCases] = useState<ReturnCase[]>(initialCases);
  const [policy, setPolicy] = useState<ReturnPolicy>(initialPolicy);
  const [analytics, setAnalytics] = useState<ReturnAnalytics>(initialAnalytics);
  const [activeTab, setActiveTab] = useState<"cases" | "policy" | "reasons">("cases");
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Transition form state
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [nextStatus, setNextStatus] = useState<ReturnStatus>("approved");
  const [restockDisp, setRestockDisp] = useState<RestockDisposition>("restock");
  const [decisionNote, setDecisionNote] = useState("");

  // Policy form state
  const [windowDays, setWindowDays] = useState(String(policy.window_days));
  const [allowRefundOriginal, setAllowRefundOriginal] = useState(policy.allow_refund_original);
  const [allowStoreCredit, setAllowStoreCredit] = useState(policy.allow_store_credit);
  const [allowExchange, setAllowExchange] = useState(policy.allow_exchange);

  const handleTransition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCaseId) return;

    setSaving(true);
    setStatusMessage(null);
    const res = await transitionReturnCaseAction(storeId, selectedCaseId, {
      nextStatus,
      restockDisposition: nextStatus === "resolved" ? restockDisp : undefined,
      merchantNote: decisionNote.trim() || null,
    });
    setSaving(false);

    if (res.success && res.returnCase) {
      setCases(cases.map((c) => (c.id === selectedCaseId ? res.returnCase! : c)));
      setSelectedCaseId(null);
      setDecisionNote("");
      setStatusMessage(`Case transitioned to ${nextStatus}.`);
    } else {
      setStatusMessage("Failed to update status: " + (res.error || "Unknown error"));
    }
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMessage(null);
    const res = await updateReturnPolicyAction(storeId, {
      window_days: parseInt(windowDays, 10) || 30,
      allow_refund_original: allowRefundOriginal,
      allow_store_credit: allowStoreCredit,
      allow_exchange: allowExchange,
    });
    setSaving(false);

    if (res.success && res.policy) {
      setPolicy(res.policy);
      setStatusMessage("Return policy updated successfully.");
    } else {
      setStatusMessage("Failed to update policy: " + (res.error || "Unknown error"));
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
            <span className="text-xs text-[#292923] font-medium">Return</span>
          </div>
          <h1 className="text-xl font-semibold text-[#292923] mt-1 tracking-tight">
            Return
          </h1>
          <p className="text-xs text-[#68665D] mt-0.5">
            Self-service RMA portal, return eligibility rules, restock dispositions, and refunds.
          </p>
        </div>

        <Link
          href="/dashboard/apps/return"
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
          <span className="text-[#68665D]">Total RMAs: </span>
          <span className="font-semibold text-[#292923]">{analytics.totalCasesCount}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Pending review: </span>
          <span className="font-semibold text-[#292923]">{analytics.pendingReviewCount}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Approved / In transit: </span>
          <span className="font-semibold text-[#292923]">{analytics.approvedCount}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Total refunded: </span>
          <span className="font-medium text-[#292923]">
            ${(analytics.totalRefundedCents / 100).toFixed(2)} ({analytics.resolvedCount} resolved)
          </span>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="border-b border-[#E7E3D8] flex items-center gap-6 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab("cases")}
          className={`pb-2.5 transition-colors ${
            activeTab === "cases"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Return cases ({cases.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("policy")}
          className={`pb-2.5 transition-colors ${
            activeTab === "policy"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Return policy &amp; rules
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("reasons")}
          className={`pb-2.5 transition-colors ${
            activeTab === "reasons"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Reason analytics
        </button>
      </div>

      {/* Tab: Return Cases */}
      {activeTab === "cases" && (
        <div className="space-y-4">
          {/* Transition Inline Form */}
          {selectedCaseId && (
            <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[#E7E3D8] pb-2">
                <h2 className="text-xs font-semibold text-[#292923]">Transition return case</h2>
                <button
                  type="button"
                  onClick={() => setSelectedCaseId(null)}
                  className="text-xs text-[#68665D] hover:text-[#292923] underline"
                >
                  Cancel
                </button>
              </div>
              <form onSubmit={handleTransition} className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-xs font-medium text-[#292923] mb-1">Target status</label>
                  <select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as any)}
                    className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                  >
                    <option value="approved">Approve Return (Issue Return Label)</option>
                    <option value="received">Package Received at Warehouse</option>
                    <option value="inspected">Items Inspected</option>
                    <option value="resolved">Resolve &amp; Fulfill Refund / Credit</option>
                    <option value="rejected">Reject Return Request</option>
                  </select>
                </div>
                {nextStatus === "resolved" && (
                  <div>
                    <label className="block text-xs font-medium text-[#292923] mb-1">Restock disposition</label>
                    <select
                      value={restockDisp}
                      onChange={(e) => setRestockDisp(e.target.value as any)}
                      className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                    >
                      <option value="restock">Restock to Sellable Inventory</option>
                      <option value="damaged">Quarantine Damaged Items</option>
                      <option value="discard">Discard / Write-Off</option>
                    </select>
                  </div>
                )}
                <div className={nextStatus === "resolved" ? "" : "sm:col-span-2"}>
                  <label className="block text-xs font-medium text-[#292923] mb-1">Decision note</label>
                  <input
                    type="text"
                    placeholder="e.g. Items verified in original packaging"
                    value={decisionNote}
                    onChange={(e) => setDecisionNote(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                  />
                </div>
                <div className="sm:col-span-3 flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-3 py-1.5 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors"
                  >
                    Update status
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
            {cases.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#68665D]">
                No return requests submitted yet.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                    <th className="py-2.5 px-4 font-medium">RMA identifier</th>
                    <th className="py-2.5 px-4 font-medium">Resolution type</th>
                    <th className="py-2.5 px-4 font-medium text-right">Refund amount</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium text-right">Requested</th>
                    <th className="py-2.5 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E3D8]">
                  {cases.map((rc) => (
                    <tr key={rc.id} className="hover:bg-[#F7F5EE]/40 transition-colors">
                      <td className="py-3 px-4 font-mono font-medium text-[#292923]">
                        {rc.rma_number}
                        {rc.customer_note && (
                          <div className="text-[11px] text-[#68665D] font-sans mt-0.5 italic">
                            &ldquo;{rc.customer_note}&rdquo;
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[#68665D] font-mono text-[11px] capitalize">
                        {rc.resolution_type.replace(/_/g, " ")}
                      </td>
                      <td className="py-3 px-4 text-right font-medium text-[#292923]">
                        ${(rc.refund_amount_cents / 100).toFixed(2)} {rc.currency}
                      </td>
                      <td className="py-3 px-4 capitalize text-[#292923]">
                        {rc.status}
                      </td>
                      <td className="py-3 px-4 text-right text-[#68665D] whitespace-nowrap">
                        {new Date(rc.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedCaseId(rc.id)}
                          className="text-xs text-[#68665D] hover:text-[#292923] underline"
                        >
                          Process
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Tab: Policy Settings */}
      {activeTab === "policy" && (
        <form onSubmit={handleSavePolicy} className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-4 max-w-xl text-xs">
          <div className="border-b border-[#E7E3D8] pb-2">
            <h2 className="text-xs font-semibold text-[#292923]">Store return policy &amp; windows</h2>
            <p className="text-xs text-[#68665D] mt-0.5">
              Enforce server-authoritative return eligibility windows and permitted remedies.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#292923] mb-1">Return eligibility window (days)</label>
            <input
              type="number"
              value={windowDays}
              onChange={(e) => setWindowDays(e.target.value)}
              className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
              required
            />
            <span className="text-[11px] text-[#68665D] mt-0.5 block">
              Elapsed days from order fulfillment where self-service returns remain allowed.
            </span>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#E7E3D8]">
            <label className="block text-xs font-medium text-[#292923]">Permitted resolution methods</label>
            <label className="flex items-center gap-2 text-[#292923]">
              <input
                type="checkbox"
                checked={allowRefundOriginal}
                onChange={(e) => setAllowRefundOriginal(e.target.checked)}
              />
              <span>Refund to original payment method</span>
            </label>
            <label className="flex items-center gap-2 text-[#292923]">
              <input
                type="checkbox"
                checked={allowStoreCredit}
                onChange={(e) => setAllowStoreCredit(e.target.checked)}
              />
              <span>Store credit (Purse instrument)</span>
            </label>
            <label className="flex items-center gap-2 text-[#292923]">
              <input
                type="checkbox"
                checked={allowExchange}
                onChange={(e) => setAllowExchange(e.target.checked)}
              />
              <span>Direct product exchange</span>
            </label>
          </div>

          <div className="flex justify-end pt-3 border-t border-[#E7E3D8]">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save policy"}
            </button>
          </div>
        </form>
      )}

      {/* Tab: Reasons Breakdown */}
      {activeTab === "reasons" && (
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
          {Object.keys(analytics.reasonsBreakdown).length === 0 ? (
            <div className="p-8 text-center text-xs text-[#68665D]">No return lines recorded yet.</div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                  <th className="py-2.5 px-4 font-medium">Reported return reason</th>
                  <th className="py-2.5 px-4 font-medium text-right">Item count</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E3D8]">
                {Object.entries(analytics.reasonsBreakdown).map(([reason, count]) => (
                  <tr key={reason} className="hover:bg-[#F7F5EE]/40 transition-colors">
                    <td className="py-3 px-4 font-medium capitalize text-[#292923]">
                      {reason.replace(/_/g, " ")}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-[#292923]">
                      {count} items
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
