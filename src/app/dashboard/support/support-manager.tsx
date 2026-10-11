"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updateTicketStatus, deleteSupportTicket } from "./actions";
import type { SupportTicket, TicketStatus } from "@/lib/types";

interface SupportManagerProps {
  tickets: SupportTicket[];
  currentStatus: string;
  currentPriority: string;
  storeName: string;
}

export function SupportManager({ tickets, currentStatus, currentPriority, storeName }: SupportManagerProps) {
  const router = useRouter();
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [merchantNotes, setMerchantNotes] = useState("");
  const [loading, setLoading] = useState(false);

  function cleanPhone(phone: string) {
    let p = phone.replace(/[^0-9]/g, "");
    if (p.startsWith("0")) p = "92" + p.slice(1);
    return p;
  }

  function getWhatsAppSupportUrl(t: SupportTicket) {
    const phone = cleanPhone(t.customer_phone);
    const msg = `Hi ${t.customer_name}! This is ${storeName} Support regarding your ticket #${t.ticket_number} ("${t.subject}"). How can we assist you today?`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  }

  async function handleStatusChange(id: string, status: TicketStatus) {
    await updateTicketStatus(id, status);
    router.refresh();
  }

  async function handleSaveNotes(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTicket) return;
    setLoading(true);
    await updateTicketStatus(selectedTicket.id, selectedTicket.status, merchantNotes);
    setLoading(false);
    setSelectedTicket(null);
    router.refresh();
  }

  async function handleDelete(id: string) {
    if (!confirm("Are you sure you want to delete this support ticket?")) return;
    await deleteSupportTicket(id);
    router.refresh();
  }

  function handleFilter(status: string) {
    const params = new URLSearchParams();
    if (status !== "all") params.set("status", status);
    router.push(`/dashboard/support?${params.toString()}`);
  }

  const openCount = tickets.filter((t) => t.status === "open").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#111111]">Customer Support &amp; Inquiries</h1>
          <p className="text-xs text-[#55554e]">
            Unified inbox for order questions, shipping inquiries, and 1-click WhatsApp customer support.
          </p>
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#e2e2d9] bg-[#fbfbfa] p-3.5">
          <div className="text-[11px] font-semibold text-[#55554e] uppercase tracking-wider">Open Inquiries</div>
          <div className="text-lg font-bold text-amber-700 mt-0.5">{openCount} Pending</div>
        </div>
        <div className="rounded-xl border border-[#e2e2d9] bg-[#fbfbfa] p-3.5">
          <div className="text-[11px] font-semibold text-[#55554e] uppercase tracking-wider">Total Received</div>
          <div className="text-lg font-bold text-[#111111] mt-0.5">{tickets.length} Tickets</div>
        </div>
        <div className="rounded-xl border border-[#e2e2d9] bg-[#fbfbfa] p-3.5">
          <div className="text-[11px] font-semibold text-[#55554e] uppercase tracking-wider">Resolution Channel</div>
          <div className="text-lg font-bold text-[#111111] mt-0.5">1-Click WhatsApp Direct</div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 border-b border-[#e2e2d9] pb-3">
        {["all", "open", "in_progress", "resolved", "closed"].map((st) => (
          <button
            key={st}
            onClick={() => handleFilter(st)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg capitalize transition-colors ${
              currentStatus === st
                ? "bg-[#111111] text-white"
                : "bg-white text-[#55554e] hover:bg-[#f1f1eb] border border-[#d8d8cc]"
            }`}
          >
            {st.replace("_", " ")}
          </button>
        ))}
      </div>

      {/* Tickets Table */}
      <div className="rounded-xl border border-[#e2e2d9] bg-white overflow-hidden shadow-2xs">
        {tickets.length === 0 ? (
          <div className="p-8 text-center">
            <h3 className="text-sm font-semibold text-[#111111]">No support tickets found</h3>
            <p className="text-xs text-[#55554e] mt-1">
              Customer inquiries submitted via your website contact form or order tracking portal will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#e2e2d9] bg-[#f8f8f6] text-[#55554e] font-semibold">
                  <th className="py-2.5 px-4">Ticket</th>
                  <th className="py-2.5 px-4">Customer</th>
                  <th className="py-2.5 px-4">Subject &amp; Message</th>
                  <th className="py-2.5 px-4">Priority</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e2d9]">
                {tickets.map((t) => (
                  <tr key={t.id} className="hover:bg-[#fafaf7] transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-[#111111]">
                      #{t.ticket_number}
                      {t.order_code && (
                        <div className="text-[10px] text-[#666660] font-normal">
                          Order: {t.order_code}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#111111]">{t.customer_name}</div>
                      <div className="text-[11px] text-[#55554e] font-mono">{t.customer_phone}</div>
                    </td>
                    <td className="py-3 px-4 max-w-sm">
                      <div className="font-semibold text-[#111111]">{t.subject}</div>
                      <div className="text-[11px] text-[#55554e] line-clamp-2">{t.message}</div>
                      {t.merchant_notes && (
                        <div className="mt-1 text-[10px] bg-[#f1f1eb] p-1 rounded text-[#333330]">
                          Note: {t.merchant_notes}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold capitalize ${
                          t.priority === "urgent"
                            ? "bg-red-50 text-red-800 border border-red-200"
                            : t.priority === "low"
                            ? "bg-gray-100 text-gray-700"
                            : "bg-blue-50 text-blue-800 border border-blue-200"
                        }`}
                      >
                        {t.priority}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={t.status}
                        onChange={(e) => handleStatusChange(t.id, e.target.value as TicketStatus)}
                        className="rounded-md border border-[#d8d8cc] bg-white px-2 py-1 text-xs text-[#111111] font-medium outline-none capitalize"
                      >
                        <option value="open">Open</option>
                        <option value="in_progress">In Progress</option>
                        <option value="resolved">Resolved</option>
                        <option value="closed">Closed</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                      <a
                        href={getWhatsAppSupportUrl(t)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded bg-[#e9e9e0] px-2.5 py-1 text-[11px] font-semibold text-[#111111] border border-[#d6d6cb] hover:bg-[#deded4] transition-colors"
                      >
                        WhatsApp
                      </a>
                      <button
                        onClick={() => {
                          setSelectedTicket(t);
                          setMerchantNotes(t.merchant_notes || "");
                        }}
                        className="rounded border border-[#d8d8cc] bg-white px-2 py-1 text-[11px] font-semibold text-[#111111] hover:bg-[#f1f1eb]"
                      >
                        Notes
                      </button>
                      <button
                        onClick={() => handleDelete(t.id)}
                        className="text-[#888880] hover:text-red-700 p-1"
                        title="Delete ticket"
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Notes Modal */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-xl border border-[#d8d8cc] bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#e2e2d9] pb-3">
              <h3 className="text-sm font-bold text-[#111111]">Internal Staff Notes</h3>
              <button onClick={() => setSelectedTicket(null)} className="text-[#666660] hover:text-[#111111]">
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveNotes} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#111111] mb-1">
                  Ticket #{selectedTicket.ticket_number} Notes
                </label>
                <textarea
                  rows={4}
                  value={merchantNotes}
                  onChange={(e) => setMerchantNotes(e.target.value)}
                  placeholder="Record internal customer history or return authorization details..."
                  className="w-full rounded-lg border border-[#d8d8cc] p-3 text-xs focus:border-[#111111] outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#e2e2d9] pt-3">
                <button
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  className="rounded-lg border border-[#d8d8cc] bg-white px-3 py-1.5 text-xs font-semibold text-[#111111]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-lg bg-[#111111] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#222222] transition-colors"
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
