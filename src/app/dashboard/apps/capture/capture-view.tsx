"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CaptureForm,
  CaptureAnalytics,
  FormType,
  PlacementType,
  TriggerType,
} from "@/lib/apps/capture/service";
import {
  createFormAction,
  updateFormAction,
  exportSubmissionsCSVAction,
} from "./actions";

interface CaptureViewProps {
  storeId: string;
  initialForms: CaptureForm[];
  initialAnalytics: CaptureAnalytics;
}

export function CaptureView({
  storeId,
  initialForms,
  initialAnalytics,
}: CaptureViewProps) {
  const [forms, setForms] = useState<CaptureForm[]>(initialForms);
  const [analytics, setAnalytics] = useState<CaptureAnalytics>(initialAnalytics);
  const [activeTab, setActiveTab] = useState<"forms" | "submissions" | "create">("forms");
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Form creation state
  const [formName, setFormName] = useState("");
  const [formType, setFormType] = useState<FormType>("newsletter");
  const [placementType, setPlacementType] = useState<PlacementType>("popup_modal");
  const [headline, setHeadline] = useState("Unlock 10% Off Your First Order");
  const [subheadline, setSubheadline] = useState("Join our private member list and get an instant discount code.");
  const [buttonText, setButtonText] = useState("Claim 10% Off");
  const [discountCode, setDiscountCode] = useState("WELCOME10");
  const [triggerType, setTriggerType] = useState<TriggerType>("delay");
  const [triggerValue, setTriggerValue] = useState("5");

  const handleCreateForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !headline.trim()) {
      alert("Please provide both form name and headline.");
      return;
    }

    setSaving(true);
    setStatusMessage(null);
    const res = await createFormAction(storeId, {
      name: formName,
      formType,
      headline,
      subheadline: subheadline.trim() || null,
      buttonText,
      discountCode: discountCode.trim() || null,
      placementType,
      triggerType,
      triggerValue: parseInt(triggerValue, 10) || 5,
    });
    setSaving(false);

    if (res.success && res.form) {
      setForms([res.form, ...forms]);
      setAnalytics((prev) => ({
        ...prev,
        activeFormsCount: prev.activeFormsCount + 1,
      }));
      setFormName("");
      setStatusMessage("Capture form and placement created successfully.");
      setActiveTab("forms");
    } else {
      setStatusMessage("Failed to create form: " + (res.error || "Unknown error"));
    }
  };

  const handleToggleStatus = async (form: CaptureForm) => {
    const nextStatus = form.status === "active" ? "paused" : "active";
    setSaving(true);
    const res = await updateFormAction(storeId, form.id, { status: nextStatus });
    setSaving(false);

    if (res.success && res.form) {
      setForms(forms.map((f) => (f.id === form.id ? res.form! : f)));
      setStatusMessage(`Form is now ${nextStatus}.`);
    } else {
      setStatusMessage("Failed to update status: " + (res.error || "Unknown error"));
    }
  };

  const handleExportCSV = async () => {
    setSaving(true);
    const res = await exportSubmissionsCSVAction(storeId);
    setSaving(false);

    if (res.success) {
      const blob = new Blob([res.csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `capture_submissions_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      alert("Failed to export CSV: " + (res.error || "Unknown error"));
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
            <span className="text-xs text-[#292923] font-medium">Capture</span>
          </div>
          <h1 className="text-xl font-semibold text-[#292923] mt-1 tracking-tight">
            Capture
          </h1>
          <p className="text-xs text-[#68665D] mt-0.5">
            Storefront lead capture forms, slide-in drawers, and consent audit ledger.
          </p>
        </div>

        <Link
          href="/dashboard/apps/capture"
          className="text-xs text-[#68665D] hover:text-[#292923] transition-colors self-start"
        >
          App details
        </Link>
      </div>

      {statusMessage && (
        <div className="py-2 px-3 text-xs border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]">
          {statusMessage}
        </div>
      )}

      {/* Horizontal Metric Ledger */}
      <div className="py-2.5 px-4 bg-[#FFFEFA] border border-[#E7E3D8] flex flex-wrap items-center gap-6 text-xs">
        <div>
          <span className="text-[#68665D]">Active campaigns: </span>
          <span className="font-semibold text-[#292923]">{analytics.activeFormsCount}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Total leads: </span>
          <span className="font-semibold text-[#292923]">{analytics.totalSubmissionsCount}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Consent ledger records: </span>
          <span className="font-semibold text-[#292923]">{analytics.totalConsentRecordsCount}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Compliance: </span>
          <span className="font-medium text-[#292923]">GDPR &amp; CCPA compliant</span>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="border-b border-[#E7E3D8] flex items-center gap-6 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab("forms")}
          className={`pb-2.5 transition-colors ${
            activeTab === "forms"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Active campaigns ({forms.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("submissions")}
          className={`pb-2.5 transition-colors ${
            activeTab === "submissions"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Submissions inbox ({analytics.totalSubmissionsCount})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("create")}
          className={`pb-2.5 transition-colors ${
            activeTab === "create"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Campaign builder
        </button>
      </div>

      {/* Tab: Forms List */}
      {activeTab === "forms" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#68665D]">
              Configured storefront triggers and placements with frequency capping.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab("create")}
              className="px-3 py-1.5 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors"
            >
              New campaign
            </button>
          </div>

          <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
            {forms.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#68665D]">
                No capture campaigns configured yet. Click &quot;New campaign&quot; to create a newsletter or voucher popup.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                    <th className="py-2.5 px-4 font-medium">Campaign</th>
                    <th className="py-2.5 px-4 font-medium">Headline</th>
                    <th className="py-2.5 px-4 font-medium">Placement</th>
                    <th className="py-2.5 px-4 font-medium">Incentive</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E3D8]">
                  {forms.map((form) => (
                    <tr key={form.id} className="hover:bg-[#F7F5EE]/40 transition-colors">
                      <td className="py-3 px-4 font-medium text-[#292923]">{form.name}</td>
                      <td className="py-3 px-4 text-[#68665D] truncate max-w-xs">{form.headline}</td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#68665D] capitalize">
                        {form.placement?.placement_type.replace(/_/g, " ") || "popup"}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#292923]">
                        {form.discount_code || "—"}
                      </td>
                      <td className="py-3 px-4 capitalize text-[#292923]">
                        {form.status}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(form)}
                          disabled={saving}
                          className="text-xs text-[#68665D] hover:text-[#292923] underline"
                        >
                          {form.status === "active" ? "Pause" : "Activate"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Tab: Submissions Inbox */}
      {activeTab === "submissions" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#68665D]">
              Captured subscriber leads and verifiable consent records.
            </span>
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={saving}
              className="px-3 py-1 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors disabled:opacity-50"
            >
              Export CSV
            </button>
          </div>

          <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                  <th className="py-2.5 px-4 font-medium">Date</th>
                  <th className="py-2.5 px-4 font-medium">Customer email</th>
                  <th className="py-2.5 px-4 font-medium">Consent</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium">Submitted parameters</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E3D8]">
                {analytics.recentSubmissions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-xs text-[#68665D]">
                      No leads captured yet.
                    </td>
                  </tr>
                ) : (
                  analytics.recentSubmissions.map((sub) => (
                    <tr key={sub.id} className="hover:bg-[#F7F5EE]/40 transition-colors">
                      <td className="py-3 px-4 text-[#68665D] font-mono text-[11px] whitespace-nowrap">
                        {new Date(sub.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#292923]">{sub.email}</td>
                      <td className="py-3 px-4 text-[#292923] font-mono text-[11px]">
                        {sub.consent_granted ? "Granted" : "None"}
                      </td>
                      <td className="py-3 px-4 uppercase text-[11px] text-[#68665D]">{sub.status}</td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#68665D] max-w-xs truncate">
                        {JSON.stringify(sub.submitted_data)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Campaign Builder */}
      {activeTab === "create" && (
        <form onSubmit={handleCreateForm} className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-4 max-w-2xl">
          <div className="border-b border-[#E7E3D8] pb-2">
            <h2 className="text-xs font-semibold text-[#292923]">New capture campaign</h2>
            <p className="text-xs text-[#68665D] mt-0.5">
              Configure storefront placement, trigger rules, and lead incentives.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-xs font-medium text-[#292923] mb-1">Campaign name</label>
              <input
                type="text"
                placeholder="e.g. Welcome Newsletter Popup"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#292923] mb-1">Campaign type</label>
              <select
                value={formType}
                onChange={(e) => setFormType(e.target.value as any)}
                className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
              >
                <option value="newsletter">Newsletter Subscription</option>
                <option value="discount_request">Discount Code Incentive</option>
                <option value="contact">Contact Inquiry</option>
                <option value="survey">Short Feedback Survey</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-xs font-medium text-[#292923] mb-1">Display placement</label>
              <select
                value={placementType}
                onChange={(e) => setPlacementType(e.target.value as any)}
                className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
              >
                <option value="popup_modal">Center Popup Modal</option>
                <option value="slide_in_drawer">Bottom Slide-In Drawer</option>
                <option value="announcement_bar">Top Sticky Announcement Bar</option>
                <option value="embedded_inline">Inline Embedded Form</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#292923] mb-1">Trigger rule</label>
              <select
                value={triggerType}
                onChange={(e) => setTriggerType(e.target.value as any)}
                className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
              >
                <option value="delay">Timed Delay (Seconds)</option>
                <option value="scroll_percentage">Scroll Depth (%)</option>
                <option value="exit_intent">Exit Intent (Mouse Leave)</option>
                <option value="immediate">Immediate on Page Load</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#292923] mb-1">Headline</label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#292923] mb-1">Subheadline</label>
            <input
              type="text"
              value={subheadline}
              onChange={(e) => setSubheadline(e.target.value)}
              className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-xs font-medium text-[#292923] mb-1">Button CTA text</label>
              <input
                type="text"
                value={buttonText}
                onChange={(e) => setButtonText(e.target.value)}
                className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#292923] mb-1">Incentive coupon code (optional)</label>
              <input
                type="text"
                placeholder="e.g. WELCOME10"
                value={discountCode}
                onChange={(e) => setDiscountCode(e.target.value)}
                className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923] font-mono text-xs"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E7E3D8]">
            <button
              type="button"
              onClick={() => setActiveTab("forms")}
              className="px-3 py-1.5 border border-[#E7E3D8] text-xs text-[#292923] hover:bg-[#F7F5EE] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors disabled:opacity-50"
            >
              {saving ? "Publishing..." : "Publish campaign"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
