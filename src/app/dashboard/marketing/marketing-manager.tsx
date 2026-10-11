"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createAutomationRule, toggleAutomationActive, deleteAutomationRule } from "./actions";
import type { AutomationRule, AutomationTriggerEvent, AutomationChannel } from "@/lib/types";

interface MarketingManagerProps {
  rules: AutomationRule[];
  abandonedCount: number;
  storeName: string;
  storeSlug: string;
}

export function MarketingManager({ rules, abandonedCount, storeName, storeSlug }: MarketingManagerProps) {
  const router = useRouter();
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form states
  const [triggerEvent, setTriggerEvent] = useState<AutomationTriggerEvent>("abandoned_checkout");
  const [channel, setChannel] = useState<AutomationChannel>("whatsapp_link");
  const [delayMinutes, setDelayMinutes] = useState(30);
  const [templateSubject, setTemplateSubject] = useState("");
  const [templateBody, setTemplateBody] = useState(
    "Hi {{customer_name}}, we noticed you left some items in your cart at {{store_name}}. Complete your order now and get your items reserved!"
  );

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!templateBody.trim()) {
      setError("Please provide message content for the automation.");
      return;
    }

    setLoading(true);
    setError(null);

    const res = await createAutomationRule({
      triggerEvent,
      channel,
      delayMinutes: Number(delayMinutes) || 0,
      templateSubject: templateSubject || undefined,
      templateBody,
    });

    setLoading(false);
    if (res.success) {
      setShowModal(false);
      router.refresh();
    } else {
      setError(res.error || "Failed to create rule.");
    }
  }

  async function handleToggle(rule: AutomationRule) {
    await toggleAutomationActive(rule.id, rule.is_active);
    router.refresh();
  }

  async function handleDelete(id: string) {
    if (!confirm("Are you sure you want to delete this automation flow?")) return;
    await deleteAutomationRule(id);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#111111]">Marketing Automations &amp; Recovery</h1>
          <p className="text-xs text-[#55554e]">
            Event-driven abandoned checkout recovery, automated order status notifications, and customer win-backs.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/orders/abandoned"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#d8d8cc] bg-white px-3 py-2 text-xs font-semibold text-[#111111] hover:bg-[#f1f1eb] transition-colors shadow-2xs"
          >
            <span>View Abandoned ({abandonedCount})</span>
          </Link>
          <button
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#111111] px-4 py-2 text-xs font-semibold text-white hover:bg-[#222222] transition-colors shadow-xs"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            <span>New Flow</span>
          </button>
        </div>
      </div>

      {/* Metrics Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#e2e2d9] bg-[#fbfbfa] p-3.5">
          <div className="text-[11px] font-semibold text-[#55554e] uppercase tracking-wider">Active Automated Flows</div>
          <div className="text-lg font-bold text-[#111111] mt-0.5">
            {rules.filter((r) => r.is_active).length}
          </div>
        </div>
        <div className="rounded-xl border border-[#e2e2d9] bg-[#fbfbfa] p-3.5">
          <div className="text-[11px] font-semibold text-[#55554e] uppercase tracking-wider">Unrecovered Carts</div>
          <div className="text-lg font-bold text-amber-700 mt-0.5">{abandonedCount}</div>
        </div>
        <div className="rounded-xl border border-[#e2e2d9] bg-[#fbfbfa] p-3.5">
          <div className="text-[11px] font-semibold text-[#55554e] uppercase tracking-wider">Recovery Channel</div>
          <div className="text-lg font-bold text-[#111111] mt-0.5">Direct WhatsApp &amp; Email</div>
        </div>
      </div>

      {/* Automations Table */}
      <div className="rounded-xl border border-[#e2e2d9] bg-white overflow-hidden shadow-2xs">
        {rules.length === 0 ? (
          <div className="p-8 text-center">
            <div className="w-10 h-10 mx-auto rounded-lg bg-[#f1f1eb] flex items-center justify-center text-[#55554e] mb-3">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
              </svg>
            </div>
            <h3 className="text-sm font-semibold text-[#111111]">No automated marketing flows active</h3>
            <p className="text-xs text-[#55554e] mt-1 max-w-sm mx-auto">
              Set up automated notifications for abandoned cart recovery, order dispatch notifications, and post-purchase follow-ups.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#e2e2d9] bg-[#f8f8f6] text-[#55554e] font-semibold">
                  <th className="py-2.5 px-4">Trigger Event</th>
                  <th className="py-2.5 px-4">Channel</th>
                  <th className="py-2.5 px-4">Delay</th>
                  <th className="py-2.5 px-4">Message Snippet</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e2d9]">
                {rules.map((rule) => (
                  <tr key={rule.id} className="hover:bg-[#fafaf7] transition-colors">
                    <td className="py-3 px-4 font-semibold text-[#111111]">
                      {rule.trigger_event === "abandoned_checkout" && "Abandoned Checkout Recovery"}
                      {rule.trigger_event === "order_created" && "Order Confirmation"}
                      {rule.trigger_event === "order_shipped" && "Dispatched & Tracking Update"}
                      {rule.trigger_event === "order_delivered" && "Delivered & Review Request"}
                      {rule.trigger_event === "customer_registered" && "Welcome New Customer"}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-[#f1f1eb] text-[#333330] border border-[#d8d8cc]">
                        {rule.channel === "whatsapp_link" && "1-Click WhatsApp"}
                        {rule.channel === "email" && "Email Notification"}
                        {rule.channel === "webhook" && "Outbound Webhook"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[#333330]">
                      {rule.delay_minutes === 0 ? "Immediate" : `${rule.delay_minutes} min`}
                    </td>
                    <td className="py-3 px-4 text-[#55554e] max-w-xs truncate">
                      {rule.template_body}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        onClick={() => handleToggle(rule)}
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold transition-colors ${
                          rule.is_active
                            ? "bg-[#e9e9e0] text-[#111111] border border-[#d6d6cb]"
                            : "bg-gray-100 text-gray-600 border border-gray-200"
                        }`}
                      >
                        {rule.is_active ? "Active" : "Paused"}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleDelete(rule.id)}
                        className="text-[#888880] hover:text-red-700 transition-colors p-1"
                        title="Delete rule"
                      >
                        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-[#d8d8cc] bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#e2e2d9] pb-3">
              <h3 className="text-sm font-bold text-[#111111]">Create Marketing Automation Flow</h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-[#666660] hover:text-[#111111] p-1 text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4 text-xs">
              {error && (
                <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 text-red-700">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#111111] mb-1">Trigger Event</label>
                  <select
                    value={triggerEvent}
                    onChange={(e) => setTriggerEvent(e.target.value as AutomationTriggerEvent)}
                    className="w-full rounded-lg border border-[#d8d8cc] px-3 py-2 text-xs focus:border-[#111111] outline-none bg-white"
                  >
                    <option value="abandoned_checkout">Abandoned Checkout</option>
                    <option value="order_created">Order Placed</option>
                    <option value="order_shipped">Order Dispatched</option>
                    <option value="order_delivered">Order Delivered</option>
                    <option value="customer_registered">Customer Account Created</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[#111111] mb-1">Dispatch Channel</label>
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as AutomationChannel)}
                    className="w-full rounded-lg border border-[#d8d8cc] px-3 py-2 text-xs focus:border-[#111111] outline-none bg-white"
                  >
                    <option value="whatsapp_link">1-Click WhatsApp Direct</option>
                    <option value="email">Email Notification</option>
                    <option value="webhook">Outbound Webhook</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#111111] mb-1">Delay After Event (Minutes)</label>
                <input
                  type="number"
                  min="0"
                  value={delayMinutes}
                  onChange={(e) => setDelayMinutes(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#d8d8cc] px-3 py-2 text-xs focus:border-[#111111] outline-none"
                />
                <span className="text-[11px] text-[#666660] mt-0.5 block">
                  Set to 0 for instant dispatch, or 30-60 min for abandoned checkout recovery.
                </span>
              </div>

              {channel === "email" && (
                <div>
                  <label className="block font-semibold text-[#111111] mb-1">Email Subject</label>
                  <input
                    type="text"
                    placeholder="Did you forget something?"
                    value={templateSubject}
                    onChange={(e) => setTemplateSubject(e.target.value)}
                    className="w-full rounded-lg border border-[#d8d8cc] px-3 py-2 text-xs focus:border-[#111111] outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold text-[#111111] mb-1">Message Template</label>
                <textarea
                  rows={4}
                  required
                  value={templateBody}
                  onChange={(e) => setTemplateBody(e.target.value)}
                  className="w-full rounded-lg border border-[#d8d8cc] p-3 text-xs focus:border-[#111111] outline-none font-mono"
                />
                <span className="text-[11px] text-[#666660] mt-0.5 block">
                  Available tags: <code>{"{{customer_name}}"}</code>, <code>{"{{store_name}}"}</code>, <code>{"{{order_code}}"}</code>, <code>{"{{total_amount}}"}</code>
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#e2e2d9] pt-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-lg border border-[#d8d8cc] bg-white px-3 py-1.5 text-xs font-semibold text-[#111111] hover:bg-[#f1f1eb]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-lg bg-[#111111] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#222222] disabled:opacity-50 transition-colors"
                >
                  {loading ? "Saving..." : "Save Flow"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
