"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updateReturnStatus, deleteReturnRequest } from "./actions";
import type { OrderReturn, ReturnStatus, ReturnRequestType } from "@/lib/types";

interface ReturnManagerProps {
  returns: OrderReturn[];
  currentStatus: string;
  currentType: string;
  storeName: string;
  storeSlug: string;
}

export function ReturnManager({
  returns,
  currentStatus,
  currentType,
  storeName,
  storeSlug,
}: ReturnManagerProps) {
  const router = useRouter();
  const [selectedReturn, setSelectedReturn] = useState<OrderReturn | null>(null);
  const [merchantNotes, setMerchantNotes] = useState("");
  const [loading, setLoading] = useState(false);

  function cleanPhone(phone: string) {
    let p = phone.replace(/[^0-9]/g, "");
    if (p.startsWith("0")) p = "92" + p.slice(1);
    return p;
  }

  function getWhatsAppReturnUrl(r: OrderReturn) {
    const phone = cleanPhone(r.customer_phone);
    const msg = `Hi ${r.customer_name}! This is ${storeName} regarding your ${r.request_type} request for Order #${r.order_code}. We are reviewing your claim and would like to help resolve this for you.`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  }

  async function handleStatusChange(id: string, status: ReturnStatus) {
    await updateReturnStatus(id, status);
    router.refresh();
  }

  async function handleSaveNotes(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedReturn) return;
    setLoading(true);
    await updateReturnStatus(selectedReturn.id, selectedReturn.status, merchantNotes);
    setLoading(false);
    setSelectedReturn(null);
    router.refresh();
  }

  async function handleDelete(id: string) {
    if (!confirm("Are you sure you want to delete this return request?")) return;
    await deleteReturnRequest(id);
    router.refresh();
  }

  function handleFilter(status?: string, type?: string) {
    const params = new URLSearchParams();
    const s = status !== undefined ? status : currentStatus;
    const t = type !== undefined ? type : currentType;
    if (s && s !== "all") params.set("status", s);
    if (t && t !== "all") params.set("type", t);
    router.push(`/dashboard/returns?${params.toString()}`);
  }

  const pendingCount = returns.filter((r) => r.status === "pending").length;
  const approvedCount = returns.filter((r) => r.status === "approved").length;
  const completedCount = returns.filter((r) => r.status === "completed").length;

  const reasonLabels: Record<string, string> = {
    defective_or_damaged: "Defective or Damaged",
    wrong_item_received: "Wrong Item Received",
    size_fit_issue: "Size or Fit Issue",
    not_as_described: "Not As Described",
    changed_mind: "Changed Mind",
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#111111]">
            Returns &amp; Exchanges Portal
          </h1>
          <p className="text-xs text-[#55554e]">
            Self-serve customer return requests, exchange claims, store credit management, and 1-click WhatsApp resolutions.
          </p>
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[#e2e2d9] bg-[#fbfbfa] p-3.5">
          <div className="text-[11px] font-semibold text-[#55554e] uppercase tracking-wider">
            Pending Claims
          </div>
          <div className="text-lg font-bold text-amber-700 mt-0.5">{pendingCount} Requests</div>
        </div>
        <div className="rounded-xl border border-[#e2e2d9] bg-[#fbfbfa] p-3.5">
          <div className="text-[11px] font-semibold text-[#55554e] uppercase tracking-wider">
            Approved in Transit
          </div>
          <div className="text-lg font-bold text-blue-700 mt-0.5">{approvedCount} Claims</div>
        </div>
        <div className="rounded-xl border border-[#e2e2d9] bg-[#fbfbfa] p-3.5">
          <div className="text-[11px] font-semibold text-[#55554e] uppercase tracking-wider">
            Completed / Settled
          </div>
          <div className="text-lg font-bold text-[#111111] mt-0.5">{completedCount} Settled</div>
        </div>
        <div className="rounded-xl border border-[#e2e2d9] bg-[#fbfbfa] p-3.5">
          <div className="text-[11px] font-semibold text-[#55554e] uppercase tracking-wider">
            Total Claims Recorded
          </div>
          <div className="text-lg font-bold text-[#111111] mt-0.5">{returns.length} Total</div>
        </div>
      </div>

      {/* Filters Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e2e2d9] pb-3">
        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {["all", "pending", "approved", "completed", "rejected"].map((st) => (
            <button
              key={st}
              onClick={() => handleFilter(st, undefined)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg capitalize transition-colors ${
                currentStatus === st
                  ? "bg-[#111111] text-white"
                  : "bg-white text-[#55554e] hover:bg-[#f1f1eb] border border-[#d8d8cc]"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {/* Request Type Filter */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-[#55554e]">Type:</span>
          <select
            value={currentType}
            onChange={(e) => handleFilter(undefined, e.target.value)}
            className="rounded-lg border border-[#d8d8cc] bg-white px-2.5 py-1 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
          >
            <option value="all">All Types</option>
            <option value="refund">Refund</option>
            <option value="exchange">Exchange</option>
            <option value="store_credit">Store Credit</option>
          </select>
        </div>
      </div>

      {/* Returns Table */}
      <div className="overflow-hidden rounded-xl border border-[#e2e2d9] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#e2e2d9] bg-[#f7f7f4] text-[#55554e]">
              <tr>
                <th className="px-4 py-3 font-semibold">Order &amp; Date</th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Type &amp; Reason</th>
                <th className="px-4 py-3 font-semibold">Claimed Items</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2e2d9] text-[#111111]">
              {returns.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#777770]">
                    No return or exchange claims found.
                  </td>
                </tr>
              ) : (
                returns.map((ret) => (
                  <tr key={ret.id} className="hover:bg-[#fafaf8] transition-colors">
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-semibold text-[#111111]">#{ret.order_code}</div>
                      <div className="text-[11px] text-[#777770]">
                        {new Date(ret.created_at).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-medium">{ret.customer_name}</div>
                      <div className="text-[11px] text-[#55554e] font-mono">{ret.customer_phone}</div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            ret.request_type === "exchange"
                              ? "bg-purple-100 text-purple-800"
                              : ret.request_type === "refund"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-blue-100 text-blue-800"
                          }`}
                        >
                          {ret.request_type.replace("_", " ")}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#55554e] mt-1 font-medium">
                        {reasonLabels[ret.reason] || ret.reason}
                      </div>
                      {ret.exchange_item_name && (
                        <div className="text-[10px] text-purple-900 mt-0.5 bg-purple-50 p-1 rounded border border-purple-200">
                          Wanted: <span className="font-semibold">{ret.exchange_item_name}</span>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top max-w-[240px]">
                      {Array.isArray(ret.items_json) && ret.items_json.length > 0 ? (
                        <div className="space-y-1">
                          {ret.items_json.map((item, idx) => (
                            <div key={idx} className="text-[11px]">
                              <span className="font-semibold">{item.quantity}x</span>{" "}
                              <span>{item.product_name}</span>
                              {item.variant_name && (
                                <span className="text-[#777770]"> ({item.variant_name})</span>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[#777770]">Whole order claimed</span>
                      )}
                      {ret.customer_notes && (
                        <div className="mt-1 text-[10px] text-[#55554e] italic bg-[#f7f7f4] p-1.5 rounded border border-[#e2e2d9]">
                          &quot;{ret.customer_notes}&quot;
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <span
                        className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          ret.status === "approved"
                            ? "bg-[#e9e9e0] text-[#111111] border border-[#d6d6cb]"
                            : ret.status === "rejected"
                            ? "bg-rose-100 text-rose-800"
                            : ret.status === "completed"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {ret.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 align-top text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* 1-click WhatsApp Resolution */}
                        <a
                          href={getWhatsAppReturnUrl(ret)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded bg-[#111111] border border-neutral-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#222222] transition-colors"
                          title="Open WhatsApp chat with prefilled return context"
                        >
                          WhatsApp
                        </a>

                        {/* Status Quick Action Buttons */}
                        {ret.status === "pending" && (
                          <>
                            <button
                              onClick={() => handleStatusChange(ret.id, "approved")}
                              className="rounded border border-[#d6d6cb] bg-[#e9e9e0] px-2 py-1 text-[11px] font-medium text-[#111111] hover:bg-[#deded5]"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => handleStatusChange(ret.id, "rejected")}
                              className="rounded border border-rose-300 bg-rose-50 px-2 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-100"
                            >
                              Reject
                            </button>
                          </>
                        )}

                        {ret.status === "approved" && (
                          <button
                            onClick={() => handleStatusChange(ret.id, "completed")}
                            className="rounded border border-blue-300 bg-blue-50 px-2 py-1 text-[11px] font-medium text-blue-700 hover:bg-blue-100"
                          >
                            Mark Completed
                          </button>
                        )}

                        <button
                          onClick={() => {
                            setSelectedReturn(ret);
                            setMerchantNotes(ret.merchant_notes || "");
                          }}
                          className="rounded border border-[#d8d8cc] bg-white px-2 py-1 text-[11px] font-medium text-[#111111] hover:bg-[#f1f1eb]"
                        >
                          Notes
                        </button>

                        <button
                          onClick={() => handleDelete(ret.id)}
                          className="rounded border border-rose-200 bg-white px-1.5 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50"
                          title="Delete return record"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Notes / Resolution Modal */}
      {selectedReturn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#e2e2d9] bg-white p-5 shadow-lg space-y-4">
            <div className="flex items-center justify-between border-b border-[#e2e2d9] pb-3">
              <h3 className="text-sm font-bold text-[#111111]">
                Return Notes - Order #{selectedReturn.order_code}
              </h3>
              <button
                onClick={() => setSelectedReturn(null)}
                className="text-xs text-[#777770] hover:text-[#111111]"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSaveNotes} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#111111] mb-1">
                  Merchant Internal Notes / Inspection Result
                </label>
                <textarea
                  value={merchantNotes}
                  onChange={(e) => setMerchantNotes(e.target.value)}
                  placeholder="e.g. Received package back, item verified unworn, dispatched exchange parcel via Trax."
                  rows={4}
                  className="w-full rounded-lg border border-[#d8d8cc] bg-white p-2.5 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e2e2d9]">
                <button
                  type="button"
                  onClick={() => setSelectedReturn(null)}
                  className="rounded-lg border border-[#d8d8cc] bg-white px-3 py-1.5 text-xs font-medium text-[#55554e] hover:bg-[#f1f1eb]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-lg bg-[#111111] px-4 py-1.5 text-xs font-semibold text-white hover:bg-black disabled:opacity-50"
                >
                  {loading ? "Saving..." : "Save Notes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
