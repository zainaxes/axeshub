"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ChatConversation,
  ChatConfig,
  CannedResponse,
  PingAnalytics,
} from "@/lib/apps/ping/service";
import {
  sendAgentMessageAction,
  closeConversationAction,
  updateChatConfigAction,
  createCannedResponseAction,
  getConversationDetailsAction,
} from "./actions";

interface PingViewProps {
  storeId: string;
  initialConfig: ChatConfig;
  initialAnalytics: PingAnalytics;
  initialCanned: CannedResponse[];
}

export function PingView({
  storeId,
  initialConfig,
  initialAnalytics,
  initialCanned,
}: PingViewProps) {
  const [config, setConfig] = useState<ChatConfig>(initialConfig);
  const [analytics, setAnalytics] = useState<PingAnalytics>(initialAnalytics);
  const [canned, setCanned] = useState<CannedResponse[]>(initialCanned);
  const [conversations, setConversations] = useState<ChatConversation[]>(
    initialAnalytics.recentConversations
  );
  const [activeConv, setActiveConv] = useState<ChatConversation | null>(
    initialAnalytics.recentConversations[0] || null
  );
  const [replyText, setReplyText] = useState("");
  const [activeTab, setActiveTab] = useState<"inbox" | "canned" | "settings">("inbox");
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // New canned state
  const [newShortcut, setNewShortcut] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");

  const handleSelectConversation = async (conv: ChatConversation) => {
    setActiveConv(conv);
    const res = await getConversationDetailsAction(storeId, conv.id);
    if (res.success && res.conversation) {
      setActiveConv(res.conversation);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !replyText.trim()) return;

    setSaving(true);
    setStatusMessage(null);
    const res = await sendAgentMessageAction(storeId, activeConv.id, replyText);
    setSaving(false);

    if (res.success && res.message) {
      const updatedMessages = [...(activeConv.messages || []), res.message];
      setActiveConv({ ...activeConv, messages: updatedMessages });
      setReplyText("");
    } else {
      setStatusMessage("Failed to send message: " + (res.error || "Unknown error"));
    }
  };

  const handleCloseConversation = async () => {
    if (!activeConv) return;
    setSaving(true);
    const res = await closeConversationAction(storeId, activeConv.id);
    setSaving(false);

    if (res.success) {
      setActiveConv({ ...activeConv, status: "closed" });
      setConversations(
        conversations.map((c) => (c.id === activeConv.id ? { ...c, status: "closed" } : c))
      );
      setStatusMessage("Conversation resolved and closed.");
    } else {
      setStatusMessage("Failed to close: " + (res.error || "Unknown error"));
    }
  };

  const handleToggleOnline = async () => {
    const nextOnline = !config.is_online;
    setSaving(true);
    const res = await updateChatConfigAction(storeId, { is_online: nextOnline });
    setSaving(false);

    if (res.success && res.config) {
      setConfig(res.config);
      setStatusMessage(`Storefront chat status: ${nextOnline ? "Online" : "Offline"}.`);
    } else {
      setStatusMessage("Failed to toggle status: " + (res.error || "Unknown error"));
    }
  };

  const handleCreateCanned = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShortcut.trim() || !newContent.trim()) {
      alert("Please provide shortcut and reply text.");
      return;
    }

    setSaving(true);
    setStatusMessage(null);
    const res = await createCannedResponseAction(storeId, {
      shortcut: newShortcut.startsWith("/") ? newShortcut : `/${newShortcut}`,
      title: newTitle.trim() || newShortcut,
      content: newContent,
    });
    setSaving(false);

    if (res.success && res.canned) {
      setCanned([...canned, res.canned]);
      setNewShortcut("");
      setNewTitle("");
      setNewContent("");
      setStatusMessage("Canned shortcut response saved.");
    } else {
      setStatusMessage("Failed to save shortcut: " + (res.error || "Unknown error"));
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
            <span className="text-xs text-[#292923] font-medium">Ping</span>
          </div>
          <h1 className="text-xl font-semibold text-[#292923] mt-1 tracking-tight">
            Ping
          </h1>
          <p className="text-xs text-[#68665D] mt-0.5">
            Storefront live chat widget, visitor conversation sessions, and agent support inbox.
          </p>
        </div>

        <div className="flex items-center gap-4 self-start">
          <button
            type="button"
            onClick={handleToggleOnline}
            disabled={saving}
            className="text-xs font-medium text-[#292923] border border-[#E7E3D8] px-3 py-1 hover:bg-[#F7F5EE] transition-colors"
          >
            {config.is_online ? "Widget: Online" : "Widget: Offline"}
          </button>
          <Link
            href="/dashboard/apps/ping"
            className="text-xs text-[#68665D] hover:text-[#292923] transition-colors"
          >
            App details
          </Link>
        </div>
      </div>

      {statusMessage && (
        <div className="py-2 px-3 text-xs border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]">
          {statusMessage}
        </div>
      )}

      {/* Horizontal Metric Ledger */}
      <div className="py-2.5 px-4 bg-[#FFFEFA] border border-[#E7E3D8] flex flex-wrap items-center gap-6 text-xs">
        <div>
          <span className="text-[#68665D]">Open conversations: </span>
          <span className="font-semibold text-[#292923]">
            {conversations.filter((c) => c.status === "open").length}
          </span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Total sessions: </span>
          <span className="font-semibold text-[#292923]">{conversations.length}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Canned shortcuts: </span>
          <span className="font-semibold text-[#292923]">{canned.length} configured</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Availability: </span>
          <span className="font-medium text-[#292923]">
            {config.is_online ? "Accepting live visitor chats" : "Offline auto-responder active"}
          </span>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="border-b border-[#E7E3D8] flex items-center gap-6 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab("inbox")}
          className={`pb-2.5 transition-colors ${
            activeTab === "inbox"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Conversations inbox ({conversations.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("canned")}
          className={`pb-2.5 transition-colors ${
            activeTab === "canned"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Canned responses ({canned.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("settings")}
          className={`pb-2.5 transition-colors ${
            activeTab === "settings"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Widget settings
        </button>
      </div>

      {/* Tab: Conversations Inbox */}
      {activeTab === "inbox" && (
        <div className="grid grid-cols-1 md:grid-cols-3 border border-[#E7E3D8] bg-[#FFFEFA] min-h-[520px]">
          {/* Left: Threads list */}
          <div className="border-r border-[#E7E3D8] divide-y divide-[#E7E3D8] overflow-y-auto max-h-[600px]">
            <div className="px-4 py-2.5 bg-[#F7F5EE] border-b border-[#E7E3D8] font-medium text-xs text-[#292923] flex items-center justify-between">
              <span>Visitor threads</span>
              <span className="text-[11px] text-[#68665D]">
                {conversations.filter((c) => c.status === "open").length} open
              </span>
            </div>
            {conversations.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#68665D]">
                No chat conversations recorded yet.
              </div>
            ) : (
              conversations.map((conv) => (
                <div
                  key={conv.id}
                  onClick={() => handleSelectConversation(conv)}
                  className={`p-3 text-xs cursor-pointer transition-colors ${
                    activeConv?.id === conv.id ? "bg-[#F7F5EE]" : "hover:bg-[#F7F5EE]/40"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-medium text-[#292923]">
                      {conv.visitor_session_token.substring(0, 10)}...
                    </span>
                    <span className="text-[11px] text-[#68665D] capitalize">
                      {conv.status}
                    </span>
                  </div>
                  <p className="text-[#68665D] text-xs mt-1 truncate">
                    {conv.subject || "Visitor Inquiry"}
                  </p>
                  <span className="text-[10px] text-[#68665D] mt-1 block font-mono">
                    {new Date(conv.last_message_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))
            )}
          </div>

          {/* Right: Message Stream */}
          <div className="md:col-span-2 flex flex-col justify-between h-[600px] bg-[#FFFEFA]">
            {activeConv ? (
              <>
                <div className="px-4 py-2.5 border-b border-[#E7E3D8] flex items-center justify-between bg-[#F7F5EE]/50 text-xs">
                  <div>
                    <span className="font-medium text-[#292923] font-mono">
                      Session: {activeConv.visitor_session_token.substring(0, 14)}...
                    </span>
                    <span className="ml-2 text-[#68665D] capitalize">({activeConv.status})</span>
                  </div>
                  {activeConv.status === "open" && (
                    <button
                      type="button"
                      onClick={handleCloseConversation}
                      disabled={saving}
                      className="text-xs text-[#68665D] hover:text-[#292923] underline"
                    >
                      Resolve &amp; close
                    </button>
                  )}
                </div>

                {/* Messages list */}
                <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-[#FFFEFA]">
                  {(activeConv.messages || []).map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${msg.sender_type === "agent" ? "items-end" : "items-start"}`}
                    >
                      <div
                        className={`p-3 text-xs max-w-md ${
                          msg.sender_type === "agent"
                            ? "bg-[#292923] text-[#FFFEFA]"
                            : msg.sender_type === "visitor"
                            ? "bg-[#F7F5EE] border border-[#E7E3D8] text-[#292923]"
                            : "bg-[#FFFEFA] border border-[#E7E3D8] text-[#68665D] italic"
                        }`}
                      >
                        {msg.content}
                      </div>
                      <span className="text-[10px] text-[#68665D] mt-0.5 px-1 capitalize font-mono">
                        {msg.sender_type} · {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Agent Reply Input */}
                <form onSubmit={handleSendReply} className="p-3 border-t border-[#E7E3D8] bg-[#F7F5EE]/30 flex gap-2">
                  <input
                    type="text"
                    placeholder="Type reply to customer..."
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    className="flex-1 px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-xs text-[#292923]"
                  />
                  <button
                    type="submit"
                    disabled={saving || !replyText.trim()}
                    className="px-4 py-2 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors disabled:opacity-50"
                  >
                    Send
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-xs text-[#68665D]">
                Select a conversation on the left to start messaging.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab: Canned Responses */}
      {activeTab === "canned" && (
        <div className="space-y-6">
          <form onSubmit={handleCreateCanned} className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-4 max-w-xl text-xs">
            <div className="border-b border-[#E7E3D8] pb-2">
              <h2 className="text-xs font-semibold text-[#292923]">New canned response shortcut</h2>
              <p className="text-xs text-[#68665D] mt-0.5">
                Quick snippet inserted with slash commands in the agent chat box.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#292923] mb-1">Shortcut (e.g. /shipping)</label>
                <input
                  type="text"
                  placeholder="/shipping"
                  value={newShortcut}
                  onChange={(e) => setNewShortcut(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923] font-mono text-xs"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#292923] mb-1">Title</label>
                <input
                  type="text"
                  placeholder="Standard Delivery Policy"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#292923] mb-1">Response text</label>
              <textarea
                placeholder="Our orders ship within 24 hours via DHL Express. Delivery takes 2-4 business days."
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                required
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors disabled:opacity-50"
            >
              Save shortcut
            </button>
          </form>

          <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
            {canned.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#68665D]">
                No canned shortcuts configured yet.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                    <th className="py-2.5 px-4 font-medium">Shortcut</th>
                    <th className="py-2.5 px-4 font-medium">Title</th>
                    <th className="py-2.5 px-4 font-medium">Content snippet</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E3D8]">
                  {canned.map((c) => (
                    <tr key={c.id} className="hover:bg-[#F7F5EE]/40 transition-colors">
                      <td className="py-3 px-4 font-mono font-medium text-[#292923]">{c.shortcut}</td>
                      <td className="py-3 px-4 text-[#292923]">{c.title}</td>
                      <td className="py-3 px-4 text-[#68665D] max-w-md">{c.content}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Tab: Settings */}
      {activeTab === "settings" && (
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-4 max-w-xl text-xs">
          <div className="border-b border-[#E7E3D8] pb-2">
            <h2 className="text-xs font-semibold text-[#292923]">Chat widget configuration</h2>
            <p className="text-xs text-[#68665D] mt-0.5">
              Automated greeting messages and offline response behavior.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#292923] mb-1">Welcome greeting message</label>
            <input
              type="text"
              value={config.welcome_message}
              onChange={(e) => setConfig({ ...config, welcome_message: e.target.value })}
              className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#292923] mb-1">Offline auto-reply message</label>
            <textarea
              value={config.auto_reply_offline}
              onChange={(e) => setConfig({ ...config, auto_reply_offline: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
            />
          </div>

          <div className="flex justify-end pt-2 border-t border-[#E7E3D8]">
            <button
              type="button"
              onClick={() =>
                updateChatConfigAction(storeId, {
                  welcome_message: config.welcome_message,
                  auto_reply_offline: config.auto_reply_offline,
                }).then(() => setStatusMessage("Chat widget settings saved."))
              }
              disabled={saving}
              className="px-4 py-1.5 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors disabled:opacity-50"
            >
              Save settings
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
