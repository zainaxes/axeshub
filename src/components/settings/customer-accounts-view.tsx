"use client";

import React, { useState } from "react";
import { CustomerAccountSettings } from "@/lib/settings/checkout-payment-types";
import { updateCustomerAccountSettings } from "@/app/dashboard/settings/checkout-actions";
import {
  Users,
  KeyRound,
  Copy,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Coins,
  ShieldCheck,
  UserCheck,
} from "lucide-react";

interface CustomerAccountsViewProps {
  initialSettings: CustomerAccountSettings;
  storeSlug: string;
}

export function CustomerAccountsView({
  initialSettings,
  storeSlug,
}: CustomerAccountsViewProps) {
  // F1: Sign-in links
  const [signInLinksEnabled, setSignInLinksEnabled] = useState(
    initialSettings.customer_accounts_sign_in_links_enabled ?? true
  );

  // F2: Version ('classic' | 'new')
  const [accountsVersion, setAccountsVersion] = useState<"classic" | "new">(
    initialSettings.customer_accounts_version || "new"
  );

  // F6: Account URL
  const [accountUrl, setAccountUrl] = useState(
    initialSettings.customer_accounts_url || "/account"
  );

  // F4: Self-serve returns
  const [selfServeReturns, setSelfServeReturns] = useState(
    initialSettings.customer_accounts_self_serve_returns ?? true
  );

  // F5: Store credit visibility & spending
  const [storeCreditVisible, setStoreCreditVisible] = useState(
    initialSettings.customer_accounts_store_credit_visible ?? true
  );

  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showStatus = (type: "success" | "error", text: string) => {
    setStatusMessage({ type, text });
    setTimeout(() => setStatusMessage(null), 5000);
  };

  const handleCopyUrl = () => {
    const fullUrl = `${window.location.origin}${accountUrl.startsWith("/") ? "" : "/"}${accountUrl}`;
    navigator.clipboard.writeText(fullUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const res = await updateCustomerAccountSettings({
      customer_accounts_sign_in_links_enabled: signInLinksEnabled,
      customer_accounts_version: accountsVersion,
      customer_accounts_url: accountUrl,
      customer_accounts_self_serve_returns: selfServeReturns,
      customer_accounts_store_credit_visible: storeCreditVisible,
    });

    setSaving(false);

    if (res.success) {
      showStatus("success", "Customer accounts preferences updated successfully.");
    } else {
      showStatus("error", res.error || "Failed to update customer accounts settings.");
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl pb-16">
      {/* Status banner */}
      {statusMessage && (
        <div
          className={`p-3.5 rounded-xl flex items-center gap-2.5 border text-xs font-medium ${
            statusMessage.type === "success"
              ? "bg-[#f0f7f2] border-[#cfe5d5] text-[#166534]"
              : "bg-[#fef2f2] border-[#fecaca] text-[#991b1b]"
          }`}
        >
          {statusMessage.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#15803d]" strokeWidth={1.5} />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-[#991b1b]" strokeWidth={1.5} />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* F1. SIGN-IN LINKS & STOREFRONT VISIBILITY */}
      <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-5 space-y-4">
        <div className="border-b border-[#e4e2da] pb-3">
          <h2 className="text-sm font-semibold text-[#1a1917] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#5c5952]" strokeWidth={1.5} />
            Customer account access
          </h2>
          <p className="text-xs text-[#5c5952] mt-0.5">
            Configure how customers access accounts from your online storefront and checkout.
          </p>
        </div>

        <div className="flex items-start justify-between p-4 rounded-xl border border-[#e4e2da] bg-[#f7f6f2]/60 gap-4">
          <div className="space-y-1">
            <label
              htmlFor="signin_links_toggle"
              className="text-xs font-medium text-[#1a1917] cursor-pointer block"
            >
              Show sign-in links in online store header and checkout
            </label>
            <p className="text-xs text-[#5c5952] leading-relaxed">
              When enabled, an account icon or Sign in link appears in the navigation bar, mobile drawer, and checkout header.
            </p>
          </div>
          <input
            type="checkbox"
            id="signin_links_toggle"
            checked={signInLinksEnabled}
            onChange={(e) => setSignInLinksEnabled(e.target.checked)}
            className="mt-1 h-4 w-4 rounded accent-[#1a1917]"
          />
        </div>
      </div>

      {/* F2 & F3. CUSTOMER ACCOUNTS VERSION & AUTHENTICATION */}
      <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-5 space-y-4">
        <div className="border-b border-[#e4e2da] pb-3">
          <h2 className="text-sm font-semibold text-[#1a1917] flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#5c5952]" strokeWidth={1.5} />
            Customer accounts experience
          </h2>
          <p className="text-xs text-[#5c5952] mt-0.5">
            Choose between passwordless one-time verification codes or password logins.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div
            onClick={() => setAccountsVersion("new")}
            className={`p-4 rounded-xl border cursor-pointer transition-colors ${
              accountsVersion === "new"
                ? "border-[#15803d] bg-[#f0f7f2]/50 ring-1 ring-[#15803d]"
                : "border-[#e4e2da] bg-[#f7f6f2]/50 hover:bg-[#efeee8]/70"
            }`}
          >
            <div className="flex items-start gap-3">
              <input
                type="radio"
                name="accounts_version"
                checked={accountsVersion === "new"}
                onChange={() => setAccountsVersion("new")}
                className="mt-1 h-4 w-4 accent-[#15803d]"
              />
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-[#1a1917] text-xs">
                    New customer accounts
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#f0f7f2] text-[#166534] border border-[#cfe5d5]">
                    Recommended
                  </span>
                </div>
                <p className="text-xs text-[#5c5952] leading-relaxed">
                  Customers sign in with a 6-digit one-time code sent by email or phone, avoiding forgotten passwords.
                </p>
              </div>
            </div>
          </div>

          <div
            onClick={() => setAccountsVersion("classic")}
            className={`p-4 rounded-xl border cursor-pointer transition-colors ${
              accountsVersion === "classic"
                ? "border-[#1a1917] bg-[#efeee8]/60 ring-1 ring-[#1a1917]"
                : "border-[#e4e2da] bg-[#f7f6f2]/50 hover:bg-[#efeee8]/70"
            }`}
          >
            <div className="flex items-start gap-3">
              <input
                type="radio"
                name="accounts_version"
                checked={accountsVersion === "classic"}
                onChange={() => setAccountsVersion("classic")}
                className="mt-1 h-4 w-4 accent-[#1a1917]"
              />
              <div className="space-y-1.5">
                <span className="font-semibold text-[#1a1917] text-xs block">
                  Classic customer accounts
                </span>
                <p className="text-xs text-[#5c5952] leading-relaxed">
                  Customers create and manage a traditional email and password login across standard theme forms.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* F4 & F5. SELF-SERVICE RETURNS & STORE CREDIT */}
      <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-5 space-y-4">
        <div className="border-b border-[#e4e2da] pb-3">
          <h2 className="text-sm font-semibold text-[#1a1917] flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-[#5c5952]" strokeWidth={1.5} />
            Customer self-service capabilities
          </h2>
          <p className="text-xs text-[#5c5952] mt-0.5">
            Allow buyers to manage order returns, exchanges, and store credit directly.
          </p>
        </div>

        <div className="space-y-3">
          <div className="flex items-start justify-between p-4 rounded-xl border border-[#e4e2da] bg-[#f7f6f2]/60 gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-[#5c5952]" strokeWidth={1.5} />
                <label
                  htmlFor="self_serve_returns"
                  className="text-xs font-medium text-[#1a1917] cursor-pointer"
                >
                  Self-service returns and cancellations
                </label>
              </div>
              <p className="text-xs text-[#5c5952] leading-relaxed pl-6">
                Allows signed-in customers to request returns or item cancellations from their order page within your return window.
              </p>
            </div>
            <input
              type="checkbox"
              id="self_serve_returns"
              checked={selfServeReturns}
              onChange={(e) => setSelfServeReturns(e.target.checked)}
              className="mt-1 h-4 w-4 rounded accent-[#1a1917]"
            />
          </div>

          <div className="flex items-start justify-between p-4 rounded-xl border border-[#e4e2da] bg-[#f7f6f2]/60 gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Coins className="w-4 h-4 text-[#5c5952]" strokeWidth={1.5} />
                <label
                  htmlFor="store_credit_visible"
                  className="text-xs font-medium text-[#1a1917] cursor-pointer"
                >
                  Store credit balance &amp; checkout redemption
                </label>
              </div>
              <p className="text-xs text-[#5c5952] leading-relaxed pl-6">
                Displays store credit balances on the customer portal and lets buyers apply store credit at checkout.
              </p>
            </div>
            <input
              type="checkbox"
              id="store_credit_visible"
              checked={storeCreditVisible}
              onChange={(e) => setStoreCreditVisible(e.target.checked)}
              className="mt-1 h-4 w-4 rounded accent-[#1a1917]"
            />
          </div>
        </div>
      </div>

      {/* F6. CUSTOMER ACCOUNT PUBLIC URL */}
      <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-5 space-y-4">
        <div className="border-b border-[#e4e2da] pb-3">
          <h2 className="text-sm font-semibold text-[#1a1917] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#5c5952]" strokeWidth={1.5} />
            Customer account URL
          </h2>
          <p className="text-xs text-[#5c5952] mt-0.5">
            Canonical public URL where customers view order history and account details.
          </p>
        </div>

        <div className="space-y-2.5">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="flex-1 flex items-center rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] overflow-hidden focus-within:ring-2 focus-within:ring-[#1a1917]/15 focus-within:border-[#1a1917]">
              <span className="px-3.5 h-9 inline-flex items-center text-xs text-[#5c5952] bg-[#f7f6f2] border-r border-[#e4e2da] select-none font-mono">
                https://axeshub.zainaxes.com/s/{storeSlug}
              </span>
              <input
                type="text"
                value={accountUrl}
                onChange={(e) => setAccountUrl(e.target.value)}
                placeholder="/account"
                className="w-full h-9 px-3 text-xs font-mono bg-transparent text-[#1a1917] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleCopyUrl}
              className="h-9 inline-flex items-center justify-center gap-1.5 px-4 rounded-lg border border-[#dcd9cf] bg-[#efeee8] text-[#1a1917] hover:bg-[#e8e6de] text-xs font-medium transition-colors"
            >
              {copied ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#15803d]" strokeWidth={1.5} />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#5c5952]" strokeWidth={1.5} />
                  Copy URL
                </>
              )}
            </button>
          </div>

          <p className="text-[11px] text-[#68645b]">
            Used inside transactional emails, SMS notifications, and storefront footers.
          </p>
        </div>
      </div>

      {/* Save Button */}
      <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#e4e2da]">
        <button
          type="submit"
          disabled={saving}
          className="h-9 px-5 rounded-lg bg-[#1a1917] text-[#fdfcf9] hover:bg-[#2c2a27] text-xs font-medium transition-colors disabled:opacity-50"
        >
          {saving ? "Saving changes..." : "Save account settings"}
        </button>
      </div>
    </form>
  );
}
