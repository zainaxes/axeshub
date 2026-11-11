"use client";

import React, { useState } from "react";
import Link from "next/link";
import { confirmDialog } from "@/components/ui/feedback";
import {
  StoreNotificationSettings,
  StoreNotificationTemplate,
  StoreStaffRecipient,
  StoreWebhook,
  StoreWebhookDelivery,
  NotificationCategory,
  StaffRecipientType,
  StaffRecipientScope,
} from "@/lib/settings/notification-types";
import {
  updateSenderEmailSettings,
  toggleNotificationTemplate,
  updateStaffSummarySchedule,
  saveStaffRecipient,
  deleteStaffRecipient,
  saveWebhook,
  deleteWebhook,
  testWebhookPing,
} from "@/app/dashboard/settings/notification-actions";
import { NotificationTemplateModal } from "@/components/settings/notification-template-modal";
import {
  Mail,
  Bell,
  Webhook,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Plus,
  Trash2,
  Edit3,
  Send,
  Lock,
  Globe,
  Sliders,
  Info,
  Clock,
  Smartphone,
  Copy,
  ExternalLink,
  ShieldCheck,
  Package,
  X,
  Check,
} from "lucide-react";

interface NotificationsViewProps {
  initialSettings: StoreNotificationSettings;
  initialTemplates: StoreNotificationTemplate[];
  initialStaffRecipients: StoreStaffRecipient[];
  initialWebhooks: StoreWebhook[];
  initialDeliveries: StoreWebhookDelivery[];
}

export function NotificationsView({
  initialSettings,
  initialTemplates,
  initialStaffRecipients,
  initialWebhooks,
  initialDeliveries,
}: NotificationsViewProps) {
  // Settings state
  const [senderEmail, setSenderEmail] = useState(initialSettings.sender_email);
  const [senderName, setSenderName] = useState(initialSettings.sender_name || "");
  const [customDomain, setCustomDomain] = useState(initialSettings.custom_domain || "");
  const [doubleOptIn, setDoubleOptIn] = useState(initialSettings.double_opt_in_enabled);
  const [isPublicDomain, setIsPublicDomain] = useState(() => {
    const domain = (initialSettings.sender_email || "").split("@")[1] || "";
    return ["gmail.com", "yahoo.com", "hotmail.com", "outlook.com"].includes(domain.toLowerCase());
  });
  const [savingSender, setSavingSender] = useState(false);

  // Staff summary schedule
  const [summaryEnabled, setSummaryEnabled] = useState(initialSettings.staff_order_summary_enabled);
  const [summarySchedule, setSummarySchedule] = useState(initialSettings.staff_order_summary_schedule || "mon_0900");
  const [savingSchedule, setSavingSchedule] = useState(false);

  // Templates state
  const [templates, setTemplates] = useState<StoreNotificationTemplate[]>(initialTemplates);
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({
    order_processing: true,
    fulfillment: true,
  });
  const [editingTemplate, setEditingTemplate] = useState<StoreNotificationTemplate | null>(null);

  // Staff recipients state
  const [staffRecipients, setStaffRecipients] = useState<StoreStaffRecipient[]>(initialStaffRecipients);
  const [recipientModalOpen, setRecipientModalOpen] = useState(false);
  const [recipientEventType, setRecipientEventType] = useState("new_order");
  const [recipientType, setRecipientType] = useState<StaffRecipientType>("email");
  const [recipientTarget, setRecipientTarget] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientScope, setRecipientScope] = useState<StaffRecipientScope>("all_orders");
  const [savingRecipient, setSavingRecipient] = useState(false);

  // Webhooks state
  const [webhooks, setWebhooks] = useState<StoreWebhook[]>(initialWebhooks);
  const [deliveries, setDeliveries] = useState<StoreWebhookDelivery[]>(initialDeliveries);
  const [webhookModalOpen, setWebhookModalOpen] = useState(false);
  const [webhookTopic, setWebhookTopic] = useState("orders/create");
  const [webhookAddress, setWebhookAddress] = useState("");
  const [webhookFormat, setWebhookFormat] = useState<"json" | "xml">("json");
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [testingWebhookId, setTestingWebhookId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Status feedback
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const showStatus = (type: "success" | "error", text: string) => {
    setStatusMessage({ type, text });
    setTimeout(() => setStatusMessage(null), 5000);
  };

  const toggleCategory = (catKey: string) => {
    setExpandedCategories((prev) => ({ ...prev, [catKey]: !prev[catKey] }));
  };

  // --------------------------------------------------------------------------
  // Handlers: Sender Email
  // --------------------------------------------------------------------------
  const handleSaveSenderEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSender(true);
    const res = await updateSenderEmailSettings({
      senderEmail,
      senderName,
      customDomain,
      doubleOptInEnabled: doubleOptIn,
    });
    setSavingSender(false);
    if (res.success && res.data) {
      setIsPublicDomain(res.data.isPublicDomain);
      showStatus(
        "success",
        res.data.isPublicDomain
          ? "Sender email updated. Managed fallback identity applied to prevent spam rejection."
          : "Sender email preferences saved."
      );
    } else {
      showStatus("error", res.error || "Failed to update sender email.");
    }
  };

  // --------------------------------------------------------------------------
  // Handlers: Templates
  // --------------------------------------------------------------------------
  const handleToggleTemplate = async (templateId: string, currentStatus: boolean) => {
    const nextStatus = !currentStatus;
    const res = await toggleNotificationTemplate(templateId, nextStatus);
    if (res.success) {
      setTemplates((prev) =>
        prev.map((t) => (t.id === templateId ? { ...t, is_enabled: nextStatus } : t))
      );
      showStatus("success", `Template ${nextStatus ? "activated" : "deactivated"}.`);
    } else {
      showStatus("error", res.error || "Failed to update template.");
    }
  };

  // --------------------------------------------------------------------------
  // Handlers: Staff Summary & Recipients
  // --------------------------------------------------------------------------
  const handleSaveSchedule = async () => {
    setSavingSchedule(true);
    const res = await updateStaffSummarySchedule(summaryEnabled, summarySchedule);
    setSavingSchedule(false);
    if (res.success) {
      showStatus("success", "Weekly order summary preferences saved.");
    } else {
      showStatus("error", res.error || "Failed to update summary schedule.");
    }
  };

  const handleAddRecipient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientTarget.trim()) return;

    setSavingRecipient(true);
    const res = await saveStaffRecipient({
      eventType: recipientEventType,
      recipientType,
      recipientTarget,
      recipientName,
      orderScope: recipientScope,
      isEnabled: true,
    });
    setSavingRecipient(false);

    if (res.success) {
      showStatus("success", "Staff notification recipient added.");
      setRecipientModalOpen(false);
      setRecipientTarget("");
      setRecipientName("");
      // Refresh local list
      window.location.reload();
    } else {
      showStatus("error", res.error || "Failed to add recipient.");
    }
  };

  const handleDeleteRecipient = async (id: string) => {
    const ok = await confirmDialog({
      title: "Remove staff recipient",
      message: "Are you sure you want to remove this staff recipient?",
      confirmLabel: "Remove",
      destructive: true,
    });
    if (!ok) return;
    const res = await deleteStaffRecipient(id);
    if (res.success) {
      setStaffRecipients((prev) => prev.filter((r) => r.id !== id));
      showStatus("success", "Staff recipient removed.");
    } else {
      showStatus("error", res.error || "Failed to remove staff recipient.");
    }
  };

  // --------------------------------------------------------------------------
  // Handlers: Webhooks
  // --------------------------------------------------------------------------
  const handleAddWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingWebhook(true);
    const res = await saveWebhook({
      topic: webhookTopic,
      address: webhookAddress,
      format: webhookFormat,
    });
    setSavingWebhook(false);

    if (res.success) {
      showStatus("success", `Webhook subscribed to "${webhookTopic}".`);
      setWebhookModalOpen(false);
      setWebhookAddress("");
      window.location.reload();
    } else {
      showStatus("error", res.error || "Failed to create webhook.");
    }
  };

  const handleDeleteWebhook = async (id: string) => {
    const ok = await confirmDialog({
      title: "Delete webhook",
      message: "Are you sure you want to delete this webhook subscription?",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    const res = await deleteWebhook(id);
    if (res.success) {
      setWebhooks((prev) => prev.filter((w) => w.id !== id));
      showStatus("success", "Webhook subscription deleted.");
    } else {
      showStatus("error", res.error || "Failed to delete webhook.");
    }
  };

  const handleTestWebhook = async (webhookId: string) => {
    setTestingWebhookId(webhookId);
    const res = await testWebhookPing(webhookId);
    setTestingWebhookId(null);

    if (res.success && res.data) {
      const pingData = res.data;
      showStatus(
        "success",
        `Webhook Ping Delivered! HTTP Status ${pingData.statusCode} in ${pingData.latencyMs}ms.`
      );
      // Prepend to deliveries log
      setDeliveries((prev) => [
        {
          id: Math.random().toString(),
          webhook_id: webhookId,
          store_id: initialSettings.store_id,
          event_type: "ping",
          status_code: pingData.statusCode,
          success: pingData.statusCode >= 200 && pingData.statusCode < 300,
          latency_ms: pingData.latencyMs,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
    } else {
      showStatus("error", res.error || "Webhook test ping failed.");
    }
  };

  // Categories metadata
  const categoriesList: { key: NotificationCategory; title: string; desc: string }[] = [
    {
      key: "order_processing",
      title: "Order Processing",
      desc: "Order confirmation, invoices, and shipping fulfillment confirmations.",
    },
    {
      key: "local_pickup",
      title: "Local Pickup",
      desc: "Ready for pickup notifications and pickup confirmation receipts.",
    },
    {
      key: "local_delivery",
      title: "Local Delivery",
      desc: "Out for delivery, successful drop-off, and missed delivery alerts.",
    },
    {
      key: "gift_cards",
      title: "Gift Cards",
      desc: "Digital gift card issuance and recipient delivery receipts.",
    },
    {
      key: "store_credit",
      title: "Store Credit",
      desc: "Store credit issuance alerts and balance updates.",
    },
    {
      key: "order_exceptions",
      title: "Order Exceptions",
      desc: "Balance due invoices, order edits, cancellations, and refunds.",
    },
    {
      key: "payments",
      title: "Payments",
      desc: "Payment failures, pending transaction clearances, and due reminders.",
    },
    {
      key: "point_of_sale",
      title: "Point of Sale (POS)",
      desc: "POS digital receipts, cart email to customer, and return receipts.",
    },
    {
      key: "shipping_updated",
      title: "Shipping Updates",
      desc: "Tracking number updates, out for courier delivery, and delivered notices.",
    },
    {
      key: "returns_cancellations",
      title: "Returns and Cancellations",
      desc: "Return requests, pre-paid return labels, approval notices, and decline alerts.",
    },
    {
      key: "accounts_outreach",
      title: "Accounts and Outreach",
      desc: "Account invitations, password resets, B2B company access, and custom messaging.",
    },
    {
      key: "double_opt_in",
      title: "Marketing Double Opt-in",
      desc: "Subscriber verification confirmations for compliance with spam regulations.",
    },
    {
      key: "shop_remarketing",
      title: "Shop Remarketing",
      desc: "Abandoned cart reminders, back-in-stock notifications, and price drops.",
    },
    {
      key: "fulfillment",
      title: "Fulfillment Request Template",
      desc: "Automated orders dispatch notifications sent to warehouses, 3PLs, or dropshippers.",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Status banner */}
      {statusMessage && (
        <div
          className={`p-4 rounded-lg flex items-center gap-3 border text-sm transition-colors ${statusMessage.type === "success"
              ? "bg-[#c6d4d2] border-[#8fb3b0] text-[#005454]"
              : "bg-[#fef2f2] border-[#fecaca] text-[#991b1b]"
            }`}
        >
          {statusMessage.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#005454]" strokeWidth={1.5} />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-[#991b1b]" strokeWidth={1.5} />
          )}
          <span className="font-medium">{statusMessage.text}</span>
        </div>
      )}

      {/* Mobile Push Notifications & Sounds Quick Link */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg border border-[#a59cb0] bg-[#bbb4c4]/70">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-md bg-[#d6d1dc] border border-[#a59cb0] text-[#000000]">
            <Smartphone className="w-5 h-5 text-[#1f1c24]" strokeWidth={1.5} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#000000]">Mobile push notifications and sounds</h3>
            <p className="text-xs text-[#1f1c24]">
              Configure device OS permissions, critical alerts, setup tips, and the Axes Hub Cha-ching tone.
            </p>
          </div>
        </div>

        <Link
          href="/dashboard/settings/notifications/push"
          className="px-4 py-2 text-xs font-medium rounded-md bg-[#d6d1dc] border border-[#968da3] text-[#000000] hover:bg-[#bbb4c4] transition-colors inline-flex items-center gap-1.5 self-start sm:self-auto shrink-0"
        >
          <span>Configure push</span>
          <ChevronRight className="w-3.5 h-3.5 text-[#3d3745]" strokeWidth={1.5} />
        </Link>
      </div>

      {/* ==================================================================== */}
      {/* G1. SENDER EMAIL CONFIGURATION                                       */}
      {/* ==================================================================== */}
      <div className="rounded-lg border border-[#a59cb0] bg-[#d6d1dc] p-6 space-y-6">
        <div className="border-b border-[#a59cb0] pb-3">
          <h2 className="text-lg font-semibold text-[#000000] flex items-center gap-2">
            <Mail className="w-5 h-5 text-[#1f1c24]" strokeWidth={1.5} />
            Sender email and identity
          </h2>
          <p className="text-sm text-[#1f1c24] mt-0.5">
            Configure the email address that appears in the &quot;From&quot; field for your transactional order notifications.
          </p>
        </div>

        <form onSubmit={handleSaveSenderEmail} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-[#000000] block mb-1">
                Sender email address
              </label>
              <input
                type="email"
                required
                value={senderEmail}
                onChange={(e) => setSenderEmail(e.target.value)}
                placeholder="store@yourdomain.com"
                className="w-full px-3.5 py-2 rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] text-xs focus:outline-none focus:border-[#000000]"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#000000] block mb-1">
                Sender display name
              </label>
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="e.g. zainaxes Support"
                className="w-full px-3.5 py-2 rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] text-xs focus:outline-none focus:border-[#000000]"
              />
            </div>
          </div>

          {/* Public Domain Warning & Fallback Identity */}
          {isPublicDomain && (
            <div className="p-4 rounded-md border border-[#fde68a] bg-[#fef3c7]/60 text-xs text-[#92400e] flex items-start gap-3">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#d97706]" strokeWidth={1.5} />
              <div className="space-y-1">
                <span className="font-semibold block">Deliverability notice: free webmail address detected</span>
                <p className="leading-relaxed">
                  Email providers (Gmail, Yahoo, Hotmail) publish strict DMARC policies preventing third-party servers from sending from their domains. Axes Hub will automatically deliver your customer notifications using our verified fallback identity <span className="font-mono font-medium">{initialSettings.fallback_sending_identity}</span> while displaying your address as the reply-to destination.
                </p>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between p-4 rounded-md border border-[#a59cb0] bg-[#c8c2cf] gap-4">
            <div className="space-y-0.5">
              <span className="text-xs font-medium text-[#000000] block">
                Marketing double opt-in
              </span>
              <p className="text-[11px] text-[#1f1c24]">
                Require new email subscribers to confirm subscription via email link before adding them to promotional lists.
              </p>
            </div>
            <input
              type="checkbox"
              checked={doubleOptIn}
              onChange={(e) => setDoubleOptIn(e.target.checked)}
              className="h-4 w-4 rounded border-[#968da3] accent-[#000000]"
            />
          </div>

          <div className="flex items-center justify-end pt-2">
            <button
              type="submit"
              disabled={savingSender}
              className="px-4 py-2 rounded-md bg-[#000000] text-[#e1dde7] hover:bg-[#1d1a22] disabled:opacity-50 text-xs font-medium transition-colors"
            >
              {savingSender ? "Saving..." : "Save sender settings"}
            </button>
          </div>
        </form>
      </div>

      {/* ==================================================================== */}
      {/* H1 - H13. CUSTOMER NOTIFICATIONS CATALOG                             */}
      {/* ==================================================================== */}
      <div className="rounded-lg border border-[#a59cb0] bg-[#d6d1dc] p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#a59cb0] pb-3">
          <div>
          <h2 className="text-lg font-semibold text-[#000000] flex items-center gap-2">
              <Bell className="w-5 h-5 text-[#1f1c24]" strokeWidth={1.5} />
              Customer notification catalog
            </h2>
          <p className="text-sm text-[#1f1c24] mt-0.5">
              Review and customize automated emails and SMS triggers sent throughout the customer journey.
            </p>
          </div>
          <span className="text-xs text-[#3d3745] tabular-nums">
            {templates.length} triggers across 14 categories
          </span>
        </div>

        {/* Categories Accordion */}
        <div className="divide-y divide-[#a59cb0] border border-[#a59cb0] rounded-lg overflow-hidden">
          {categoriesList.map((cat) => {
            const catTemplates = templates.filter((t) => t.category === cat.key);
            const isExpanded = Boolean(expandedCategories[cat.key]);

            return (
              <div key={cat.key} className="bg-[#d6d1dc]">
                <button
                  type="button"
                  onClick={() => toggleCategory(cat.key)}
                  className="w-full p-4 flex items-center justify-between text-left hover:bg-[#c8c2cf] transition-colors"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-[#000000]">
                        {cat.title}
                      </span>
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-[#bbb4c4] text-[#1f1c24] border border-[#a59cb0] tabular-nums">
                        {catTemplates.length} templates
                      </span>
                    </div>
                    <p className="text-xs text-[#1f1c24]">{cat.desc}</p>
                  </div>
                  {isExpanded ? (
                    <ChevronDown className="w-4 h-4 text-[#3d3745]" strokeWidth={1.5} />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-[#3d3745]" strokeWidth={1.5} />
                  )}
                </button>

                {isExpanded && (
                  <div className="p-4 pt-3 space-y-2.5 bg-[#bbb4c4]/50 border-t border-[#a59cb0]">
                    {catTemplates.map((tpl) => (
                      <div
                        key={tpl.id}
                        className="p-3.5 rounded-md border border-[#a59cb0] bg-[#d6d1dc] flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-[#968da3] transition-colors"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-xs text-[#000000]">
                              {tpl.title}
                            </span>
                            {tpl.is_customized && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#fef3c7] text-[#92400e] border border-[#fde68a]">
                                Customized
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#1f1c24] line-clamp-1">
                            {tpl.description}
                          </p>
                          <p className="text-[11px] text-[#3d3745] font-mono">
                            Subject: {tpl.email_subject}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={() => setEditingTemplate(tpl)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#968da3] bg-[#d6d1dc] hover:bg-[#bbb4c4] text-xs font-medium text-[#000000] transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-[#1f1c24]" strokeWidth={1.5} />
                            Edit code
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleTemplate(tpl.id, tpl.is_enabled)}
                            className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${tpl.is_enabled
                                ? "bg-[#c6d4d2] text-[#005454] border-[#8fb3b0] hover:bg-[#e5f2e9]"
                                : "bg-[#bbb4c4] text-[#1f1c24] border-[#968da3] hover:bg-[#bbb4c4]"
                              }`}
                          >
                            {tpl.is_enabled ? "Enabled" : "Disabled"}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* I. STAFF NOTIFICATIONS                                               */}
      {/* ==================================================================== */}
      <div className="rounded-lg border border-[#a59cb0] bg-[#d6d1dc] p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#a59cb0] pb-3">
          <div>
          <h2 className="text-lg font-semibold text-[#000000] flex items-center gap-2">
              <Clock className="w-5 h-5 text-[#1f1c24]" strokeWidth={1.5} />
              Staff notifications and summary
            </h2>
          <p className="text-sm text-[#1f1c24] mt-0.5">
              Notify team members about new orders, customer change requests, and weekly sales metrics.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRecipientModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#000000] text-[#e1dde7] hover:bg-[#1d1a22] text-xs font-medium transition-colors"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
            Add recipient
          </button>
        </div>

        {/* Weekly Order Summary Schedule */}
        <div className="p-4 rounded-md border border-[#a59cb0] bg-[#c8c2cf] space-y-3">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-xs font-medium text-[#000000] block">
                Store order summary (weekly digest)
              </span>
              <p className="text-[11px] text-[#1f1c24]">
                Automated performance digest delivered to store managers.
              </p>
            </div>
            <input
              type="checkbox"
              checked={summaryEnabled}
              onChange={(e) => setSummaryEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-[#968da3] accent-[#000000]"
            />
          </div>

          {summaryEnabled && (
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <span className="text-xs text-[#1f1c24]">Delivery schedule:</span>
              <select
                value={summarySchedule}
                onChange={(e) => setSummarySchedule(e.target.value)}
                className="px-3 py-1.5 rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] text-xs focus:outline-none focus:border-[#000000]"
              >
                <option value="mon_0900">Monday 9:00 AM (GMT+5 Pakistan Standard Time)</option>
                <option value="fri_1700">Friday 5:00 PM (GMT+5 Weekend Wrap)</option>
                <option value="daily_0800">Daily Morning Digest (8:00 AM)</option>
              </select>
              <button
                type="button"
                disabled={savingSchedule}
                onClick={handleSaveSchedule}
                className="px-3 py-1.5 rounded-md border border-[#968da3] bg-[#d6d1dc] hover:bg-[#bbb4c4] text-xs font-medium text-[#000000] transition-colors"
              >
                {savingSchedule ? "Saving..." : "Save schedule"}
              </button>
            </div>
          )}
        </div>

        {/* Staff Recipients List */}
        <div className="space-y-3">
              <span className="text-xs font-medium text-[#000000] block">
            Subscribed staff recipients
          </span>
          {staffRecipients.length === 0 ? (
            <div className="p-6 text-center border border-dashed border-[#968da3] rounded-lg text-xs text-[#1f1c24] bg-[#c8c2cf]/60">
              No staff recipients configured. Click &quot;Add recipient&quot; to route order alerts.
            </div>
          ) : (
        <div className="divide-y divide-[#a59cb0] border border-[#a59cb0] rounded-lg overflow-hidden">
              {staffRecipients.map((rec) => (
                <div
                  key={rec.id}
                  className="p-3.5 flex items-center justify-between gap-3 bg-[#d6d1dc] hover:bg-[#c8c2cf] transition-colors"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs text-[#000000]">
                        {rec.recipient_name || rec.recipient_target}
                      </span>
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-[#bbb4c4] text-[#1f1c24] border border-[#a59cb0]">
                        {rec.recipient_type}
                      </span>
                      <span className="text-[11px] text-[#1f1c24]">
                        Scope: {rec.order_scope.replace("_", " ")}
                      </span>
                    </div>
                          <p className="text-[11px] text-[#3d3745] font-mono">
                      Target: {rec.recipient_target} • Trigger: {rec.event_type}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteRecipient(rec.id)}
                    className="p-1.5 rounded-md hover:bg-[#fef2f2] text-[#991b1b] text-xs transition-colors"
                    title="Remove recipient"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* J. FULFILLMENT REQUEST NOTIFICATION TEMPLATE                         */}
      {/* ==================================================================== */}
      <div className="rounded-lg border border-[#a59cb0] bg-[#d6d1dc] p-6 space-y-4">
        <div className="border-b border-[#a59cb0] pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
          <h2 className="text-lg font-semibold text-[#000000] flex items-center gap-2">
              <Package className="w-5 h-5 text-[#1f1c24]" strokeWidth={1.5} />
              Fulfillment request notification template
            </h2>
          <p className="text-sm text-[#1f1c24] mt-0.5">
              Template automatically formatted and dispatched to your 3PL, warehouse, or drop-shipper.
            </p>
          </div>
          {templates.find((t) => t.category === "fulfillment") && (
            <button
              type="button"
              onClick={() =>
                setEditingTemplate(templates.find((t) => t.category === "fulfillment") || null)
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#968da3] bg-[#d6d1dc] hover:bg-[#bbb4c4] text-xs font-medium text-[#000000] transition-colors self-start sm:self-auto"
            >
                            <Edit3 className="w-3.5 h-3.5 text-[#1f1c24]" strokeWidth={1.5} />
              Customize fulfillment code
            </button>
          )}
        </div>

        <div className="p-4 rounded-md border border-[#a59cb0] bg-[#c8c2cf] space-y-2 text-xs text-[#1f1c24]">
          <p className="font-medium text-[#000000]">Dynamic fields included at dispatch:</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono text-[#000000]">
            <span className="p-1.5 rounded bg-[#d6d1dc] border border-[#a59cb0]">• Unique items count</span>
            <span className="p-1.5 rounded bg-[#d6d1dc] border border-[#a59cb0]">• Total units to ship</span>
            <span className="p-1.5 rounded bg-[#d6d1dc] border border-[#a59cb0]">• Customer full address</span>
            <span className="p-1.5 rounded bg-[#d6d1dc] border border-[#a59cb0]">• Tracking &amp; Courier</span>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* G3. WEBHOOKS & REAL EVENT DISPATCH                                   */}
      {/* ==================================================================== */}
      <div className="rounded-lg border border-[#a59cb0] bg-[#d6d1dc] p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#a59cb0] pb-3">
          <div>
          <h2 className="text-lg font-semibold text-[#000000] flex items-center gap-2">
              <Webhook className="w-5 h-5 text-[#1f1c24]" strokeWidth={1.5} />
              Webhooks and event streams
            </h2>
          <p className="text-sm text-[#1f1c24] mt-0.5">
              Send JSON/XML HTTPS notifications to external endpoints with HMAC SHA256 signatures.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setWebhookModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#000000] text-[#e1dde7] hover:bg-[#1d1a22] text-xs font-medium transition-colors"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
            Create webhook
          </button>
        </div>

        {webhooks.length === 0 ? (
            <div className="p-6 text-center border border-dashed border-[#968da3] rounded-lg text-xs text-[#1f1c24] bg-[#c8c2cf]/60">
            No webhook endpoints registered yet. Click &quot;Create webhook&quot; to subscribe external ERPs or CRMs.
          </div>
        ) : (
        <div className="divide-y divide-[#a59cb0] border border-[#a59cb0] rounded-lg overflow-hidden">
            {webhooks.map((wh) => (
              <div
                key={wh.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#d6d1dc] hover:bg-[#c8c2cf] transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-xs text-[#000000] font-mono">
                      {wh.topic}
                    </span>
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-[#bbb4c4] text-[#1f1c24] border border-[#a59cb0]">
                      {wh.format}
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#c6d4d2] text-[#005454] border border-[#8fb3b0]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#15803d]" />
                      Active
                    </span>
                  </div>
                  <p className="text-xs text-[#1f1c24] font-mono truncate max-w-md">
                    {wh.address}
                  </p>
                  <div className="flex items-center gap-2 pt-1 text-[11px] text-[#3d3745]">
                    <span>Secret key:</span>
                    <span className="font-mono text-[#000000]">
                      {wh.secret_key.slice(0, 10)}...
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(wh.secret_key);
                        setCopiedKey(wh.id);
                        setTimeout(() => setCopiedKey(null), 2000);
                      }}
                      className="inline-flex items-center gap-1 text-[#000000] hover:underline text-[11px] font-medium ml-1"
                    >
                      {copiedKey === wh.id ? (
                        <>
                          <Check className="w-3 h-3 text-[#005454]" strokeWidth={1.5} />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3 text-[#3d3745]" strokeWidth={1.5} />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <button
                    type="button"
                    disabled={testingWebhookId === wh.id}
                    onClick={() => handleTestWebhook(wh.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#968da3] bg-[#bbb4c4] text-[#000000] hover:bg-[#bbb4c4] text-xs font-medium transition-colors"
                  >
                    <Send className="w-3.5 h-3.5 text-[#1f1c24]" strokeWidth={1.5} />
                    {testingWebhookId === wh.id ? "Sending ping..." : "Send test ping"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteWebhook(wh.id)}
                    className="p-1.5 rounded-md hover:bg-[#fef2f2] text-[#991b1b] text-xs transition-colors"
                    title="Delete webhook"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Webhook Deliveries Log */}
        {deliveries.length > 0 && (
          <div className="space-y-3 pt-3">
              <span className="text-xs font-medium text-[#000000] block">
              Recent webhook deliveries
            </span>
            <div className="divide-y divide-[#a59cb0] border border-[#a59cb0] rounded-lg overflow-hidden max-h-60 overflow-y-auto">
              {deliveries.map((del) => (
                <div
                  key={del.id}
                  className="p-3 text-xs flex items-center justify-between gap-3 bg-[#c8c2cf] font-mono"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-block w-1.5 h-1.5 rounded-full ${del.success ? "bg-[#15803d]" : "bg-[#991b1b]"
                        }`}
                    />
                    <span className="text-[#000000]">{del.event_type}</span>
                    <span className="text-[#1f1c24] tabular-nums">HTTP {del.status_code || "ERR"}</span>
                  </div>
                  <div className="flex items-center gap-3 text-[#3d3745] text-[11px] tabular-nums">
                    <span>{del.latency_ms}ms</span>
                    <span>{new Date(del.created_at).toLocaleTimeString()}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ==================================================================== */}
      {/* MODAL: Template Editor                                               */}
      {/* ==================================================================== */}
      {editingTemplate && (
        <NotificationTemplateModal
          template={editingTemplate}
          onClose={() => setEditingTemplate(null)}
          onSaved={(updated) => {
            setTemplates((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
            showStatus("success", `Template "${updated.title}" saved.`);
          }}
        />
      )}

      {/* ==================================================================== */}
      {/* MODAL: Add Staff Recipient                                           */}
      {/* ==================================================================== */}
      {recipientModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/50 p-4">
          <div className="bg-[#d6d1dc] border border-[#968da3] rounded-lg shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#a59cb0] pb-3">
              <h3 className="font-semibold text-[#000000] text-sm flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#1f1c24]" strokeWidth={1.5} />
                Add staff notification recipient
              </h3>
              <button
                type="button"
                onClick={() => setRecipientModalOpen(false)}
                aria-label="Close modal"
                className="p-1 rounded-md text-[#3d3745] hover:text-[#000000] hover:bg-[#bbb4c4] transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleAddRecipient} className="space-y-3">
              <div>
              <label className="text-xs font-medium text-[#000000] block mb-1">
                  Event trigger
                </label>
                <select
                  value={recipientEventType}
                  onChange={(e) => setRecipientEventType(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] text-xs focus:outline-none focus:border-[#000000]"
                >
                  <option value="new_order">New order received</option>
                  <option value="new_change_request">Customer change request</option>
                  <option value="sales_attribution_edited">Sales attribution edited</option>
                  <option value="order_dispute_updates">Order dispute update</option>
                  <option value="new_draft_order">New draft order created</option>
                  <option value="order_summary">Weekly order summary</option>
                </select>
              </div>

              <div>
              <label className="text-xs font-medium text-[#000000] block mb-1">
                  Recipient type
                </label>
                <select
                  value={recipientType}
                  onChange={(e) => setRecipientType(e.target.value as StaffRecipientType)}
                  className="w-full px-3 py-1.5 rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] text-xs focus:outline-none focus:border-[#000000]"
                >
                  <option value="email">Email</option>
                  <option value="sms">SMS phone number</option>
                  <option value="push_device">Mobile device push UUID</option>
                </select>
              </div>

              <div>
              <label className="text-xs font-medium text-[#000000] block mb-1">
                  Recipient destination ({recipientType})
                </label>
                <input
                  type="text"
                  required
                  value={recipientTarget}
                  onChange={(e) => setRecipientTarget(e.target.value)}
                  placeholder={
                    recipientType === "email"
                      ? "staff@yourstore.com"
                      : recipientType === "sms"
                        ? "+923001234567"
                        : "Device UUID token"
                  }
                  className="w-full px-3 py-1.5 rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] text-xs font-mono focus:outline-none focus:border-[#000000]"
                />
              </div>

              <div>
              <label className="text-xs font-medium text-[#000000] block mb-1">
                  Recipient name (optional)
                </label>
                <input
                  type="text"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="e.g. Warehouse team lead"
                  className="w-full px-3 py-1.5 rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] text-xs focus:outline-none focus:border-[#000000]"
                />
              </div>

              <div>
              <label className="text-xs font-medium text-[#000000] block mb-1">
                  Order scope
                </label>
                <select
                  value={recipientScope}
                  onChange={(e) => setRecipientScope(e.target.value as StaffRecipientScope)}
                  className="w-full px-3 py-1.5 rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] text-xs focus:outline-none focus:border-[#000000]"
                >
                  <option value="all_orders">All orders (online &amp; in-store)</option>
                  <option value="online_only">Online storefront orders only</option>
                  <option value="pos_only">POS register orders only</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#a59cb0]">
                <button
                  type="button"
                  onClick={() => setRecipientModalOpen(false)}
                  className="px-3 py-1.5 rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] hover:bg-[#bbb4c4] text-xs font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingRecipient}
                  className="px-4 py-1.5 rounded-md bg-[#000000] text-[#e1dde7] hover:bg-[#1d1a22] disabled:opacity-50 text-xs font-medium transition-colors"
                >
                  {savingRecipient ? "Adding..." : "Add recipient"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: Create Webhook                                                */}
      {/* ==================================================================== */}
      {webhookModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/50 p-4">
          <div className="bg-[#d6d1dc] border border-[#968da3] rounded-lg shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#a59cb0] pb-3">
              <h3 className="font-semibold text-[#000000] text-sm flex items-center gap-2">
                <Webhook className="w-4 h-4 text-[#1f1c24]" strokeWidth={1.5} />
                Subscribe to store webhook
              </h3>
              <button
                type="button"
                onClick={() => setWebhookModalOpen(false)}
                aria-label="Close modal"
                className="p-1 rounded-md text-[#3d3745] hover:text-[#000000] hover:bg-[#bbb4c4] transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleAddWebhook} className="space-y-3">
              <div>
              <label className="text-xs font-medium text-[#000000] block mb-1">
                  Event topic
                </label>
                <select
                  value={webhookTopic}
                  onChange={(e) => setWebhookTopic(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] text-xs font-mono focus:outline-none focus:border-[#000000]"
                >
                  <option value="orders/create">orders/create (Order placed)</option>
                  <option value="orders/fulfilled">orders/fulfilled (Order shipped)</option>
                  <option value="orders/cancelled">orders/cancelled (Order canceled)</option>
                  <option value="orders/paid">orders/paid (Payment settled)</option>
                  <option value="products/create">products/create (Product added)</option>
                  <option value="products/update">products/update (Product modified)</option>
                  <option value="customers/create">customers/create (Customer signup)</option>
                  <option value="returns/create">returns/create (Return initiated)</option>
                </select>
              </div>

              <div>
              <label className="text-xs font-medium text-[#000000] block mb-1">
                  Payload format
                </label>
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-1.5 text-xs text-[#000000] cursor-pointer">
                    <input
                      type="radio"
                      name="wh_format"
                      checked={webhookFormat === "json"}
                      onChange={() => setWebhookFormat("json")}
                      className="accent-[#000000]"
                    />
                    JSON (Standard)
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-[#000000] cursor-pointer">
                    <input
                      type="radio"
                      name="wh_format"
                      checked={webhookFormat === "xml"}
                      onChange={() => setWebhookFormat("xml")}
                      className="accent-[#000000]"
                    />
                    XML
                  </label>
                </div>
              </div>

              <div>
              <label className="text-xs font-medium text-[#000000] block mb-1">
                  Webhook endpoint URL
                </label>
                <input
                  type="url"
                  required
                  value={webhookAddress}
                  onChange={(e) => setWebhookAddress(e.target.value)}
                  placeholder="https://api.yourbackend.com/webhooks/axeshub"
                  className="w-full px-3 py-1.5 rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] text-xs font-mono focus:outline-none focus:border-[#000000]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#a59cb0]">
                <button
                  type="button"
                  onClick={() => setWebhookModalOpen(false)}
                  className="px-3 py-1.5 rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] hover:bg-[#bbb4c4] text-xs font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingWebhook}
                  className="px-4 py-1.5 rounded-md bg-[#000000] text-[#e1dde7] hover:bg-[#1d1a22] disabled:opacity-50 text-xs font-medium transition-colors"
                >
                  {savingWebhook ? "Saving..." : "Save webhook"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
