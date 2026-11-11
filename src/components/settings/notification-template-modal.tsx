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
      <div className="space-y-4 p-4 rounded-lg border border-[#a59cb0] bg-[#bbb4c4]/50">
        <div className="space-y-1 pb-3 border-b border-[#a59cb0]">
          <span className="text-[11px] text-[#3d3745] font-medium">
            Subject line
          </span>
          <p className="text-sm font-semibold text-[#000000]">{previewSubject}</p>
        </div>
        <div className="space-y-1">
          <span className="text-[11px] text-[#3d3745] font-medium">
            Email message
          </span>
          <div className="text-xs text-[#000000] leading-relaxed whitespace-pre-wrap p-3 rounded-md bg-[#d6d1dc] border border-[#a59cb0] font-sans">
            {previewBody}
          </div>
        </div>

        {smsBody && (
          <div className="space-y-1 pt-2 border-t border-[#a59cb0]">
          <span className="text-[11px] text-[#3d3745] font-medium">
              SMS and WhatsApp preview
            </span>
            <div className="text-xs text-[#000000] p-3 rounded-md bg-[#d6d1dc] border border-[#a59cb0] font-mono tabular-nums">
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/50 p-4 overflow-y-auto">
      <div className="bg-[#d6d1dc] border border-[#968da3] rounded-lg shadow-xl max-w-2xl w-full p-6 space-y-5 my-8">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#a59cb0] pb-3">
          <div>
            <h3 className="font-semibold text-[#000000] text-base flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#1f1c24]" strokeWidth={1.5} />
              {template.title}
            </h3>
            <p className="text-xs text-[#1f1c24] mt-0.5">{template.description}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 rounded-md text-[#3d3745] hover:text-[#000000] hover:bg-[#bbb4c4] transition-colors"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-md bg-[#dfc5cc] border border-[#b98390] text-[#7f1d1d] text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
        )}

        {/* Tab switcher */}
        <div className="flex items-center gap-2 border-b border-[#a59cb0] pb-2">
          <button
            type="button"
            onClick={() => setActiveTab("email")}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 ${activeTab === "email"
                ? "bg-[#000000] text-[#e1dde7]"
                : "text-[#1f1c24] hover:text-[#000000] hover:bg-[#bbb4c4]"
              }`}
          >
            <Mail className="w-3.5 h-3.5" strokeWidth={1.5} />
            Email template
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("sms")}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 ${activeTab === "sms"
                ? "bg-[#000000] text-[#e1dde7]"
                : "text-[#1f1c24] hover:text-[#000000] hover:bg-[#bbb4c4]"
              }`}
          >
            <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.5} />
            SMS / Mobile
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("preview")}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 ${activeTab === "preview"
                ? "bg-[#000000] text-[#e1dde7]"
                : "text-[#1f1c24] hover:text-[#000000] hover:bg-[#bbb4c4]"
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
                  <label className="text-xs font-medium text-[#000000] block mb-1">
                    Email subject line
                  </label>
                  <input
                    type="text"
                    required
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] text-xs focus:outline-none focus:border-[#000000]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-[#000000]">
                      Email body (supports HTML and liquid tags)
                    </label>
                    <span className="text-[11px] text-[#3d3745]">HTML / Plain text</span>
                  </div>
                  <textarea
                    rows={6}
                    required
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] text-xs font-mono focus:outline-none focus:border-[#000000] leading-relaxed"
                  />
                </div>
              </>
            )}

            {activeTab === "sms" && (
              <div>
                <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-[#000000]">
                    SMS / Mobile notification body
                  </label>
                  <span className="text-[11px] text-[#3d3745] font-mono tabular-nums">
                    {smsBody.length} chars (~{Math.ceil((smsBody.length || 1) / 160)} SMS segment)
                  </span>
                </div>
                <textarea
                  rows={4}
                  value={smsBody}
                  onChange={(e) => setSmsBody(e.target.value)}
                  placeholder="Optional short message template for SMS or WhatsApp..."
                    className="w-full px-3 py-2 rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] text-xs font-mono focus:outline-none focus:border-[#000000] leading-relaxed"
                />
              </div>
            )}

            {/* Template Variables Helper */}
            <div className="space-y-2 pt-2 border-t border-[#a59cb0]">
              <span className="text-[11px] text-[#1f1c24] font-medium flex items-center gap-1.5">
                <Code className="w-3.5 h-3.5 text-[#3d3745]" strokeWidth={1.5} /> Insert template variable:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {availableVariables.map((v) => (
                  <button
                    key={v.tag}
                    type="button"
                    onClick={() => handleInsertVariable(v.tag)}
                    className="px-2 py-1 rounded bg-[#bbb4c4] hover:bg-[#bbb4c4] text-[#000000] border border-[#968da3] text-[10px] font-mono transition-colors"
                    title={v.label}
                  >
                    {v.tag}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#a59cb0]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] hover:bg-[#bbb4c4] text-xs font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-md bg-[#000000] text-[#e1dde7] hover:bg-[#1d1a22] disabled:opacity-50 text-xs font-medium transition-colors"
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
