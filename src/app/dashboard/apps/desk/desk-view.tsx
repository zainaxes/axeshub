"use client";

import React, { useState } from "react";
import Link from "next/link";
import { SupportTicket, TicketMessage, TicketEvent, DeskCannedReply } from "@/lib/apps/desk/service";
import {
  createDeskTicketAction,
  getDeskTicketDetailsAction,
  addDeskMessageAction,
  updateDeskTicketStatusAction,
  updateDeskTicketPriorityAction,
  createDeskCannedReplyAction,
} from "./actions";

interface DeskViewProps {
  storeId: string;
  initialTickets: SupportTicket[];
  initialCannedReplies: DeskCannedReply[];
}

export function DeskView({ storeId, initialTickets, initialCannedReplies }: DeskViewProps) {
  const [tickets, setTickets] = useState<SupportTicket[]>(initialTickets);
  const [cannedReplies, setCannedReplies] = useState<DeskCannedReply[]>(initialCannedReplies);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(
    tickets.length > 0 ? tickets[0].id : null
  );

  const [activeTab, setActiveTab] = useState<"open" | "pending" | "resolved" | "closed" | "all">("open");
  const [searchQuery, setSearchQuery] = useState("");

  // Active ticket details
  const [ticketMessages, setTicketMessages] = useState<TicketMessage[]>([]);
  const [ticketEvents, setTicketEvents] = useState<TicketEvent[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Composer
  const [replyBody, setReplyBody] = useState("");
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);

  // New ticket modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");
  const [newSubject, setNewSubject] = useState("");
  const [newMsg, setNewMsg] = useState("");
  const [newPriority, setNewPriority] = useState<"low" | "normal" | "high" | "urgent">("normal");

  // Load ticket details when selected
  React.useEffect(() => {
    if (!selectedTicketId) {
      setTicketMessages([]);
      setTicketEvents([]);
      return;
    }

    let isMounted = true;
    setLoadingDetails(true);
    getDeskTicketDetailsAction(storeId, selectedTicketId).then((res) => {
      if (!isMounted) return;
      setLoadingDetails(false);
      if (res.success) {
        setTicketMessages(res.messages || []);
        setTicketEvents(res.events || []);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [storeId, selectedTicketId]);

  const activeTicket = tickets.find((t) => t.id === selectedTicketId);

  // Filtered tickets
  const filteredTickets = tickets.filter((t) => {
    const matchesTab = activeTab === "all" || t.status === activeTab;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      t.ticket_number.toLowerCase().includes(q) ||
      t.subject.toLowerCase().includes(q) ||
      t.customer_email.toLowerCase().includes(q);
    return matchesTab && matchesSearch;
  });

  const handleSendReply = async () => {
    if (!selectedTicketId || !replyBody.trim()) return;
    setSendingReply(true);

    const res = await addDeskMessageAction({
      storeId,
      ticketId: selectedTicketId,
      senderName: "Support Agent",
      isInternal: isInternalNote,
      body: replyBody.trim(),
    });

    setSendingReply(false);
    if (res.success && res.message) {
      setTicketMessages((prev) => [...prev, res.message!]);
      setReplyBody("");

      const updatedStatus = isInternalNote ? activeTicket?.status : "pending";
      setTickets((prev) =>
        prev.map((t) =>
          t.id === selectedTicketId
            ? { ...t, status: (updatedStatus as any) || t.status, last_activity_at: new Date().toISOString() }
            : t
        )
      );
    } else {
      alert(res.error || "Failed to send message");
    }
  };

  const handleStatusChange = async (newStatus: "open" | "pending" | "resolved" | "closed") => {
    if (!selectedTicketId) return;
    const res = await updateDeskTicketStatusAction(storeId, selectedTicketId, newStatus, "Support Agent");
    if (res.success) {
      setTickets((prev) =>
        prev.map((t) => (t.id === selectedTicketId ? { ...t, status: newStatus } : t))
      );
    } else {
      alert(res.error || "Failed to update status");
    }
  };

  const handlePriorityChange = async (newPriority: "low" | "normal" | "high" | "urgent") => {
    if (!selectedTicketId) return;
    const res = await updateDeskTicketPriorityAction(storeId, selectedTicketId, newPriority);
    if (res.success) {
      setTickets((prev) =>
        prev.map((t) => (t.id === selectedTicketId ? { ...t, priority: newPriority } : t))
      );
    } else {
      alert(res.error || "Failed to update priority");
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail || !newSubject || !newMsg) return;

    const res = await createDeskTicketAction({
      storeId,
      customerEmail: newEmail,
      customerName: newName || undefined,
      subject: newSubject,
      initialMessage: newMsg,
      priority: newPriority,
      channel: "web",
    });

    if (res.success && res.ticket) {
      setTickets((prev) => [res.ticket!, ...prev]);
      setSelectedTicketId(res.ticket.id);
      setShowCreateModal(false);
      setNewEmail("");
      setNewName("");
      setNewSubject("");
      setNewMsg("");
    } else {
      alert(res.error || "Failed to create ticket");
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
            <span className="text-xs text-[#292923] font-medium">Desk</span>
          </div>
          <h1 className="text-xl font-semibold text-[#292923] mt-1 tracking-tight">
            Desk
          </h1>
          <p className="text-xs text-[#68665D] mt-0.5">
            Customer service ticketing, private internal team notes, and SLA tracking.
          </p>
        </div>

        <div className="flex items-center gap-4 self-start">
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="px-3 py-1.5 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors"
          >
            New ticket
          </button>
          <Link
            href="/dashboard/apps/desk"
            className="text-xs text-[#68665D] hover:text-[#292923] transition-colors"
          >
            App details
          </Link>
        </div>
      </div>

      {/* Horizontal Metric Ledger */}
      <div className="py-2.5 px-4 bg-[#FFFEFA] border border-[#E7E3D8] flex flex-wrap items-center gap-6 text-xs">
        <div>
          <span className="text-[#68665D]">Open tickets: </span>
          <span className="font-semibold text-[#292923]">
            {tickets.filter((t) => t.status === "open").length}
          </span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Pending reply: </span>
          <span className="font-semibold text-[#292923]">
            {tickets.filter((t) => t.status === "pending").length}
          </span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Resolved: </span>
          <span className="font-semibold text-[#292923]">
            {tickets.filter((t) => t.status === "resolved").length}
          </span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Total tickets: </span>
          <span className="font-medium text-[#292923]">{tickets.length}</span>
        </div>
      </div>

      {/* Main Workspace: 3-Column Split */}
      <div className="flex flex-col lg:flex-row border border-[#E7E3D8] bg-[#FFFEFA] min-h-[640px]">
        {/* Left: Ticket Queue */}
        <div className="w-full lg:w-72 border-r border-[#E7E3D8] flex flex-col">
          {/* Status filter tabs */}
          <div className="flex border-b border-[#E7E3D8] px-3 pt-2 gap-3 text-xs overflow-x-auto">
            {(["open", "pending", "resolved", "all"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`pb-2 capitalize transition-colors ${
                  activeTab === tab
                    ? "border-b-2 border-[#292923] text-[#292923] font-medium"
                    : "text-[#68665D] hover:text-[#292923]"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Search bar */}
          <div className="p-2 border-b border-[#E7E3D8]">
            <input
              type="text"
              placeholder="Search ticket, email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-[#FFFEFA] border border-[#E7E3D8] text-[#292923]"
            />
          </div>

          {/* Ticket items */}
          <div className="flex-1 overflow-y-auto divide-y divide-[#E7E3D8] max-h-[560px]">
            {filteredTickets.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#68665D]">No tickets found.</div>
            ) : (
              filteredTickets.map((t) => {
                const isSelected = t.id === selectedTicketId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTicketId(t.id)}
                    className={`w-full text-left p-3 text-xs transition-colors ${
                      isSelected ? "bg-[#F7F5EE]" : "hover:bg-[#F7F5EE]/40"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono text-xs font-semibold text-[#292923]">
                        {t.ticket_number}
                      </span>
                      <span className="text-[10px] uppercase font-mono text-[#68665D]">
                        {t.priority}
                      </span>
                    </div>
                    <div className="font-medium text-[#292923] truncate mb-0.5">
                      {t.subject}
                    </div>
                    <div className="text-[11px] text-[#68665D] truncate">{t.customer_email}</div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Center: Conversation & Composer */}
        {activeTicket ? (
          <div className="flex-1 flex flex-col justify-between bg-[#FFFEFA]">
            {/* Ticket bar */}
            <div className="p-3 border-b border-[#E7E3D8] flex items-center justify-between text-xs">
              <div>
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="font-mono font-semibold text-[#292923]">
                    {activeTicket.ticket_number}
                  </span>
                  <span className="capitalize font-medium text-[#292923]">
                    ({activeTicket.status})
                  </span>
                  <span className="text-[#68665D]">· via {activeTicket.channel}</span>
                </div>
                <h2 className="font-medium text-[#292923]">{activeTicket.subject}</h2>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={activeTicket.status}
                  onChange={(e) => handleStatusChange(e.target.value as any)}
                  className="px-2 py-1 border border-[#E7E3D8] bg-[#FFFEFA] text-xs text-[#292923]"
                >
                  <option value="open">Open</option>
                  <option value="pending">Pending</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </select>

                <select
                  value={activeTicket.priority}
                  onChange={(e) => handlePriorityChange(e.target.value as any)}
                  className="px-2 py-1 border border-[#E7E3D8] bg-[#FFFEFA] text-xs text-[#292923]"
                >
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>

            {/* Messages Thread */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FFFEFA] max-h-[460px]">
              {loadingDetails ? (
                <div className="text-center py-10 text-xs text-[#68665D]">Loading ticket history...</div>
              ) : ticketMessages.length === 0 ? (
                <div className="text-center py-10 text-xs text-[#68665D]">No messages recorded.</div>
              ) : (
                ticketMessages.map((msg) => {
                  const isInternal = msg.is_internal;
                  const isAgent = msg.sender_type === "agent";

                  return (
                    <div
                      key={msg.id}
                      className={`p-3 border text-xs max-w-[85%] ${
                        isInternal
                          ? "bg-[#F7F5EE] border-[#E7E3D8] border-l-2 border-l-[#292923] ml-auto"
                          : isAgent
                          ? "bg-[#292923] text-[#FFFEFA] ml-auto"
                          : "bg-[#FFFEFA] border-[#E7E3D8] mr-auto text-[#292923]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4 mb-1 pb-1 border-b border-[#E7E3D8]/40">
                        <div className="font-medium">
                          {isInternal ? `[Internal note] ${msg.sender_name}` : msg.sender_name}
                        </div>
                        <span className="text-[10px] font-mono opacity-70">
                          {new Date(msg.created_at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.body}</p>
                    </div>
                  );
                })
              )}
            </div>

            {/* Composer */}
            <div className="p-3 bg-[#F7F5EE]/30 border-t border-[#E7E3D8] space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsInternalNote(false)}
                    className={`text-xs px-2.5 py-1 border transition-colors ${
                      !isInternalNote
                        ? "bg-[#292923] text-[#FFFEFA] border-[#292923]"
                        : "bg-[#FFFEFA] text-[#68665D] border-[#E7E3D8]"
                    }`}
                  >
                    Public reply
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsInternalNote(true)}
                    className={`text-xs px-2.5 py-1 border transition-colors ${
                      isInternalNote
                        ? "bg-[#292923] text-[#FFFEFA] border-[#292923]"
                        : "bg-[#FFFEFA] text-[#68665D] border-[#E7E3D8]"
                    }`}
                  >
                    Internal team note
                  </button>
                </div>

                {/* Canned shortcuts */}
                {cannedReplies.length > 0 && (
                  <div className="flex items-center gap-1">
                    {cannedReplies.slice(0, 3).map((cr) => (
                      <button
                        key={cr.id}
                        type="button"
                        onClick={() => setReplyBody((prev) => (prev ? `${prev}\n${cr.content}` : cr.content))}
                        className="text-[10px] px-2 py-0.5 bg-[#FFFEFA] border border-[#E7E3D8] text-[#292923] hover:bg-[#F7F5EE] transition-colors"
                      >
                        {cr.shortcut}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <textarea
                rows={3}
                placeholder={
                  isInternalNote
                    ? "Private team note (not sent to customer)..."
                    : "Write response to customer..."
                }
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                className="w-full p-2.5 text-xs border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
              />

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={sendingReply || !replyBody.trim()}
                  onClick={handleSendReply}
                  className="px-4 py-1.5 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors disabled:opacity-50"
                >
                  {sendingReply ? "Saving..." : isInternalNote ? "Save internal note" : "Send reply"}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-xs text-[#68665D]">
            Select a ticket from the list to view conversation.
          </div>
        )}

        {/* Right Sidebar: Context Panel */}
        {activeTicket && (
          <div className="w-full lg:w-72 border-t lg:border-t-0 lg:border-l border-[#E7E3D8] p-4 flex flex-col gap-4 text-xs">
            <div>
              <h2 className="font-medium text-xs text-[#292923] mb-2">Customer context</h2>
              <div className="space-y-1.5 p-3 border border-[#E7E3D8] bg-[#F7F5EE]/40">
                <div>
                  <span className="text-[#68665D] block text-[11px]">Email</span>
                  <span className="text-[#292923] font-medium break-all">{activeTicket.customer_email}</span>
                </div>
                {activeTicket.customer_name && (
                  <div>
                    <span className="text-[#68665D] block text-[11px]">Name</span>
                    <span className="text-[#292923] font-medium">{activeTicket.customer_name}</span>
                  </div>
                )}
              </div>
            </div>

            <div>
              <h2 className="font-medium text-xs text-[#292923] mb-2">SLA target</h2>
              <div className="p-3 border border-[#E7E3D8] bg-[#F7F5EE]/40">
                <span className="text-[#68665D] block text-[11px]">Due timestamp</span>
                <span className="text-[#292923] font-mono text-[11px]">
                  {activeTicket.sla_due_at
                    ? new Date(activeTicket.sla_due_at).toLocaleString()
                    : "No SLA assigned"}
                </span>
              </div>
            </div>

            {/* Audit Timeline */}
            <div className="flex-1 overflow-y-auto">
              <h2 className="font-medium text-xs text-[#292923] mb-2">Audit history</h2>
              <div className="space-y-2 border-l border-[#E7E3D8] pl-2">
                {ticketEvents.slice(0, 5).map((ev) => (
                  <div key={ev.id} className="text-[11px]">
                    <span className="font-medium text-[#292923] block capitalize">{ev.event_type.replace(/_/g, " ")}</span>
                    <span className="text-[10px] text-[#68665D] font-mono">
                      {new Date(ev.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal: New Ticket */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-[#FFFEFA] border border-[#E7E3D8] max-w-md w-full p-6 text-xs space-y-4">
            <div className="border-b border-[#E7E3D8] pb-2">
              <h2 className="text-xs font-semibold text-[#292923]">Create support ticket</h2>
              <p className="text-xs text-[#68665D] mt-0.5">Register inbound customer issue or phone inquiry.</p>
            </div>
            <form onSubmit={handleCreateTicket} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#292923] mb-1">Customer email</label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FFFEFA] border border-[#E7E3D8] text-[#292923]"
                  placeholder="customer@example.com"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#292923] mb-1">Customer name (optional)</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FFFEFA] border border-[#E7E3D8] text-[#292923]"
                  placeholder="Jane Doe"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#292923] mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FFFEFA] border border-[#E7E3D8] text-[#292923]"
                  placeholder="Order inquiry or support request"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#292923] mb-1">Priority</label>
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value as any)}
                  className="w-full px-3 py-2 bg-[#FFFEFA] border border-[#E7E3D8] text-[#292923]"
                >
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#292923] mb-1">Initial message</label>
                <textarea
                  rows={3}
                  required
                  value={newMsg}
                  onChange={(e) => setNewMsg(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FFFEFA] border border-[#E7E3D8] text-[#292923]"
                  placeholder="Describe the issue or inquiry..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E7E3D8]">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3 py-1.5 border border-[#E7E3D8] text-[#68665D] hover:bg-[#F7F5EE]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-[#292923] text-[#FFFEFA] hover:bg-[#3D3C35] font-medium"
                >
                  Create ticket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
