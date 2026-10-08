"use client";

import React, { useState } from "react";
import { StoreNotificationTemplate } from "@/lib/settings/notification-types";
import { updateNotificationTemplate } from "@/app/dashboard/settings/notification-actions";
import {
  Mail,
  MessageSquare,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Code,
  Eye,
  Info,
} from "lucide-react";

interface NotificationTemplateModalProps {
  template: StoreNotificationTemplate;
  onClose: () => void;
  onSaved: (updated: StoreNotificationTemplate) => void;
}

export function NotificationTemplateModal({
  template,
  onClose,
  onSaved,
}: NotificationTemplateModalProps) {
  const [activeTab, setActiveTab] = useState<"email" | "sms" | "preview">("email");
  const [emailSubject, setEmailSubject] = useState(template.email_subject);
  const [emailBody, setEmailBody] = useState(template.email_body_template);
  const [smsBody, setSmsBody] = useState(template.sms_body_template || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const availableVariables = [
    { tag: "{{store_name}}", label: "Store Name" },
    { tag: "{{order_code}}", label: "Order Number / Code" },
    { tag: "{{customer_name}}", label: "Customer Full Name" },
    { tag: "{{total_price}}", label: "Total Price (PKR)" },
    { tag: "{{tracking_number}}", label: "Tracking Number" },
    { tag: "{{courier_name}}", label: "Courier Name" },
    { tag: "{{tracking_url}}", label: "Order Status / Tracking Link" },
    { tag: "{{shipping_address}}", label: "Delivery Address" },
    { tag: "{{checkout_url}}", label: "Online Payment / Checkout Link" },
  ];

  const handleInsertVariable = (tag: string) => {
    if (activeTab === "email") {
      setEmailBody((prev) => prev + " " + tag);
    } else if (activeTab === "sms") {
      setSmsBody((prev) => prev + " " + tag);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailSubject.trim()) {
      setError("Email subject cannot be empty.");
      return;
    }
    if (!emailBody.trim()) {
      setError("Email body content cannot be empty.");
      return;
    }

    setSaving(true);
    setError(null);

    const res = await updateNotificationTemplate(template.id, {
      emailSubject,
      emailBodyTemplate: emailBody,
      smsBodyTemplate: smsBody,
    });

    setSaving(false);

    if (res.success) {
      onSaved({
        ...template,
        email_subject: emailSubject,
        email_body_template: emailBody,
        sms_body_template: smsBody,
        is_customized: true,
      });
      onClose();
    } else {
      setError(res.error || "Failed to update notification template.");
    }
  };

  // Live preview mockup
  const renderPreview = () => {
    const previewSubject = emailSubject
      .replace(/{{order_code}}/g, "#1042")
      .replace(/{{store_name}}/g, "Zedwix Modern Store")
      .replace(/{{customer_name}}/g, "Ali Khan")
      .replace(/{{total_price}}/g, "4,500");

    const previewBody = emailBody
      .replace(/{{order_code}}/g, "#1042")
      .replace(/{{store_name}}/g, "Zedwix Modern Store")
      .replace(/{{customer_name}}/g, "Ali Khan")
      .replace(/{{total_price}}/g, "4,500")
      .replace(/{{tracking_number}}/g, "TRAX-994218")
      .replace(/{{courier_name}}/g, "Trax Express")
      .replace(/{{tracking_url}}/g, "https://zedhub.com/orders/track/1042")
      .replace(/{{shipping_address}}/g, "House 14, Street 9, F-7/2, Islamabad")
      .replace(/{{checkout_url}}/g, "https://zedhub.com/checkout/pay/1042");

    return (
      <div className="space-y-4 p-4 rounded-xl border border-border bg-muted/10">
        <div className="space-y-1 pb-3 border-b border-border">
          <span className="text-[11px] text-muted-foreground uppercase font-medium tracking-wider">
            Subject Line
          </span>
          <p className="text-sm font-semibold text-foreground">{previewSubject}</p>
        </div>
        <div className="space-y-1">
          <span className="text-[11px] text-muted-foreground uppercase font-medium tracking-wider">
            Email Message
          </span>
          <div className="text-xs text-foreground leading-relaxed whitespace-pre-wrap p-3 rounded-lg bg-background border border-border font-sans">
            {previewBody}
          </div>
        </div>

        {smsBody && (
          <div className="space-y-1 pt-2 border-t border-border">
            <span className="text-[11px] text-muted-foreground uppercase font-medium tracking-wider">
              SMS / WhatsApp Notification Preview
            </span>
            <div className="text-xs text-foreground p-3 rounded-lg bg-background border border-border font-mono">
              {smsBody
                .replace(/{{order_code}}/g, "#1042")
                .replace(/{{store_name}}/g, "Zedwix")
                .replace(/{{total_price}}/g, "4,500")
                .replace(/{{tracking_number}}/g, "TRAX-994218")}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-card border border-border rounded-xl shadow-2xl max-w-2xl w-full p-6 space-y-5 animate-in fade-in zoom-in-95 duration-200 my-8">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-border pb-3">
          <div>
            <h3 className="font-semibold text-foreground text-base flex items-center gap-2">
              <Mail className="w-4 h-4 text-primary" />
              {template.title}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">{template.description}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground text-xs"
          >
            ✕
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Tab switcher */}
        <div className="flex items-center gap-2 border-b border-border pb-2">
          <button
            type="button"
            onClick={() => setActiveTab("email")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
              activeTab === "email"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            Email Template
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("sms")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
              activeTab === "sms"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            SMS / Mobile
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("preview")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
              activeTab === "preview"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Live Preview
          </button>
        </div>

        {/* Tab content */}
        {activeTab === "preview" ? (
          renderPreview()
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            {activeTab === "email" && (
              <>
                <div>
                  <label className="text-xs font-medium text-foreground block mb-1">
                    Email Subject Line
                  </label>
                  <input
                    type="text"
                    required
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-foreground">
                      Email Body (Supports HTML and liquid tags)
                    </label>
                    <span className="text-[11px] text-muted-foreground">HTML / Plain Text</span>
                  </div>
                  <textarea
                    rows={6}
                    required
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-foreground text-xs font-mono focus:outline-none focus:ring-2 focus:ring-primary leading-relaxed"
                  />
                </div>
              </>
            )}

            {activeTab === "sms" && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-foreground">
                    SMS / Mobile Notification Body
                  </label>
                  <span className="text-[11px] text-muted-foreground">
                    {smsBody.length} chars (~{Math.ceil((smsBody.length || 1) / 160)} SMS segment)
                  </span>
                </div>
                <textarea
                  rows={4}
                  value={smsBody}
                  onChange={(e) => setSmsBody(e.target.value)}
                  placeholder="Optional short message template for SMS or WhatsApp..."
                  className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-foreground text-xs font-mono focus:outline-none focus:ring-2 focus:ring-primary leading-relaxed"
                />
              </div>
            )}

            {/* Template Variables Helper */}
            <div className="space-y-2 pt-2 border-t border-border">
              <span className="text-[11px] text-muted-foreground font-medium flex items-center gap-1">
                <Code className="w-3.5 h-3.5" /> Click variable to insert into template:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {availableVariables.map((v) => (
                  <button
                    key={v.tag}
                    type="button"
                    onClick={() => handleInsertVariable(v.tag)}
                    className="px-2 py-1 rounded bg-muted/50 hover:bg-muted text-foreground border border-border text-[10px] font-mono transition-colors"
                    title={v.label}
                  >
                    {v.tag}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-border text-foreground hover:bg-muted text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-primary text-primary-foreground hover:opacity-90 text-xs font-medium transition-colors"
              >
                {saving ? "Saving..." : "Save Template"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
