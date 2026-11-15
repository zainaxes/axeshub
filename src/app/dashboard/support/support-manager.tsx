"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MessageSquare, Trash2, X, HelpCircle, ExternalLink } from "lucide-react";
import { HoverLottieIcon } from "@/components/common/HoverLottieIcon";
import { updateTicketStatus, deleteSupportTicket } from "./actions";
import type { SupportTicket, TicketStatus } from "@/lib/types";
import { confirmDialog } from "@/components/ui/feedback";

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
    const ok = await confirmDialog({
      title: "Delete support ticket",
      message: "Are you sure you want to delete this support ticket?",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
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
          <h1 className="text-xl font-semibold tracking-tight text-[#000000]">Customer support &amp; inquiries</h1>
          <p className="text-xs text-[#1f1c24] mt-0.5">
            Unified inbox for order questions, shipping inquiries, and direct WhatsApp customer support.
          </p>
        </div>

        {/* Merchant Help / Support Action */}
        <a
          href="https://wa.me/923000000000?text=Hello%20Zainaxes%20Support%2C%20I%20need%20assistance%20with%20my%20store"
          target="_blank"
          rel="noopener noreferrer"
          className="group inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl border border-black/15 bg-[#d6d1dc] hover:bg-[#c8c2cf] text-[#000000] text-xs font-medium transition-colors shadow-2xs"
          title="Contact Zainaxes Platform Support"
        >
          <HoverLottieIcon
            animationPath="/animations/support-chat.json"
            size={22}
            loopOnHover
          />
          <div className="text-left">
            <div className="font-medium text-[#000000]">Need platform support?</div>
            <div className="text-[10px] text-[#3d3745]">Chat with Zainaxes team</div>
          </div>
          <ExternalLink className="w-3.5 h-3.5 text-[#3d3745] group-hover:text-[#000000] ml-1" />
        </a>
      </div>

      {/* Metrics strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-4">
          <div className="text-xs font-medium text-[#1f1c24]">Open inquiries</div>
          <div className="text-xl font-semibold font-mono text-[#b45309] mt-1 tabular-nums">{openCount} pending</div>
        </div>
        <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-4">
          <div className="text-xs font-medium text-[#1f1c24]">Total received</div>
          <div className="text-xl font-semibold font-mono text-[#000000] mt-1 tabular-nums">{tickets.length} tickets</div>
        </div>
        <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-4">
          <div className="text-xs font-medium text-[#1f1c24]">Resolution channel</div>
          <div className="text-base font-medium text-[#000000] mt-1.5">Direct WhatsApp dispatch</div>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-1.5 border-b border-[#a59cb0] pb-3 flex-wrap">
        {["all", "open", "in_progress", "resolved", "closed"].map((st) => (
          <button
            key={st}
            onClick={() => handleFilter(st)}
            className={`h-8 px-3 text-xs font-medium rounded-lg capitalize transition-colors ${
              currentStatus === st
                ? "bg-[#1e3f20] text-[#e1dde7]"
                : "bg-[#d6d1dc] text-[#1f1c24] hover:text-[#000000] hover:bg-[#bbb4c4] border border-[#968da3]"
            }`}
          >
            {st.replace("_", " ")}
          </button>
        ))}
      </div>

      {/* Tickets table */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] overflow-hidden">
        {tickets.length === 0 ? (
          <div className="p-10 text-center">
            <h2 className="text-sm font-semibold text-[#000000]">No support tickets found</h2>
            <p className="text-xs text-[#1f1c24] mt-1.5 max-w-sm mx-auto leading-relaxed">
              Customer inquiries submitted via your website contact form or order tracking portal appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#a59cb0] bg-[#c8c2cf] text-[#1f1c24] font-medium">
                  <th className="py-3 px-4">Ticket</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Subject &amp; message</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#a59cb0]">
                {tickets.map((t) => (
                  <tr key={t.id} className="hover:bg-[#c8c2cf]/70 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-medium text-[#000000] tabular-nums">
                      #{t.ticket_number}
                      {t.order_code && (
                        <div className="text-[11px] text-[#3d3745] font-normal mt-0.5">
                          Order {t.order_code}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-[#000000]">{t.customer_name}</div>
                      <div className="text-[11px] text-[#3d3745] font-mono tabular-nums mt-0.5">{t.customer_phone}</div>
                    </td>
                    <td className="py-3.5 px-4 max-w-sm">
                      <div className="font-medium text-[#000000]">{t.subject}</div>
                      <div className="text-[11px] text-[#1f1c24] line-clamp-2 mt-0.5">{t.message}</div>
                      {t.merchant_notes && (
                        <div className="mt-1.5 text-[11px] bg-[#c8c2cf] border border-[#a59cb0] p-1.5 rounded-md text-[#000000]">
                          Note: {t.merchant_notes}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium capitalize border ${
                          t.priority === "urgent"
                            ? "bg-[#dfc5cc] text-[#7f1d1d] border-[#b98390]"
                            : t.priority === "low"
                            ? "bg-[#dfc5cc] text-[#7f1d1d] border-[#b98390]"
                            : "bg-[#c8c2cf] text-[#000000] border-[#968da3]"
                        }`}
                      >
                        {t.priority}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        value={t.status}
                        onChange={(e) => handleStatusChange(t.id, e.target.value as TicketStatus)}
                        className="h-7 rounded-md border border-[#968da3] bg-[#d6d1dc] px-2 text-xs text-[#000000] font-medium outline-none capitalize focus:border-[#000000]"
                      >
                        <option value="open">Open</option>
                        <option value="in_progress">In progress</option>
                        <option value="resolved">Resolved</option>
                        <option value="closed">Closed</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <a
                          href={getWhatsAppSupportUrl(t)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md bg-[#1e3f20] px-2.5 py-1 text-[11px] font-medium text-[#e1dde7] hover:bg-[#142c16] transition-colors"
                        >
                          <MessageSquare className="w-3 h-3" strokeWidth={1.5} />
                          WhatsApp
                        </a>
                        <button
                          onClick={() => {
                            setSelectedTicket(t);
                            setMerchantNotes(t.merchant_notes || "");
                          }}
                          className="rounded-md border border-[#968da3] bg-[#d6d1dc] px-2 py-1 text-[11px] font-medium text-[#000000] hover:bg-[#bbb4c4] transition-colors"
                        >
                          Notes
                        </button>
                        <button
                          onClick={() => handleDelete(t.id)}
                          className="text-[#3d3745] hover:text-[#7f1d1d] hover:bg-[#dfc5cc] p-1.5 rounded-md transition-colors"
                          title="Delete ticket"
                          aria-label="Delete ticket"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Notes modal */}
      {selectedTicket && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/50 p-4"
          onClick={() => setSelectedTicket(null)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#a59cb0] pb-3">
              <h3 className="text-sm font-semibold text-[#000000]">Internal staff notes</h3>
              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                aria-label="Close modal"
                className="text-[#1f1c24] hover:text-[#000000] p-1 rounded-md hover:bg-[#bbb4c4] transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleSaveNotes} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-[#000000] mb-1.5 tabular-nums">
                  Ticket #{selectedTicket.ticket_number} notes
                </label>
                <textarea
                  rows={4}
                  value={merchantNotes}
                  onChange={(e) => setMerchantNotes(e.target.value)}
                  placeholder="Record internal customer history or return authorization details..."
                  className="w-full rounded-lg border border-[#968da3] bg-[#d6d1dc] p-3 text-xs text-[#000000] placeholder:text-[#3d3745] focus:border-[#000000] outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#a59cb0] pt-3">
                <button
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  className="h-8 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3 text-xs font-medium text-[#000000] hover:bg-[#bbb4c4] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="h-8 rounded-lg bg-[#1e3f20] px-4 text-xs font-medium text-[#e1dde7] hover:bg-[#142c16] disabled:opacity-50 transition-colors"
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
