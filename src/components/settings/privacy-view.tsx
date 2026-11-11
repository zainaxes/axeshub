"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  FileText,
  Cookie,
  UserX,
  Shield,
  Mail,
  CheckCircle2,
  ChevronRight,
  Info,
  Check,
  AlertCircle,
  Loader2,
  X,
} from "lucide-react";
import { StorePrivacySettings } from "@/lib/settings/privacy-policy-types";
import { updateStorePrivacySettings } from "@/app/dashboard/settings/privacy-policy-actions";
import { Toggle } from "@/components/ui/toggle";

interface PrivacyViewProps {
  initialSettings: StorePrivacySettings;
}

export function PrivacyView({ initialSettings }: PrivacyViewProps) {
  const [settings, setSettings] = useState<StorePrivacySettings>(initialSettings);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Modals for sub-configurations
  const [activeModal, setActiveModal] = useState<"cookie" | "opt_out" | "marketing" | null>(null);

  const showNotification = (type: "success" | "error", message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleToggleNetworkIntelligence = async () => {
    const nextVal = !settings.network_intelligence_enabled;
    setIsSaving(true);
    try {
      const res = await updateStorePrivacySettings({
        network_intelligence_enabled: nextVal,
      });
      if (res.success) {
        setSettings((prev) => ({ ...prev, network_intelligence_enabled: nextVal }));
        showNotification(
          "success",
          `Network Intelligence has been ${nextVal ? "enabled" : "disabled"}.`
        );
      } else {
        showNotification("error", res.error || "Failed to update network intelligence");
      }
    } catch {
      showNotification("error", "Network error updating setting");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveSubSettings = async (updates: Partial<StorePrivacySettings>) => {
    setIsSaving(true);
    try {
      const res = await updateStorePrivacySettings(updates);
      if (res.success) {
        setSettings((prev) => ({ ...prev, ...updates }));
        showNotification("success", "Privacy preferences updated successfully.");
        setActiveModal(null);
      } else {
        showNotification("error", res.error || "Failed to update preferences");
      }
    } catch {
      showNotification("error", "Error saving settings");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto pb-20">
      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center gap-2.5 p-3.5 rounded-xl text-xs font-medium border ${
            feedback.type === "success"
              ? "bg-[#fdfcf9] border-[#e4e2da] text-[#1a1917] dark:bg-[#1c1a18] dark:border-[#2a2724] dark:text-[#efe9de]"
              : "bg-[#fef2f2] border-[#fecaca] text-[#991b1b]"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#15803d]" strokeWidth={1.5} />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-[#991b1b]" strokeWidth={1.5} />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* SECTION 1: PRIVACY & LEGAL AUTOMATION */}
      <div className="rounded-lg border border-[#e4e2da] bg-[#fdfcf9] divide-y divide-[#e4e2da] overflow-hidden">
        {/* Privacy Policy */}
        <Link
          href="/dashboard/settings/policies"
          className="flex items-center justify-between p-4 hover:bg-[#f7f6f2] transition-colors"
        >
          <div className="flex items-start gap-3.5">
            <div className="p-2 rounded-md bg-[#efeee8] border border-[#e4e2da] text-[#5c5952] shrink-0 mt-0.5">
              <FileText className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-[#1a1917]">Privacy policy</h3>
              <p className="text-xs text-[#5c5952]">
                {settings.privacy_policy_status === "published"
                  ? "Published on your online store"
                  : settings.privacy_policy_status === "automated"
                  ? "Published on your online store (Automated)"
                  : "No policy set"}
              </p>
              <div className="pt-0.5">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#f0f7f2] text-[#166534] border border-[#cfe5d5]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#15803d]" />
                  Automated
                </span>
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#68645b] shrink-0" strokeWidth={1.5} />
        </Link>

        {/* Cookie Banner */}
        <button
          type="button"
          onClick={() => setActiveModal("cookie")}
          className="w-full flex items-center justify-between p-4 hover:bg-[#f7f6f2] transition-colors text-left"
        >
          <div className="flex items-start gap-3.5">
            <div className="p-2 rounded-md bg-[#efeee8] border border-[#e4e2da] text-[#5c5952] shrink-0 mt-0.5">
              <Cookie className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-[#1a1917]">Cookie banner</h3>
              <p className="text-xs text-[#5c5952]">
                {settings.cookie_banner_enabled
                  ? `Active for ${settings.cookie_banner_regions.join(", ")}`
                  : "Not required for regions you are selling in"}
              </p>
              <div className="pt-0.5">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#f0f7f2] text-[#166534] border border-[#cfe5d5]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#15803d]" />
                  Automated
                </span>
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#68645b] shrink-0" strokeWidth={1.5} />
        </button>

        {/* Data Sharing Opt Out Page */}
        <button
          type="button"
          onClick={() => setActiveModal("opt_out")}
          className="w-full flex items-center justify-between p-4 hover:bg-[#f7f6f2] transition-colors text-left"
        >
          <div className="flex items-start gap-3.5">
            <div className="p-2 rounded-md bg-[#efeee8] border border-[#e4e2da] text-[#5c5952] shrink-0 mt-0.5">
              <UserX className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-[#1a1917]">Data sharing opt-out page</h3>
              <p className="text-xs text-[#5c5952]">
                {settings.data_sharing_opt_out_enabled
                  ? `Configured for ${settings.data_sharing_opt_out_regions.join(", ")} (CCPA/CPRA)`
                  : "Not required for regions you are selling in"}
              </p>
              <div className="pt-0.5">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#f0f7f2] text-[#166534] border border-[#cfe5d5]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#15803d]" />
                  Automated
                </span>
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#68645b] shrink-0" strokeWidth={1.5} />
        </button>
      </div>

      {/* SECTION 2: NETWORK INTELLIGENCE */}
      <div className="rounded-lg border border-[#e4e2da] bg-[#fdfcf9] p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-md bg-[#efeee8] border border-[#e4e2da] text-[#1a1917] shrink-0">
              <Shield className="w-5 h-5 text-[#5c5952]" strokeWidth={1.5} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#1a1917]">Axes Hub Network Intelligence</h3>
              <div className="pt-0.5">
                {settings.network_intelligence_enabled ? (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#166534]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#15803d]" />
                    Enabled
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#68645b]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#68645b]" />
                    Disabled
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleNetworkIntelligence}
            disabled={isSaving}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md border transition-colors ${
              settings.network_intelligence_enabled
                ? "border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] hover:bg-[#efeee8]"
                : "bg-[#1a1917] border-[#1a1917] text-[#fdfcf9] hover:bg-[#2c2a27]"
            }`}
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} />
            ) : settings.network_intelligence_enabled ? (
              "Disable"
            ) : (
              "Enable"
            )}
          </button>
        </div>

        <p className="text-xs text-[#5c5952] leading-relaxed">
          Your customer data is securely used with other Axes Hub data to improve products, ad targeting, and personalization for your store as described in the{" "}
          <Link href="/dashboard/settings/policies" className="underline text-[#1a1917] hover:text-[#5c5952]">
            Additional Services Terms
          </Link>
          .<br />
          <strong className="text-[#1a1917] font-medium">No other merchant can see your data.</strong>
        </p>
      </div>

      {/* SECTION 3: MARKETING SETTINGS */}
      <div className="space-y-3">
        <div className="flex items-center gap-1.5 px-1">
          <h2 className="text-sm font-semibold text-[#1a1917]">Marketing settings</h2>
          <span title="Controls how marketing consents are presented during checkout." className="cursor-help">
            <Info className="w-3.5 h-3.5 text-[#68645b]" strokeWidth={1.5} />
          </span>
        </div>

        <div className="rounded-lg border border-[#e4e2da] bg-[#fdfcf9] divide-y divide-[#e4e2da] overflow-hidden">
          {/* E-mail and SMS marketing in checkout */}
          <button
            type="button"
            onClick={() => setActiveModal("marketing")}
            className="w-full flex items-center justify-between p-4 hover:bg-[#f7f6f2] transition-colors text-left"
          >
            <div className="flex items-start gap-3.5">
              <div className="p-2 rounded-md bg-[#efeee8] border border-[#e4e2da] text-[#5c5952] shrink-0 mt-0.5">
                <Mail className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-[#1a1917]">Email and SMS marketing in checkout</h3>
                <p className="text-xs text-[#5c5952]">
                  Ask your customers for their marketing preferences
                </p>
                <div className="flex items-center gap-2 pt-0.5 text-[11px] text-[#68645b]">
                  <span>Email: {settings.marketing_email_checkout_enabled ? "Enabled" : "Disabled"}</span>
                  <span>•</span>
                  <span>SMS: {settings.marketing_sms_checkout_enabled ? "Enabled" : "Disabled"}</span>
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#68645b] shrink-0" strokeWidth={1.5} />
          </button>

          {/* Double opt-in for marketing */}
          <div className="flex items-center justify-between p-4">
            <div className="flex items-start gap-3.5">
              <div className="p-2 rounded-md bg-[#efeee8] border border-[#e4e2da] text-[#5c5952] shrink-0 mt-0.5">
                <CheckCircle2 className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <div className="space-y-0.5">
                <h3 className="text-sm font-semibold text-[#1a1917]">Double opt-in for marketing</h3>
                <p className="text-xs text-[#5c5952]">
                  Ask your customers to confirm their contact preferences via automated email
                </p>
              </div>
            </div>

            <div className="shrink-0 ml-4">
              <Toggle
                checked={settings.marketing_double_opt_in_enabled}
                onChange={(checked) =>
                  handleSaveSubSettings({ marketing_double_opt_in_enabled: checked })
                }
                disabled={isSaving}
                label="Double opt-in for marketing"
              />
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================================== */}
      {/* MODAL 1: COOKIE BANNER CONFIGURATION */}
      {/* ============================================================================== */}
      {activeModal === "cookie" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#161513]/50">
          <div className="bg-[#fdfcf9] border border-[#dcd9cf] rounded-lg w-full max-w-md shadow-xl p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#e4e2da]">
              <div className="flex items-center gap-2">
                <Cookie className="w-5 h-5 text-[#5c5952]" strokeWidth={1.5} />
                <h3 className="text-base font-semibold text-[#1a1917]">Cookie banner configuration</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Close modal"
                className="p-1 rounded-md text-[#68645b] hover:text-[#1a1917] hover:bg-[#efeee8] transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="space-y-4">
              <label className="flex items-center justify-between p-3 rounded-md bg-[#f7f6f2] border border-[#e4e2da] cursor-pointer">
                <span className="text-xs font-medium text-[#1a1917]">Display banner to visitors</span>
                <input
                  type="checkbox"
                  checked={settings.cookie_banner_enabled}
                  onChange={(e) =>
                    setSettings((p) => ({ ...p, cookie_banner_enabled: e.target.checked }))
                  }
                  className="rounded border-[#dcd9cf] accent-[#1a1917]"
                />
              </label>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#1a1917]">Banner placement</label>
                <select
                  value={settings.cookie_banner_position}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      cookie_banner_position: e.target.value as any,
                    }))
                  }
                  className="w-full px-3 py-2 text-xs rounded-md border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] focus:outline-none focus:border-[#1a1917]"
                >
                  <option value="bottom">Bottom floating bar</option>
                  <option value="top">Top notice strip</option>
                  <option value="modal">Center modal dialog</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-[#1a1917]">Regional applicability</label>
                <p className="text-[11px] text-[#5c5952]">
                  Select jurisdictions where consent banners are automatically triggered.
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs text-[#1a1917]">
                  {["EU", "EEA", "UK", "CA", "US-CA"].map((region) => (
                    <label
                      key={region}
                      className="flex items-center gap-2 p-2.5 rounded-md border border-[#e4e2da] bg-[#fdfcf9] hover:bg-[#f7f6f2] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={settings.cookie_banner_regions.includes(region)}
                        onChange={(e) => {
                          const updated = e.target.checked
                            ? [...settings.cookie_banner_regions, region]
                            : settings.cookie_banner_regions.filter((r) => r !== region);
                          setSettings((p) => ({ ...p, cookie_banner_regions: updated }));
                        }}
                        className="rounded border-[#dcd9cf] accent-[#1a1917]"
                      />
                      <span>{region}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#e4e2da]">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-3.5 py-1.5 text-xs font-medium rounded-md border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] hover:bg-[#efeee8] transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  handleSaveSubSettings({
                    cookie_banner_enabled: settings.cookie_banner_enabled,
                    cookie_banner_position: settings.cookie_banner_position,
                    cookie_banner_regions: settings.cookie_banner_regions,
                  })
                }
                disabled={isSaving}
                className="px-4 py-1.5 text-xs font-medium rounded-md bg-[#1a1917] text-[#fdfcf9] hover:bg-[#2c2a27] disabled:opacity-50 flex items-center gap-1.5 transition-colors"
              >
                {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} />}
                Save changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================================== */}
      {/* MODAL 2: DATA SHARING OPT OUT */}
      {/* ============================================================================== */}
      {activeModal === "opt_out" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#161513]/50">
          <div className="bg-[#fdfcf9] border border-[#dcd9cf] rounded-lg w-full max-w-md shadow-xl p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#e4e2da]">
              <div className="flex items-center gap-2">
                <UserX className="w-5 h-5 text-[#5c5952]" strokeWidth={1.5} />
                <h3 className="text-base font-semibold text-[#1a1917]">Data sharing opt-out page</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Close modal"
                className="p-1 rounded-md text-[#68645b] hover:text-[#1a1917] hover:bg-[#efeee8] transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="space-y-4">
              <label className="flex items-center justify-between p-3 rounded-md bg-[#f7f6f2] border border-[#e4e2da] cursor-pointer">
                <span className="text-xs font-medium text-[#1a1917]">
                  Publish &quot;Do Not Sell My Info&quot; opt-out form
                </span>
                <input
                  type="checkbox"
                  checked={settings.data_sharing_opt_out_enabled}
                  onChange={(e) =>
                    setSettings((p) => ({ ...p, data_sharing_opt_out_enabled: e.target.checked }))
                  }
                  className="rounded border-[#dcd9cf] accent-[#1a1917]"
                />
              </label>

              <div className="space-y-2">
                <label className="text-xs font-medium text-[#1a1917]">Statutory jurisdictions</label>
                <p className="text-[11px] text-[#5c5952]">
                  Regions requiring explicit opt-out links under state privacy legislations.
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs text-[#1a1917]">
                  {["US-CA", "US-VA", "US-CO", "US-CT", "US-UT"].map((region) => (
                    <label
                      key={region}
                      className="flex items-center gap-2 p-2.5 rounded-md border border-[#e4e2da] bg-[#fdfcf9] hover:bg-[#f7f6f2] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={settings.data_sharing_opt_out_regions.includes(region)}
                        onChange={(e) => {
                          const updated = e.target.checked
                            ? [...settings.data_sharing_opt_out_regions, region]
                            : settings.data_sharing_opt_out_regions.filter((r) => r !== region);
                          setSettings((p) => ({ ...p, data_sharing_opt_out_regions: updated }));
                        }}
                        className="rounded border-[#dcd9cf] accent-[#1a1917]"
                      />
                      <span>{region}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#e4e2da]">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-3.5 py-1.5 text-xs font-medium rounded-md border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] hover:bg-[#efeee8] transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  handleSaveSubSettings({
                    data_sharing_opt_out_enabled: settings.data_sharing_opt_out_enabled,
                    data_sharing_opt_out_regions: settings.data_sharing_opt_out_regions,
                  })
                }
                disabled={isSaving}
                className="px-4 py-1.5 text-xs font-medium rounded-md bg-[#1a1917] text-[#fdfcf9] hover:bg-[#2c2a27] disabled:opacity-50 flex items-center gap-1.5 transition-colors"
              >
                {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} />}
                Save changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================================== */}
      {/* MODAL 3: MARKETING CHECKOUT OPTIONS */}
      {/* ============================================================================== */}
      {activeModal === "marketing" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#161513]/50">
          <div className="bg-[#fdfcf9] border border-[#dcd9cf] rounded-lg w-full max-w-md shadow-xl p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#e4e2da]">
              <div className="flex items-center gap-2">
                <Mail className="w-5 h-5 text-[#5c5952]" strokeWidth={1.5} />
                <h3 className="text-base font-semibold text-[#1a1917]">Marketing at checkout</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Close modal"
                className="p-1 rounded-md text-[#68645b] hover:text-[#1a1917] hover:bg-[#efeee8] transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="space-y-4">
              <label className="flex items-center justify-between p-3 rounded-md bg-[#f7f6f2] border border-[#e4e2da] cursor-pointer">
                <div>
                  <h4 className="text-xs font-semibold text-[#1a1917]">Email marketing checkbox</h4>
                  <p className="text-[11px] text-[#5c5952]">
                    Display newsletter subscription opt-in checkbox at checkout.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.marketing_email_checkout_enabled}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      marketing_email_checkout_enabled: e.target.checked,
                    }))
                  }
                  className="rounded border-[#dcd9cf] accent-[#1a1917]"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-md bg-[#f7f6f2] border border-[#e4e2da] cursor-pointer">
                <div>
                  <h4 className="text-xs font-semibold text-[#1a1917]">SMS marketing checkbox</h4>
                  <p className="text-[11px] text-[#5c5952]">
                    Collect customer consent for promotional SMS alerts and deals.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.marketing_sms_checkout_enabled}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      marketing_sms_checkout_enabled: e.target.checked,
                    }))
                  }
                  className="rounded border-[#dcd9cf] accent-[#1a1917]"
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#e4e2da]">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-3.5 py-1.5 text-xs font-medium rounded-md border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] hover:bg-[#efeee8] transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  handleSaveSubSettings({
                    marketing_email_checkout_enabled: settings.marketing_email_checkout_enabled,
                    marketing_sms_checkout_enabled: settings.marketing_sms_checkout_enabled,
                  })
                }
                disabled={isSaving}
                className="px-4 py-1.5 text-xs font-medium rounded-md bg-[#1a1917] text-[#fdfcf9] hover:bg-[#2c2a27] disabled:opacity-50 flex items-center gap-1.5 transition-colors"
              >
                {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} />}
                Save changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
