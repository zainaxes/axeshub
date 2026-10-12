"use client";

import React, { useState } from "react";
import { CustomerAccountSettings } from "@/lib/settings/checkout-payment-types";
import { updateCustomerAccountSettings } from "@/app/dashboard/settings/checkout-actions";
import {
  Users,
  KeyRound,
  ExternalLink,
  Copy,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Coins,
  ShieldCheck,
  Sparkles,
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
    <form onSubmit={handleSave} className="space-y-8">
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
            <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-neutral-900 dark:text-neutral-100 dark:text-neutral-700" />
          ) : (
            <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-600 dark:text-rose-400" />
          )}
          <span className="font-medium">{statusMessage.text}</span>
        </div>
      )}

      {/* ==================================================================== */}
      {/* F1. SIGN-IN LINKS & STOREFRONT VISIBILITY                             */}
      {/* ==================================================================== */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-5">
        <div className="border-b border-border pb-3">
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            Customer Account Access
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Configure how customers access accounts from your online storefront and checkout.
          </p>
        </div>

        <div className="flex items-start justify-between p-4 rounded-xl border border-border bg-muted/10 gap-4">
          <div className="space-y-1">
            <label
              htmlFor="signin_links_toggle"
              className="text-sm font-medium text-foreground cursor-pointer block"
            >
              Show sign-in links in online store header and checkout
            </label>
            <p className="text-xs text-muted-foreground leading-relaxed">
              When enabled, a customer account icon or &quot;Sign In&quot; link is automatically rendered in your store navigation bar, mobile drawer, and checkout header.
            </p>
          </div>
          <input
            type="checkbox"
            id="signin_links_toggle"
            checked={signInLinksEnabled}
            onChange={(e) => setSignInLinksEnabled(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-border text-primary focus:ring-primary"
          />
        </div>
      </div>

      {/* ==================================================================== */}
      {/* F2 & F3. CUSTOMER ACCOUNTS VERSION & AUTHENTICATION                  */}
      {/* ==================================================================== */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-5">
        <div className="border-b border-border pb-3">
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-primary" />
            Customer Accounts Experience
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Choose between modern passwordless one-time verification codes or legacy password logins.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* New Accounts Experience */}
          <div
            onClick={() => setAccountsVersion("new")}
            className={`p-5 rounded-xl border cursor-pointer transition-all ${
              accountsVersion === "new"
                ? "border-primary bg-primary/5 ring-1 ring-primary"
                : "border-border bg-muted/10 hover:bg-muted/30"
            }`}
          >
            <div className="flex items-start gap-3">
              <input
                type="radio"
                name="accounts_version"
                checked={accountsVersion === "new"}
                onChange={() => setAccountsVersion("new")}
                className="mt-1 h-4 w-4 text-primary focus:ring-primary"
              />
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground text-sm">
                    New Customer Accounts
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-primary/10 text-primary">
                    Recommended
                  </span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Customers log in using a 6-digit one-time code sent to their email or mobile phone. No password remembering required, higher conversion, and seamless integration with self-serve orders.
                </p>
              </div>
            </div>
          </div>

          {/* Classic Accounts Experience */}
          <div
            onClick={() => setAccountsVersion("classic")}
            className={`p-5 rounded-xl border cursor-pointer transition-all ${
              accountsVersion === "classic"
                ? "border-primary bg-primary/5 ring-1 ring-primary"
                : "border-border bg-muted/10 hover:bg-muted/30"
            }`}
          >
            <div className="flex items-start gap-3">
              <input
                type="radio"
                name="accounts_version"
                checked={accountsVersion === "classic"}
                onChange={() => setAccountsVersion("classic")}
                className="mt-1 h-4 w-4 text-primary focus:ring-primary"
              />
              <div className="space-y-1.5">
                <span className="font-semibold text-foreground text-sm">
                  Classic Customer Accounts
                </span>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Customers create and manage a traditional email and alphanumeric password. Supports legacy theme templates and custom registration forms.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* F4 & F5. SELF-SERVICE RETURNS & STORE CREDIT                          */}
      {/* ==================================================================== */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-5">
        <div className="border-b border-border pb-3">
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            Customer Self-Service Capabilities
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Empower buyers to manage order returns, exchanges, and store credit directly.
          </p>
        </div>

        <div className="space-y-4">
          {/* Returns & Cancellations */}
          <div className="flex items-start justify-between p-4 rounded-xl border border-border bg-muted/10 gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-muted-foreground" />
                <label
                  htmlFor="self_serve_returns"
                  className="text-sm font-medium text-foreground cursor-pointer"
                >
                  Self-service returns and cancellations
                </label>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed pl-6">
                Allows logged-in customers to request returns or item cancellations from their order status page within your configured return window.
              </p>
            </div>
            <input
              type="checkbox"
              id="self_serve_returns"
              checked={selfServeReturns}
              onChange={(e) => setSelfServeReturns(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-border text-primary focus:ring-primary"
            />
          </div>

          {/* Store Credit */}
          <div className="flex items-start justify-between p-4 rounded-xl border border-border bg-muted/10 gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Coins className="w-4 h-4 text-muted-foreground" />
                <label
                  htmlFor="store_credit_visible"
                  className="text-sm font-medium text-foreground cursor-pointer"
                >
                  Store credit balance & 1-click redemption
                </label>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed pl-6">
                Displays real-time store credit balances on the customer account dashboard and lets buyers apply store credit at checkout with one click.
              </p>
            </div>
            <input
              type="checkbox"
              id="store_credit_visible"
              checked={storeCreditVisible}
              onChange={(e) => setStoreCreditVisible(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-border text-primary focus:ring-primary"
            />
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* F6. CUSTOMER ACCOUNT PUBLIC URL (Task 40)                            */}
      {/* ==================================================================== */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-5">
        <div className="border-b border-border pb-3">
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-primary" />
            Customer Account URL
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            The canonical public URL where customers access their order history and account details.
          </p>
        </div>

        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="flex-1 flex items-center rounded-lg border border-border bg-background overflow-hidden focus-within:ring-2 focus-within:ring-primary">
              <span className="px-3.5 py-2 text-xs text-muted-foreground bg-muted/30 border-r border-border select-none">
                https://zedot.com/store/{storeSlug}
              </span>
              <input
                type="text"
                value={accountUrl}
                onChange={(e) => setAccountUrl(e.target.value)}
                placeholder="/account"
                className="w-full px-3 py-2 text-xs font-mono bg-transparent text-foreground focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleCopyUrl}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-border bg-secondary text-secondary-foreground hover:bg-secondary/80 text-xs font-medium transition-colors"
            >
              {copied ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-neutral-900 dark:text-neutral-100" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Copy URL
                </>
              )}
            </button>
          </div>

          <p className="text-[11px] text-muted-foreground">
            This URL is a real destination and can be embedded in transactional emails, SMS alerts, and marketing footers.
          </p>
        </div>
      </div>

      {/* Save Button */}
      <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-lg bg-primary text-primary-foreground hover:opacity-90 text-sm font-semibold shadow-sm transition-all disabled:opacity-50"
        >
          {saving ? "Saving Changes..." : "Save Account Settings"}
        </button>
      </div>
    </form>
  );
}
