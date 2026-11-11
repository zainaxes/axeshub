"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MessageSquare, Trash2, X } from "lucide-react";
import { updateReturnStatus, deleteReturnRequest } from "./actions";
import type { OrderReturn, ReturnStatus, ReturnRequestType } from "@/lib/types";
import { confirmDialog } from "@/components/ui/feedback";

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
    const ok = await confirmDialog({
      title: "Delete return request",
      message: "Are you sure you want to delete this return request?",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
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
          <h1 className="text-xl font-semibold tracking-tight text-[#000000]">
            Returns &amp; exchanges portal
          </h1>
          <p className="text-xs text-[#1f1c24] mt-0.5">
            Self-serve customer return requests, exchange claims, store credit management, and direct WhatsApp resolutions.
          </p>
        </div>
      </div>

      {/* Metrics strip */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-4">
          <div className="text-xs font-medium text-[#1f1c24]">Pending claims</div>
          <div className="text-lg font-semibold font-mono text-[#b45309] mt-1 tabular-nums">{pendingCount} requests</div>
        </div>
        <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-4">
          <div className="text-xs font-medium text-[#1f1c24]">Approved in transit</div>
          <div className="text-lg font-semibold font-mono text-[#000000] mt-1 tabular-nums">{approvedCount} claims</div>
        </div>
        <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-4">
          <div className="text-xs font-medium text-[#1f1c24]">Completed / settled</div>
          <div className="text-lg font-semibold font-mono text-[#1e3f20] mt-1 tabular-nums">{completedCount} settled</div>
        </div>
        <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-4">
          <div className="text-xs font-medium text-[#1f1c24]">Total claims recorded</div>
          <div className="text-lg font-semibold font-mono text-[#000000] mt-1 tabular-nums">{returns.length} total</div>
        </div>
      </div>

      {/* Filters strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#a59cb0] pb-3">
        {/* Status filter tabs */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {["all", "pending", "approved", "completed", "rejected"].map((st) => (
            <button
              key={st}
              onClick={() => handleFilter(st, undefined)}
              className={`h-8 px-3 text-xs font-medium rounded-lg capitalize transition-colors ${
                currentStatus === st
                  ? "bg-[#000000] text-[#e1dde7]"
                  : "bg-[#d6d1dc] text-[#1f1c24] hover:text-[#000000] hover:bg-[#bbb4c4] border border-[#968da3]"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {/* Request type filter */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-[#1f1c24]">Type</span>
          <select
            value={currentType}
            onChange={(e) => handleFilter(undefined, e.target.value)}
            className="h-8 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-2.5 text-xs text-[#000000] focus:border-[#000000] focus:outline-none"
          >
            <option value="all">All types</option>
            <option value="refund">Refund</option>
            <option value="exchange">Exchange</option>
            <option value="store_credit">Store credit</option>
          </select>
        </div>
      </div>

      {/* Returns table */}
      <div className="overflow-hidden rounded-xl border border-[#a59cb0] bg-[#d6d1dc]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#a59cb0] bg-[#c8c2cf] text-[#1f1c24]">
              <tr>
                <th className="px-4 py-3 font-medium">Order &amp; date</th>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Type &amp; reason</th>
                <th className="px-4 py-3 font-medium">Claimed items</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#a59cb0] text-[#000000]">
              {returns.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[#1f1c24]">
                    No return or exchange claims found.
                  </td>
                </tr>
              ) : (
                returns.map((ret) => (
                  <tr key={ret.id} className="hover:bg-[#c8c2cf]/70 transition-colors">
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-mono font-medium text-[#000000] tabular-nums">#{ret.order_code}</div>
                      <div className="text-[11px] text-[#3d3745] mt-0.5 tabular-nums">
                        {new Date(ret.created_at).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-medium text-[#000000]">{ret.customer_name}</div>
                      <div className="text-[11px] text-[#3d3745] font-mono tabular-nums mt-0.5">{ret.customer_phone}</div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-medium capitalize border ${
                            ret.request_type === "exchange"
                              ? "bg-[#bbb4c4] text-[#000000] border-[#968da3]"
                              : ret.request_type === "refund"
                              ? "bg-[#dfc5cc] text-[#7f1d1d] border-[#b98390]"
                              : "bg-[#c1d3c1] text-[#1e3f20] border-[#87a987]"
                          }`}
                        >
                          {ret.request_type.replace("_", " ")}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#1f1c24] mt-1 font-medium">
                        {reasonLabels[ret.reason] || ret.reason}
                      </div>
                      {ret.exchange_item_name && (
                        <div className="text-[11px] text-[#000000] mt-1 bg-[#bbb4c4] px-2 py-1 rounded-md border border-[#a59cb0]">
                          Wanted: <span className="font-medium">{ret.exchange_item_name}</span>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top max-w-[240px]">
                      {Array.isArray(ret.items_json) && ret.items_json.length > 0 ? (
                        <div className="space-y-1">
                          {ret.items_json.map((item, idx) => (
                            <div key={idx} className="text-[11px] text-[#000000]">
                              <span className="font-mono font-medium tabular-nums">{item.quantity}x</span>{" "}
                              <span>{item.product_name}</span>
                              {item.variant_name && (
                                <span className="text-[#3d3745]"> ({item.variant_name})</span>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[#3d3745]">Whole order claimed</span>
                      )}
                      {ret.customer_notes && (
                        <div className="mt-1.5 text-[11px] text-[#1f1c24] bg-[#c8c2cf] p-2 rounded-md border border-[#a59cb0]">
                          &ldquo;{ret.customer_notes}&rdquo;
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium capitalize border ${
                          ret.status === "approved"
                              ? "bg-[#bbb4c4] text-[#000000] border-[#968da3]"
                            : ret.status === "rejected"
                            ? "bg-[#dfc5cc] text-[#7f1d1d] border-[#b98390]"
                            : ret.status === "completed"
                            ? "bg-[#c1d3c1] text-[#1e3f20] border-[#87a987]"
                            : "bg-[#c1d3c1] text-[#1e3f20] border-[#87a987]"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            ret.status === "completed"
                              ? "bg-[#1e3f20]"
                              : ret.status === "rejected"
                              ? "bg-[#b91c1c]"
                              : ret.status === "approved"
                              ? "bg-[#000000]"
                              : "bg-[#87a987]"
                          }`}
                        />
                        {ret.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 align-top text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* WhatsApp resolution */}
                        <a
                          href={getWhatsAppReturnUrl(ret)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md bg-[#000000] px-2.5 py-1 text-[11px] font-medium text-[#e1dde7] hover:bg-[#1d1a22] transition-colors"
                          title="Open WhatsApp chat with prefilled return context"
                        >
                          <MessageSquare className="w-3 h-3" strokeWidth={1.5} />
                          WhatsApp
                        </a>

                        {/* Status quick action buttons */}
                        {ret.status === "pending" && (
                          <>
                            <button
                              onClick={() => handleStatusChange(ret.id, "approved")}
                              className="rounded-md border border-[#968da3] bg-[#bbb4c4] px-2 py-1 text-[11px] font-medium text-[#000000] hover:bg-[#bbb4c4] transition-colors"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => handleStatusChange(ret.id, "rejected")}
                              className="rounded-md border border-[#b98390] bg-[#dfc5cc] px-2 py-1 text-[11px] font-medium text-[#7f1d1d] hover:bg-[#fee2e2] transition-colors"
                            >
                              Reject
                            </button>
                          </>
                        )}

                        {ret.status === "approved" && (
                          <button
                            onClick={() => handleStatusChange(ret.id, "completed")}
                            className="rounded-md border border-[#87a987] bg-[#c1d3c1] px-2 py-1 text-[11px] font-medium text-[#1e3f20] hover:bg-[#e1f1e7] transition-colors"
                          >
                            Mark completed
                          </button>
                        )}

                        <button
                          onClick={() => {
                            setSelectedReturn(ret);
                            setMerchantNotes(ret.merchant_notes || "");
                          }}
                              className="rounded-md border border-[#968da3] bg-[#bbb4c4] px-2 py-1 text-[11px] font-medium text-[#000000] hover:bg-[#bbb4c4] transition-colors"
                        >
                          Notes
                        </button>

                        <button
                          onClick={() => handleDelete(ret.id)}
                          className="rounded-md border border-[#a59cb0] bg-[#d6d1dc] p-1.5 text-[#3d3745] hover:text-[#7f1d1d] hover:bg-[#dfc5cc] hover:border-[#b98390] transition-colors"
                          title="Delete return record"
                          aria-label="Delete return record"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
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

      {/* Notes / resolution modal */}
      {selectedReturn && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/50 p-4"
          onClick={() => setSelectedReturn(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#a59cb0] pb-3">
              <h3 className="text-sm font-semibold text-[#000000] tabular-nums">
                Return notes — Order #{selectedReturn.order_code}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedReturn(null)}
                aria-label="Close modal"
                className="text-[#1f1c24] hover:text-[#000000] p-1 rounded-md hover:bg-[#bbb4c4] transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleSaveNotes} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#000000] mb-1.5">
                  Merchant internal notes / inspection result
                </label>
                <textarea
                  value={merchantNotes}
                  onChange={(e) => setMerchantNotes(e.target.value)}
                  placeholder="e.g. Received package back, item verified unworn, dispatched exchange parcel via Trax."
                  rows={4}
                  className="w-full rounded-lg border border-[#968da3] bg-[#d6d1dc] p-3 text-xs text-[#000000] placeholder:text-[#3d3745] focus:border-[#000000] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#a59cb0]">
                <button
                  type="button"
                  onClick={() => setSelectedReturn(null)}
                  className="h-8 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3 text-xs font-medium text-[#000000] hover:bg-[#bbb4c4] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="h-8 rounded-lg bg-[#000000] px-4 text-xs font-medium text-[#e1dde7] hover:bg-[#1d1a22] disabled:opacity-50 transition-colors"
                >
                  {loading ? "Saving..." : "Save notes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
