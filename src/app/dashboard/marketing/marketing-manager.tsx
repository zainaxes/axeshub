"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Activity, Plus, Trash2, X } from "lucide-react";
import { createAutomationRule, toggleAutomationActive, deleteAutomationRule } from "./actions";
import type { AutomationRule, AutomationTriggerEvent, AutomationChannel } from "@/lib/types";
import { confirmDialog } from "@/components/ui/feedback";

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
    const ok = await confirmDialog({
      title: "Delete automation flow",
      message: "Are you sure you want to delete this automation flow?",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    await deleteAutomationRule(id);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Top header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#000000]">Marketing automations &amp; recovery</h1>
          <p className="text-xs text-black mt-0.5">
            Event-driven abandoned checkout recovery, automated order status updates, and customer follow-ups.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/orders/abandoned"
            className="h-9 inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 text-xs font-medium text-[#000000] hover:bg-white transition-colors tabular-nums"
          >
            <span>View abandoned ({abandonedCount})</span>
          </Link>
          <button
            onClick={() => setShowModal(true)}
            className="h-9 inline-flex items-center gap-1.5 rounded-lg bg-black text-white px-4 text-xs font-medium text-white hover:bg-neutral-800 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>New flow</span>
          </button>
        </div>
      </div>

      {/* Metrics summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
          <div className="text-xs font-medium text-black">Active automated flows</div>
          <div className="text-xl font-semibold font-mono text-[#000000] mt-1 tabular-nums">
            {rules.filter((r) => r.is_active).length}
          </div>
        </div>
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
          <div className="text-xs font-medium text-black">Unrecovered checkouts</div>
          <div className="text-xl font-semibold font-mono text-[#b45309] mt-1 tabular-nums">{abandonedCount}</div>
        </div>
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
          <div className="text-xs font-medium text-black">Recovery channels</div>
          <div className="text-base font-medium text-[#000000] mt-1.5">WhatsApp &amp; Email</div>
        </div>
      </div>

      {/* Automations table */}
      <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-hidden">
        {rules.length === 0 ? (
          <div className="p-10 text-center">
            <div className="w-11 h-11 mx-auto rounded-lg bg-white border border-[#E5E5E5] flex items-center justify-center text-black mb-3">
              <Activity className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h2 className="text-sm font-semibold text-[#000000]">No automated marketing flows active</h2>
            <p className="text-xs text-black mt-1.5 max-w-sm mx-auto leading-relaxed">
              Set up automated rules for abandoned checkout recovery, dispatch updates, and post-purchase follow-ups.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA] text-black font-medium">
                  <th className="py-3 px-4">Trigger event</th>
                  <th className="py-3 px-4">Channel</th>
                  <th className="py-3 px-4">Delay</th>
                  <th className="py-3 px-4">Message snippet</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E5]">
                {rules.map((rule) => (
                  <tr key={rule.id} className="hover:bg-[#FAFAFA]/70 transition-colors">
                    <td className="py-3.5 px-4 font-medium text-[#000000]">
                      {rule.trigger_event === "abandoned_checkout" && "Abandoned checkout recovery"}
                      {rule.trigger_event === "order_created" && "Order confirmation"}
                      {rule.trigger_event === "order_shipped" && "Dispatched & tracking update"}
                      {rule.trigger_event === "order_delivered" && "Delivered & review request"}
                      {rule.trigger_event === "customer_registered" && "Welcome new customer"}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-white text-[#000000] border border-[#E5E5E5]">
                        {rule.channel === "whatsapp_link" && "WhatsApp link"}
                        {rule.channel === "email" && "Email notification"}
                        {rule.channel === "webhook" && "Outbound webhook"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-black font-mono tabular-nums">
                      {rule.delay_minutes === 0 ? "Immediate" : `${rule.delay_minutes} min`}
                    </td>
                    <td className="py-3.5 px-4 text-black max-w-xs truncate">
                      {rule.template_body}
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        onClick={() => handleToggle(rule)}
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors ${
                          rule.is_active
                            ? "bg-[#F5F5F5] text-black border-[#E5E5E5]"
                            : "bg-white text-black border-[#E5E5E5]"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            rule.is_active ? "bg-black text-white" : "bg-[#737373]"
                          }`}
                        />
                        {rule.is_active ? "Active" : "Paused"}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleDelete(rule.id)}
                        className="text-[#737373] hover:text-[#7f1d1d] hover:bg-[#F5F5F5] transition-colors p-1.5 rounded-md"
                        title="Delete rule"
                        aria-label="Delete rule"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/50 p-4"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-[#E5E5E5] bg-white p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
              <h3 className="text-sm font-semibold text-[#000000]">Create marketing automation flow</h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close modal"
                className="text-black hover:text-[#000000] p-1 rounded-md hover:bg-white transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4 text-xs">
              {error && (
                <div className="rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] p-2.5 text-[#7f1d1d]">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#000000] mb-1.5">Trigger event</label>
                  <select
                    value={triggerEvent}
                    onChange={(e) => setTriggerEvent(e.target.value as AutomationTriggerEvent)}
                    className="w-full h-9 rounded-lg border border-[#E5E5E5] px-3 text-xs text-[#000000] focus:border-black outline-none bg-white"
                  >
                    <option value="abandoned_checkout">Abandoned checkout</option>
                    <option value="order_created">Order placed</option>
                    <option value="order_shipped">Order dispatched</option>
                    <option value="order_delivered">Order delivered</option>
                    <option value="customer_registered">Customer account created</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-[#000000] mb-1.5">Dispatch channel</label>
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as AutomationChannel)}
                    className="w-full h-9 rounded-lg border border-[#E5E5E5] px-3 text-xs text-[#000000] focus:border-black outline-none bg-white"
                  >
                    <option value="whatsapp_link">Direct WhatsApp link</option>
                    <option value="email">Email notification</option>
                    <option value="webhook">Outbound webhook</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#000000] mb-1.5">Delay after event (minutes)</label>
                <input
                  type="number"
                  min="0"
                  value={delayMinutes}
                  onChange={(e) => setDelayMinutes(Number(e.target.value))}
                  className="w-full h-9 rounded-lg border border-[#E5E5E5] bg-white px-3 text-xs font-mono tabular-nums text-[#000000] focus:border-black outline-none"
                />
                <span className="text-[11px] text-[#737373] mt-1 block">
                  Set to 0 for instant dispatch, or 30-60 min for abandoned checkout recovery.
                </span>
              </div>

              {channel === "email" && (
                <div>
                  <label className="block font-medium text-[#000000] mb-1.5">Email subject</label>
                  <input
                    type="text"
                    placeholder="Complete your order"
                    value={templateSubject}
                    onChange={(e) => setTemplateSubject(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[#E5E5E5] bg-white px-3 text-xs text-[#000000] placeholder:text-[#A3A3A3] focus:border-black outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block font-medium text-[#000000] mb-1.5">Message template</label>
                <textarea
                  rows={4}
                  required
                  value={templateBody}
                  onChange={(e) => setTemplateBody(e.target.value)}
                  className="w-full rounded-lg border border-[#E5E5E5] bg-white p-3 text-xs text-[#000000] focus:border-black outline-none font-mono"
                />
                <span className="text-[11px] text-[#737373] mt-1 block">
                  Available tags: <code>{"{{customer_name}}"}</code>, <code>{"{{store_name}}"}</code>, <code>{"{{order_code}}"}</code>, <code>{"{{total_amount}}"}</code>
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#E5E5E5] pt-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="h-8 rounded-lg border border-[#E5E5E5] bg-white px-3 text-xs font-medium text-[#000000] hover:bg-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="h-8 rounded-lg bg-black text-white px-4 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-50 transition-colors"
                >
                  {loading ? "Saving..." : "Save flow"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
