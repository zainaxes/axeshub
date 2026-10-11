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
  Sliders,
  Globe,
  Lock,
} from "lucide-react";
import { StorePrivacySettings } from "@/lib/settings/privacy-policy-types";
import { updateStorePrivacySettings } from "@/app/dashboard/settings/privacy-policy-actions";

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
              ? "bg-[#e9e9e0]/80 border-[#d6d6cb] text-[#111111] dark:text-neutral-200 dark:bg-neutral-800/30 dark:border-neutral-700 dark:text-neutral-300"
              : "bg-red-50/80 border-red-200 text-red-800 dark:bg-red-950/30 dark:border-red-800/50 dark:text-red-300"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-neutral-900 dark:text-neutral-100 dark:text-neutral-300" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* SECTION 1: PRIVACY & LEGAL AUTOMATION */}
      <div className="rounded-2xl border border-border bg-card shadow-sm divide-y divide-border/60 overflow-hidden">
        {/* Privacy Policy */}
        <Link
          href="/dashboard/settings/policies"
          className="flex items-center justify-between p-4 hover:bg-muted/40 transition-colors group"
        >
          <div className="flex items-start gap-3.5">
            <div className="p-2 rounded-xl bg-muted/60 text-foreground shrink-0 mt-0.5">
              <FileText className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-foreground">Privacy policy</h3>
              <p className="text-xs text-muted-foreground">
                {settings.privacy_policy_status === "published"
                  ? "Published on your online store"
                  : settings.privacy_policy_status === "automated"
                  ? "Published on your online store (Automated)"
                  : "No policy set"}
              </p>
              <div className="pt-0.5">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#e9e9e0] text-neutral-900 dark:text-neutral-100 dark:text-neutral-300 border border-[#d6d6cb]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#e9e9e0]0" />
                  Automated
                </span>
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform shrink-0" />
        </Link>

        {/* Cookie Banner */}
        <button
          type="button"
          onClick={() => setActiveModal("cookie")}
          className="w-full flex items-center justify-between p-4 hover:bg-muted/40 transition-colors group text-left"
        >
          <div className="flex items-start gap-3.5">
            <div className="p-2 rounded-xl bg-muted/60 text-foreground shrink-0 mt-0.5">
              <Cookie className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-foreground">Cookie banner</h3>
              <p className="text-xs text-muted-foreground">
                {settings.cookie_banner_enabled
                  ? `Active for ${settings.cookie_banner_regions.join(", ")}`
                  : "Not required for regions you're selling in"}
              </p>
              <div className="pt-0.5">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#e9e9e0] text-neutral-900 dark:text-neutral-100 dark:text-neutral-300 border border-[#d6d6cb]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#e9e9e0]0" />
                  Automated
                </span>
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform shrink-0" />
        </button>

        {/* Data Sharing Opt Out Page */}
        <button
          type="button"
          onClick={() => setActiveModal("opt_out")}
          className="w-full flex items-center justify-between p-4 hover:bg-muted/40 transition-colors group text-left"
        >
          <div className="flex items-start gap-3.5">
            <div className="p-2 rounded-xl bg-muted/60 text-foreground shrink-0 mt-0.5">
              <UserX className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-foreground">Data sharing opt out page</h3>
              <p className="text-xs text-muted-foreground">
                {settings.data_sharing_opt_out_enabled
                  ? `Configured for ${settings.data_sharing_opt_out_regions.join(", ")} (CCPA/CPRA)`
                  : "Not required for regions you're selling in"}
              </p>
              <div className="pt-0.5">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#e9e9e0] text-neutral-900 dark:text-neutral-100 dark:text-neutral-300 border border-[#d6d6cb]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#e9e9e0]0" />
                  Automated
                </span>
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform shrink-0" />
        </button>
      </div>

      {/* SECTION 2: NETWORK INTELLIGENCE (Task 64) */}
      <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-sm space-y-3.5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[#e9e9e0] text-neutral-900 dark:text-neutral-100 dark:text-neutral-300 shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">zedot Network Intelligence</h3>
              <div className="pt-0.5">
                {settings.network_intelligence_enabled ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-900 dark:text-neutral-100 dark:text-neutral-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#e9e9e0]0" />
                    Enabled
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                    <span className="w-1.5 h-1.5 rounded-full bg-neutral-400" />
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
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-all ${
              settings.network_intelligence_enabled
                ? "border-border text-foreground hover:bg-muted"
                : "bg-neutral-900 dark:bg-neutral-100 border-neutral-900 dark:border-neutral-100 text-white hover:bg-neutral-800"
            }`}
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : settings.network_intelligence_enabled ? (
              "Disable"
            ) : (
              "Enable"
            )}
          </button>
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed">
          Your customer data is securely used with other zedot data to improve products, ad targeting, and personalization for your store as described in the{" "}
          <Link href="/dashboard/settings/policies" className="underline hover:text-foreground">
            Additional Services Terms
          </Link>
          .<br />
          <strong className="text-foreground font-medium">No other merchant can see your data.</strong>
        </p>
      </div>

      {/* SECTION 3: MARKETING SETTINGS (Task 65) */}
      <div className="space-y-3">
        <div className="flex items-center gap-1.5 px-1">
          <h2 className="text-sm font-semibold text-foreground">Marketing settings</h2>
          <span title="Controls how marketing consents are presented during checkout." className="cursor-help">
            <Info className="w-3.5 h-3.5 text-muted-foreground" />
          </span>
        </div>

        <div className="rounded-2xl border border-border bg-card shadow-sm divide-y divide-border/60 overflow-hidden">
          {/* E-mail and SMS marketing in checkout */}
          <button
            type="button"
            onClick={() => setActiveModal("marketing")}
            className="w-full flex items-center justify-between p-4 hover:bg-muted/40 transition-colors group text-left"
          >
            <div className="flex items-start gap-3.5">
              <div className="p-2 rounded-xl bg-muted/60 text-foreground shrink-0 mt-0.5">
                <Mail className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-foreground">E-mail and SMS marketing in checkout</h3>
                <p className="text-xs text-muted-foreground">
                  Ask your customers for their marketing preferences
                </p>
                <div className="flex items-center gap-2 pt-0.5 text-[11px] text-muted-foreground">
                  <span>Email: {settings.marketing_email_checkout_enabled ? "Enabled" : "Disabled"}</span>
                  <span>•</span>
                  <span>SMS: {settings.marketing_sms_checkout_enabled ? "Enabled" : "Disabled"}</span>
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform shrink-0" />
          </button>

          {/* Double opt-in for marketing */}
          <div className="flex items-center justify-between p-4">
            <div className="flex items-start gap-3.5">
              <div className="p-2 rounded-xl bg-muted/60 text-foreground shrink-0 mt-0.5">
                <CheckCircle2 className="w-5 h-5 text-muted-foreground" />
              </div>
              <div className="space-y-0.5">
                <h3 className="text-sm font-semibold text-foreground">Double opt-in for marketing</h3>
                <p className="text-xs text-muted-foreground">
                  Ask your customers to confirm their contact preferences via automated email
                </p>
              </div>
            </div>

            <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-4">
              <input
                type="checkbox"
                checked={settings.marketing_double_opt_in_enabled}
                onChange={(e) =>
                  handleSaveSubSettings({ marketing_double_opt_in_enabled: e.target.checked })
                }
                disabled={isSaving}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-border after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-neutral-900 dark:bg-neutral-100"></div>
            </label>
          </div>
        </div>
      </div>

      {/* ============================================================================== */}
      {/* MODAL 1: COOKIE BANNER CONFIGURATION (Task 62) */}
      {/* ============================================================================== */}
      {activeModal === "cookie" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-card border border-border rounded-2xl w-full max-w-md shadow-2xl p-6 space-y-5 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <Cookie className="w-5 h-5 text-neutral-900 dark:text-neutral-100 dark:text-neutral-300" />
                <h3 className="text-base font-semibold text-foreground">Cookie Banner Configuration</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="text-muted-foreground hover:text-foreground text-sm font-medium"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border">
                <span className="text-xs font-medium text-foreground">Display banner to visitors</span>
                <input
                  type="checkbox"
                  checked={settings.cookie_banner_enabled}
                  onChange={(e) =>
                    setSettings((p) => ({ ...p, cookie_banner_enabled: e.target.checked }))
                  }
                  className="rounded border-border text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Banner Placement</label>
                <select
                  value={settings.cookie_banner_position}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      cookie_banner_position: e.target.value as any,
                    }))
                  }
                  className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-card text-foreground focus:ring-2 focus:ring-neutral-400"
                >
                  <option value="bottom">Bottom Floating Bar</option>
                  <option value="top">Top Notice Strip</option>
                  <option value="modal">Center Modal Dialog</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-foreground">Regional Applicability</label>
                <p className="text-[11px] text-muted-foreground">
                  Select jurisdictions where consent banners are automatically triggered.
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {["EU", "EEA", "UK", "CA", "US-CA"].map((region) => (
                    <label
                      key={region}
                      className="flex items-center gap-2 p-2.5 rounded-xl border border-border hover:bg-muted/30 cursor-pointer"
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
                        className="rounded border-border text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
                      />
                      <span>{region}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-3.5 py-1.5 text-xs font-medium rounded-xl border border-border hover:bg-muted"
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
                className="px-4 py-1.5 text-xs font-semibold rounded-xl bg-neutral-900 dark:bg-neutral-100 text-white hover:bg-neutral-800 flex items-center gap-1.5"
              >
                {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================================== */}
      {/* MODAL 2: DATA SHARING OPT OUT (Task 63) */}
      {/* ============================================================================== */}
      {activeModal === "opt_out" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-card border border-border rounded-2xl w-full max-w-md shadow-2xl p-6 space-y-5 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <UserX className="w-5 h-5 text-neutral-900 dark:text-neutral-100 dark:text-neutral-300" />
                <h3 className="text-base font-semibold text-foreground">Data Sharing Opt-Out Page</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="text-muted-foreground hover:text-foreground text-sm font-medium"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border">
                <span className="text-xs font-medium text-foreground">
                  Publish "Do Not Sell My Info" Opt-Out Form
                </span>
                <input
                  type="checkbox"
                  checked={settings.data_sharing_opt_out_enabled}
                  onChange={(e) =>
                    setSettings((p) => ({ ...p, data_sharing_opt_out_enabled: e.target.checked }))
                  }
                  className="rounded border-border text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-foreground">Statutory Jurisdictions</label>
                <p className="text-[11px] text-muted-foreground">
                  Regions requiring explicit opt-out links under state privacy legislations.
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {["US-CA", "US-VA", "US-CO", "US-CT", "US-UT"].map((region) => (
                    <label
                      key={region}
                      className="flex items-center gap-2 p-2.5 rounded-xl border border-border hover:bg-muted/30 cursor-pointer"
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
                        className="rounded border-border text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
                      />
                      <span>{region}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-3.5 py-1.5 text-xs font-medium rounded-xl border border-border hover:bg-muted"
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
                className="px-4 py-1.5 text-xs font-semibold rounded-xl bg-neutral-900 dark:bg-neutral-100 text-white hover:bg-neutral-800 flex items-center gap-1.5"
              >
                {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================================== */}
      {/* MODAL 3: MARKETING CHECKOUT OPTIONS (Task 65) */}
      {/* ============================================================================== */}
      {activeModal === "marketing" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-card border border-border rounded-2xl w-full max-w-md shadow-2xl p-6 space-y-5 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <Mail className="w-5 h-5 text-neutral-900 dark:text-neutral-100 dark:text-neutral-300" />
                <h3 className="text-base font-semibold text-foreground">Marketing at Checkout</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="text-muted-foreground hover:text-foreground text-sm font-medium"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <label className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border cursor-pointer">
                <div>
                  <h4 className="text-xs font-semibold text-foreground">Email marketing checkbox</h4>
                  <p className="text-[11px] text-muted-foreground">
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
                  className="rounded border-border text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border cursor-pointer">
                <div>
                  <h4 className="text-xs font-semibold text-foreground">SMS marketing checkbox</h4>
                  <p className="text-[11px] text-muted-foreground">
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
                  className="rounded border-border text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-3.5 py-1.5 text-xs font-medium rounded-xl border border-border hover:bg-muted"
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
                className="px-4 py-1.5 text-xs font-semibold rounded-xl bg-neutral-900 dark:bg-neutral-100 text-white hover:bg-neutral-800 flex items-center gap-1.5"
              >
                {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
