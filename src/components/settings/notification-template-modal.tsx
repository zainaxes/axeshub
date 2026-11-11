"use client";

import React, { useState } from "react";
import { StoreNotificationTemplate } from "@/lib/settings/notification-types";
import { updateNotificationTemplate } from "@/app/dashboard/settings/notification-actions";
import {
  Mail,
  MessageSquare,
  AlertCircle,
  Code,
  Eye,
  X,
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
      .replace(/{{store_name}}/g, "Axes Hub Store")
      .replace(/{{customer_name}}/g, "Ali Khan")
      .replace(/{{total_price}}/g, "4,500");

    const previewBody = emailBody
      .replace(/{{order_code}}/g, "#1042")
      .replace(/{{store_name}}/g, "Axes Hub Store")
      .replace(/{{customer_name}}/g, "Ali Khan")
      .replace(/{{total_price}}/g, "4,500")
      .replace(/{{tracking_number}}/g, "TRAX-994218")
      .replace(/{{courier_name}}/g, "Trax Express")
      .replace(/{{tracking_url}}/g, "https://axeshub.zainaxes.com/orders/track/1042")
      .replace(/{{shipping_address}}/g, "House 14, Street 9, F-7/2, Islamabad")
      .replace(/{{checkout_url}}/g, "https://axeshub.zainaxes.com/checkout/pay/1042");

    return (
      <div className="space-y-4 p-4 rounded-lg border border-[#e4e2da] bg-[#efeee8]/50">
        <div className="space-y-1 pb-3 border-b border-[#e4e2da]">
          <span className="text-[11px] text-[#68645b] font-medium">
            Subject line
          </span>
          <p className="text-sm font-semibold text-[#1a1917]">{previewSubject}</p>
        </div>
        <div className="space-y-1">
          <span className="text-[11px] text-[#68645b] font-medium">
            Email message
          </span>
          <div className="text-xs text-[#1a1917] leading-relaxed whitespace-pre-wrap p-3 rounded-md bg-[#fdfcf9] border border-[#e4e2da] font-sans">
            {previewBody}
          </div>
        </div>

        {smsBody && (
          <div className="space-y-1 pt-2 border-t border-[#e4e2da]">
            <span className="text-[11px] text-[#68645b] font-medium">
              SMS and WhatsApp preview
            </span>
            <div className="text-xs text-[#1a1917] p-3 rounded-md bg-[#fdfcf9] border border-[#e4e2da] font-mono tabular-nums">
              {smsBody
                .replace(/{{order_code}}/g, "#1042")
                .replace(/{{store_name}}/g, "zainaxes")
                .replace(/{{total_price}}/g, "4,500")
                .replace(/{{tracking_number}}/g, "TRAX-994218")}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#161513]/50 p-4 overflow-y-auto">
      <div className="bg-[#fdfcf9] border border-[#dcd9cf] rounded-lg shadow-xl max-w-2xl w-full p-6 space-y-5 my-8">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#e4e2da] pb-3">
          <div>
            <h3 className="font-semibold text-[#1a1917] text-base flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#5c5952]" strokeWidth={1.5} />
              {template.title}
            </h3>
            <p className="text-xs text-[#5c5952] mt-0.5">{template.description}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 rounded-md text-[#68645b] hover:text-[#1a1917] hover:bg-[#efeee8] transition-colors"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-md bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
        )}

        {/* Tab switcher */}
        <div className="flex items-center gap-2 border-b border-[#e4e2da] pb-2">
          <button
            type="button"
            onClick={() => setActiveTab("email")}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 ${activeTab === "email"
                ? "bg-[#1a1917] text-[#fdfcf9]"
                : "text-[#5c5952] hover:text-[#1a1917] hover:bg-[#efeee8]"
              }`}
          >
            <Mail className="w-3.5 h-3.5" strokeWidth={1.5} />
            Email template
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("sms")}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 ${activeTab === "sms"
                ? "bg-[#1a1917] text-[#fdfcf9]"
                : "text-[#5c5952] hover:text-[#1a1917] hover:bg-[#efeee8]"
              }`}
          >
            <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.5} />
            SMS / Mobile
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("preview")}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 ${activeTab === "preview"
                ? "bg-[#1a1917] text-[#fdfcf9]"
                : "text-[#5c5952] hover:text-[#1a1917] hover:bg-[#efeee8]"
              }`}
          >
            <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
            Live preview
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
                  <label className="text-xs font-medium text-[#1a1917] block mb-1">
                    Email subject line
                  </label>
                  <input
                    type="text"
                    required
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] text-xs focus:outline-none focus:border-[#1a1917]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-[#1a1917]">
                      Email body (supports HTML and liquid tags)
                    </label>
                    <span className="text-[11px] text-[#68645b]">HTML / Plain text</span>
                  </div>
                  <textarea
                    rows={6}
                    required
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] text-xs font-mono focus:outline-none focus:border-[#1a1917] leading-relaxed"
                  />
                </div>
              </>
            )}

            {activeTab === "sms" && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-[#1a1917]">
                    SMS / Mobile notification body
                  </label>
                  <span className="text-[11px] text-[#68645b] font-mono tabular-nums">
                    {smsBody.length} chars (~{Math.ceil((smsBody.length || 1) / 160)} SMS segment)
                  </span>
                </div>
                <textarea
                  rows={4}
                  value={smsBody}
                  onChange={(e) => setSmsBody(e.target.value)}
                  placeholder="Optional short message template for SMS or WhatsApp..."
                  className="w-full px-3 py-2 rounded-md border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] text-xs font-mono focus:outline-none focus:border-[#1a1917] leading-relaxed"
                />
              </div>
            )}

            {/* Template Variables Helper */}
            <div className="space-y-2 pt-2 border-t border-[#e4e2da]">
              <span className="text-[11px] text-[#5c5952] font-medium flex items-center gap-1.5">
                <Code className="w-3.5 h-3.5 text-[#68645b]" strokeWidth={1.5} /> Insert template variable:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {availableVariables.map((v) => (
                  <button
                    key={v.tag}
                    type="button"
                    onClick={() => handleInsertVariable(v.tag)}
                    className="px-2 py-1 rounded bg-[#efeee8] hover:bg-[#e8e6de] text-[#1a1917] border border-[#dcd9cf] text-[10px] font-mono transition-colors"
                    title={v.label}
                  >
                    {v.tag}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#e4e2da]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-md border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] hover:bg-[#efeee8] text-xs font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-md bg-[#1a1917] text-[#fdfcf9] hover:bg-[#2c2a27] disabled:opacity-50 text-xs font-medium transition-colors"
              >
                {saving ? "Saving..." : "Save template"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
