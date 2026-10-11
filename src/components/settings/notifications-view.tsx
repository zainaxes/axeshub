"use client";

import React, { useState } from "react";
import Link from "next/link";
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
  Sparkles,
  Info,
  Clock,
  Smartphone,
  Copy,
  ExternalLink,
  ShieldCheck,
  Package,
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
    if (!confirm("Are you sure you want to remove this staff recipient?")) return;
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
    if (!confirm("Are you sure you want to delete this webhook subscription?")) return;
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
          className={`p-4 rounded-xl flex items-center gap-3 border text-sm transition-all duration-300 ${
            statusMessage.type === "success"
              ? "bg-[#e9e9e0] border-[#d6d6cb] text-[#111111] dark:text-neutral-200 dark:bg-neutral-800/40 dark:border-neutral-700 dark:text-neutral-200"
              : "bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-200"
          }`}
        >
          {statusMessage.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-neutral-900 dark:text-neutral-100 dark:text-neutral-300" />
          ) : (
            <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-600 dark:text-rose-400" />
          )}
          <span className="font-medium">{statusMessage.text}</span>
        </div>
      )}

      {/* Mobile Push Notifications & Sounds Quick Link (Tasks 69-72) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-sky-500/20 bg-sky-500/5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Mobile Push Notifications & Sounds</h3>
            <p className="text-xs text-muted-foreground">
              Configure device OS permissions, critical alerts, setup tips, and the zedot Cha-ching tone.
            </p>
          </div>
        </div>

        <Link
          href="/dashboard/settings/notifications/push"
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-card border border-border text-foreground hover:bg-muted transition-colors shadow-sm inline-flex items-center gap-1.5 self-start sm:self-auto shrink-0"
        >
          <span>Configure Push</span>
          <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
        </Link>
      </div>

      {/* ==================================================================== */}
      {/* G1. SENDER EMAIL CONFIGURATION (Task 43)                              */}
      {/* ==================================================================== */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-6">
        <div className="border-b border-border pb-3">
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Mail className="w-5 h-5 text-primary" />
            Sender Email & Sending Identity
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Configure the email address that appears in the &quot;From&quot; field for your transactional order notifications.
          </p>
        </div>

        <form onSubmit={handleSaveSenderEmail} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">
                Sender Email Address
              </label>
              <input
                type="email"
                required
                value={senderEmail}
                onChange={(e) => setSenderEmail(e.target.value)}
                placeholder="store@yourdomain.com"
                className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-foreground block mb-1">
                Sender Display Name
              </label>
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="e.g. Zedwix Support"
                className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          {/* Public Domain Warning & Fallback Identity */}
          {isPublicDomain && (
            <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/20 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-3">
              <Info className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <div className="space-y-1">
                <span className="font-semibold block">Deliverability Notice: Free Webmail Address Detected</span>
                <p className="leading-relaxed">
                  Email providers (Gmail, Yahoo, Hotmail) publish strict DMARC policies preventing third-party servers from sending from their domains. zedot will automatically deliver your customer notifications using our verified fallback identity <span className="font-mono font-semibold">{initialSettings.fallback_sending_identity}</span> while displaying your address as the reply-to destination.
                </p>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between p-4 rounded-xl border border-border bg-muted/10 gap-4">
            <div className="space-y-0.5">
              <span className="text-xs font-medium text-foreground block">
                Marketing Double Opt-in
              </span>
              <p className="text-[11px] text-muted-foreground">
                Require new email subscribers to confirm subscription via email link before adding them to promotional lists.
              </p>
            </div>
            <input
              type="checkbox"
              checked={doubleOptIn}
              onChange={(e) => setDoubleOptIn(e.target.checked)}
              className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
            />
          </div>

          <div className="flex items-center justify-end pt-2">
            <button
              type="submit"
              disabled={savingSender}
              className="px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:opacity-90 text-xs font-medium transition-colors"
            >
              {savingSender ? "Saving..." : "Save Sender Settings"}
            </button>
          </div>
        </form>
      </div>

      {/* ==================================================================== */}
      {/* H1 - H13. CUSTOMER NOTIFICATIONS CATALOG (Tasks 45 - 56)             */}
      {/* ==================================================================== */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border pb-3">
          <div>
            <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <Bell className="w-5 h-5 text-primary" />
              Customer Notification Catalog
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Review and customize automated emails and SMS triggers sent throughout the customer journey.
            </p>
          </div>
          <span className="text-xs text-muted-foreground">
            {templates.length} Active Triggers Across 14 Categories
          </span>
        </div>

        {/* Categories Accordion */}
        <div className="divide-y divide-border border border-border rounded-xl overflow-hidden">
          {categoriesList.map((cat) => {
            const catTemplates = templates.filter((t) => t.category === cat.key);
            const isExpanded = Boolean(expandedCategories[cat.key]);

            return (
              <div key={cat.key} className="bg-card">
                <button
                  type="button"
                  onClick={() => toggleCategory(cat.key)}
                  className="w-full p-4 flex items-center justify-between text-left hover:bg-muted/10 transition-colors"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-foreground">
                        {cat.title}
                      </span>
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-secondary text-secondary-foreground">
                        {catTemplates.length} templates
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">{cat.desc}</p>
                  </div>
                  {isExpanded ? (
                    <ChevronDown className="w-4 h-4 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-muted-foreground" />
                  )}
                </button>

                {isExpanded && (
                  <div className="p-4 pt-0 space-y-2.5 bg-muted/5 border-t border-border/40">
                    {catTemplates.map((tpl) => (
                      <div
                        key={tpl.id}
                        className="p-3.5 rounded-lg border border-border bg-background flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-primary/40 transition-colors"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-xs text-foreground">
                              {tpl.title}
                            </span>
                            {tpl.is_customized && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                                Customized
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-muted-foreground line-clamp-1">
                            {tpl.description}
                          </p>
                          <p className="text-[11px] text-muted-foreground/80 font-mono">
                            Subject: {tpl.email_subject}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={() => setEditingTemplate(tpl)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-border bg-muted/40 hover:bg-muted text-xs font-medium text-foreground transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Edit Code
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleTemplate(tpl.id, tpl.is_enabled)}
                            className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                              tpl.is_enabled
                                ? "bg-muted text-foreground border-border hover:bg-muted/80"
                                : "bg-[#e9e9e0] text-neutral-900 dark:text-neutral-100 border-[#d6d6cb] hover:bg-[#e9e9e0] dark:bg-neutral-800/40 dark:text-neutral-300 dark:border-neutral-700"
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
      {/* I. STAFF NOTIFICATIONS (Tasks 57, 58)                                 */}
      {/* ==================================================================== */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border pb-3">
          <div>
            <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <Clock className="w-5 h-5 text-primary" />
              Staff Notifications & Summary
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Notify team members about new orders, customer change requests, and weekly sales metrics.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRecipientModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary text-primary-foreground hover:opacity-90 text-xs font-medium transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Recipient
          </button>
        </div>

        {/* Weekly Order Summary Schedule */}
        <div className="p-4 rounded-xl border border-border bg-muted/10 space-y-3">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-xs font-medium text-foreground block">
                Store Order Summary (Weekly Digest)
              </span>
              <p className="text-[11px] text-muted-foreground">
                Automated performance digest delivered to store managers.
              </p>
            </div>
            <input
              type="checkbox"
              checked={summaryEnabled}
              onChange={(e) => setSummaryEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
            />
          </div>

          {summaryEnabled && (
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <span className="text-xs text-muted-foreground">Delivery Schedule:</span>
              <select
                value={summarySchedule}
                onChange={(e) => setSummarySchedule(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-border bg-background text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="mon_0900">Monday 9:00 AM (GMT+5 Pakistan Standard Time)</option>
                <option value="fri_1700">Friday 5:00 PM (GMT+5 Weekend Wrap)</option>
                <option value="daily_0800">Daily Morning Digest (8:00 AM)</option>
              </select>
              <button
                type="button"
                disabled={savingSchedule}
                onClick={handleSaveSchedule}
                className="px-3 py-1.5 rounded-lg border border-border bg-background hover:bg-muted text-xs font-medium text-foreground"
              >
                {savingSchedule ? "Saving..." : "Save Schedule"}
              </button>
            </div>
          )}
        </div>

        {/* Staff Recipients List */}
        <div className="space-y-3">
          <span className="text-xs font-medium text-foreground block">
            Subscribed Staff Recipients
          </span>
          {staffRecipients.length === 0 ? (
            <div className="p-6 text-center border border-dashed border-border rounded-xl text-xs text-muted-foreground">
              No staff recipients configured. Click &quot;Add Recipient&quot; to route order alerts.
            </div>
          ) : (
            <div className="divide-y divide-border border border-border rounded-xl overflow-hidden">
              {staffRecipients.map((rec) => (
                <div
                  key={rec.id}
                  className="p-3.5 flex items-center justify-between gap-3 bg-card hover:bg-muted/10 transition-colors"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs text-foreground">
                        {rec.recipient_name || rec.recipient_target}
                      </span>
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-muted text-muted-foreground uppercase">
                        {rec.recipient_type}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        Scope: {rec.order_scope.replace("_", " ")}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground font-mono">
                      Target: {rec.recipient_target} • Trigger: {rec.event_type}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteRecipient(rec.id)}
                    className="p-1.5 rounded-md hover:bg-rose-50 text-rose-600 dark:hover:bg-rose-950/40 text-xs transition-colors"
                    title="Remove recipient"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* J. FULFILLMENT REQUEST NOTIFICATION TEMPLATE (Task 59)               */}
      {/* ==================================================================== */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-4">
        <div className="border-b border-border pb-3 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <Package className="w-5 h-5 text-primary" />
              Fulfillment Request Notification Template
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Template automatically formatted and dispatched to your 3PL, warehouse, or drop-shipper.
            </p>
          </div>
          {templates.find((t) => t.category === "fulfillment") && (
            <button
              type="button"
              onClick={() =>
                setEditingTemplate(templates.find((t) => t.category === "fulfillment") || null)
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border bg-muted/40 hover:bg-muted text-xs font-medium text-foreground transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Customize Fulfillment Code
            </button>
          )}
        </div>

        <div className="p-4 rounded-xl border border-border bg-muted/10 space-y-2 text-xs text-muted-foreground">
          <p className="font-medium text-foreground">Dynamic Fields Included at Dispatch:</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono text-foreground/80">
            <span className="p-1.5 rounded bg-background border border-border">• Unique items count</span>
            <span className="p-1.5 rounded bg-background border border-border">• Total units to ship</span>
            <span className="p-1.5 rounded bg-background border border-border">• Customer full address</span>
            <span className="p-1.5 rounded bg-background border border-border">• Tracking & Courier</span>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* G3. WEBHOOKS & REAL EVENT DISPATCH (Task 60)                          */}
      {/* ==================================================================== */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border pb-3">
          <div>
            <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <Webhook className="w-5 h-5 text-primary" />
              Webhooks & Event Streams
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Send JSON/XML HTTPS notifications to external endpoints with HMAC SHA256 signatures.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setWebhookModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary text-primary-foreground hover:opacity-90 text-xs font-medium transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Webhook
          </button>
        </div>

        {webhooks.length === 0 ? (
          <div className="p-6 text-center border border-dashed border-border rounded-xl text-xs text-muted-foreground">
            No webhook endpoints registered yet. Click &quot;Create Webhook&quot; to subscribe external ERPs or CRMs.
          </div>
        ) : (
          <div className="divide-y divide-border border border-border rounded-xl overflow-hidden">
            {webhooks.map((wh) => (
              <div
                key={wh.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card hover:bg-muted/10 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-xs text-foreground font-mono">
                      {wh.topic}
                    </span>
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-muted text-muted-foreground uppercase">
                      {wh.format}
                    </span>
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#e9e9e0] text-[#111111] dark:text-neutral-200 dark:bg-neutral-800 dark:text-neutral-300">
                      Active
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground font-mono truncate max-w-md">
                    {wh.address}
                  </p>
                  <div className="flex items-center gap-2 pt-1 text-[11px] text-muted-foreground">
                    <span>Secret Key:</span>
                    <span className="font-mono text-foreground/80">
                      {wh.secret_key.slice(0, 10)}...
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(wh.secret_key);
                        setCopiedKey(wh.id);
                        setTimeout(() => setCopiedKey(null), 2000);
                      }}
                      className="hover:text-foreground text-[10px] underline ml-1"
                    >
                      {copiedKey === wh.id ? "Copied!" : "Copy"}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <button
                    type="button"
                    disabled={testingWebhookId === wh.id}
                    onClick={() => handleTestWebhook(wh.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-secondary text-secondary-foreground hover:bg-secondary/80 text-xs font-medium transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {testingWebhookId === wh.id ? "Sending Ping..." : "Send Test Ping"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteWebhook(wh.id)}
                    className="p-1.5 rounded-md hover:bg-rose-50 text-rose-600 dark:hover:bg-rose-950/40 text-xs transition-colors"
                    title="Delete webhook"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Webhook Deliveries Log */}
        {deliveries.length > 0 && (
          <div className="space-y-3 pt-3">
            <span className="text-xs font-medium text-foreground block">
              Recent Webhook Deliveries
            </span>
            <div className="divide-y divide-border border border-border rounded-xl overflow-hidden max-h-60 overflow-y-auto">
              {deliveries.map((del) => (
                <div
                  key={del.id}
                  className="p-3 text-xs flex items-center justify-between gap-3 bg-muted/5 font-mono"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-block w-2 h-2 rounded-full ${
                        del.success ? "bg-[#e9e9e0]0" : "bg-rose-500"
                      }`}
                    />
                    <span className="text-foreground">{del.event_type}</span>
                    <span className="text-muted-foreground">HTTP {del.status_code || "ERR"}</span>
                  </div>
                  <div className="flex items-center gap-3 text-muted-foreground text-[11px]">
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
      {/* MODAL: Template Editor                                                */}
      {/* ==================================================================== */}
      {editingTemplate && (
        <NotificationTemplateModal
          template={editingTemplate}
          onClose={() => setEditingTemplate(null)}
          onSaved={(updated) => {
            setTemplates((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
            showStatus("success", `Template "${updated.title}" saved successfully.`);
          }}
        />
      )}

      {/* ==================================================================== */}
      {/* MODAL: Add Staff Recipient                                           */}
      {/* ==================================================================== */}
      {recipientModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="font-semibold text-foreground text-sm flex items-center gap-2">
                <Plus className="w-4 h-4 text-primary" />
                Add Staff Notification Recipient
              </h3>
              <button
                type="button"
                onClick={() => setRecipientModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-xs"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddRecipient} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  Event Trigger
                </label>
                <select
                  value={recipientEventType}
                  onChange={(e) => setRecipientEventType(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-border bg-background text-foreground text-xs focus:ring-2 focus:ring-primary"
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
                <label className="text-xs font-medium text-foreground block mb-1">
                  Recipient Type
                </label>
                <select
                  value={recipientType}
                  onChange={(e) => setRecipientType(e.target.value as StaffRecipientType)}
                  className="w-full px-3 py-1.5 rounded-lg border border-border bg-background text-foreground text-xs focus:ring-2 focus:ring-primary"
                >
                  <option value="email">Email</option>
                  <option value="sms">SMS Phone Number</option>
                  <option value="push_device">Mobile Device Push UUID</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  Recipient Destination ({recipientType})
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
                  className="w-full px-3 py-1.5 rounded-lg border border-border bg-background text-foreground text-xs font-mono focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  Recipient Name (Optional)
                </label>
                <input
                  type="text"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="e.g. Warehouse Team Lead"
                  className="w-full px-3 py-1.5 rounded-lg border border-border bg-background text-foreground text-xs focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  Order Scope
                </label>
                <select
                  value={recipientScope}
                  onChange={(e) => setRecipientScope(e.target.value as StaffRecipientScope)}
                  className="w-full px-3 py-1.5 rounded-lg border border-border bg-background text-foreground text-xs focus:ring-2 focus:ring-primary"
                >
                  <option value="all_orders">All orders (online & in-store)</option>
                  <option value="online_only">Online storefront orders only</option>
                  <option value="pos_only">POS register orders only</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setRecipientModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-border text-foreground hover:bg-muted text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingRecipient}
                  className="px-4 py-1.5 rounded-lg bg-primary text-primary-foreground hover:opacity-90 text-xs font-medium"
                >
                  {savingRecipient ? "Adding..." : "Add Recipient"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: Create Webhook                                                 */}
      {/* ==================================================================== */}
      {webhookModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="font-semibold text-foreground text-sm flex items-center gap-2">
                <Webhook className="w-4 h-4 text-primary" />
                Subscribe to Store Webhook
              </h3>
              <button
                type="button"
                onClick={() => setWebhookModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-xs"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddWebhook} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  Event Topic
                </label>
                <select
                  value={webhookTopic}
                  onChange={(e) => setWebhookTopic(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-border bg-background text-foreground text-xs font-mono focus:ring-2 focus:ring-primary"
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
                <label className="text-xs font-medium text-foreground block mb-1">
                  Payload Format
                </label>
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-1.5 text-xs text-foreground cursor-pointer">
                    <input
                      type="radio"
                      name="wh_format"
                      checked={webhookFormat === "json"}
                      onChange={() => setWebhookFormat("json")}
                      className="text-primary focus:ring-primary"
                    />
                    JSON (Standard)
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-foreground cursor-pointer">
                    <input
                      type="radio"
                      name="wh_format"
                      checked={webhookFormat === "xml"}
                      onChange={() => setWebhookFormat("xml")}
                      className="text-primary focus:ring-primary"
                    />
                    XML
                  </label>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  Webhook Endpoint URL
                </label>
                <input
                  type="url"
                  required
                  value={webhookAddress}
                  onChange={(e) => setWebhookAddress(e.target.value)}
                  placeholder="https://api.yourbackend.com/webhooks/zedot"
                  className="w-full px-3 py-1.5 rounded-lg border border-border bg-background text-foreground text-xs font-mono focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setWebhookModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-border text-foreground hover:bg-muted text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingWebhook}
                  className="px-4 py-1.5 rounded-lg bg-primary text-primary-foreground hover:opacity-90 text-xs font-medium"
                >
                  {savingWebhook ? "Saving..." : "Save Webhook"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
