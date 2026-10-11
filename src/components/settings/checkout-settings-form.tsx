"use client";

import React, { useState } from "react";
import Link from "next/link";
import { updateCheckoutConfiguration } from "@/app/dashboard/settings/checkout-actions";
import {
  CheckoutConfiguration,
  ContactMethod,
  FieldBehavior,
  NameRequirement,
} from "@/lib/settings/checkout-payment-types";
import {
  ShoppingCart,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Sparkles,
  Phone,
  Mail,
  User,
  Building2,
  MapPin,
  MessageSquare,
  Coins,
  Languages,
  ShieldCheck,
  Lock,
  Sliders,
  ExternalLink,
} from "lucide-react";

interface CheckoutSettingsFormProps {
  config: CheckoutConfiguration;
}

export function CheckoutSettingsForm({ config }: CheckoutSettingsFormProps) {
  // D1 / D2: Contact Method
  const [contactMethod, setContactMethod] = useState<ContactMethod>(
    config.contact_method || "phone_or_email"
  );
  // D3: Tracking Link
  const [showShopTrackingLink, setShowShopTrackingLink] = useState(
    config.show_shop_tracking_link ?? true
  );
  // D4: Sign-in Requirement
  const [requireSignin, setRequireSignin] = useState(config.require_signin ?? false);

  // D5: Customer Information
  const [nameRequirement, setNameRequirement] = useState<NameRequirement>(
    config.name_requirement || "first_and_last_name"
  );
  const [companyNameBehavior, setCompanyNameBehavior] = useState<FieldBehavior>(
    config.company_name_behavior || "optional"
  );
  const [addressLine2Behavior, setAddressLine2Behavior] = useState<FieldBehavior>(
    config.address_line_2_behavior || "optional"
  );
  const [shippingPhoneBehavior, setShippingPhoneBehavior] = useState<FieldBehavior>(
    config.shipping_phone_behavior || "required"
  );

  // D6: Marketing Opt-in
  const [emailMarketingEnabled, setEmailMarketingEnabled] = useState(
    config.email_marketing_enabled ?? true
  );
  const [emailMarketingPreselect, setEmailMarketingPreselect] = useState(
    config.email_marketing_preselect ?? false
  );
  const [emailMarketingCopy, setEmailMarketingCopy] = useState(
    config.email_marketing_copy || "Email me with news and offers"
  );
  const [smsMarketingEnabled, setSmsMarketingEnabled] = useState(
    config.sms_marketing_enabled ?? false
  );
  const [smsMarketingCopy, setSmsMarketingCopy] = useState(
    config.sms_marketing_copy || "Send me news and offers via SMS"
  );
  const [whatsappMarketingEnabled, setWhatsappMarketingEnabled] = useState(
    config.whatsapp_marketing_enabled ?? true
  );
  const [whatsappMarketingCopy, setWhatsappMarketingCopy] = useState(
    config.whatsapp_marketing_copy || "Send me order updates and exclusive deals via WhatsApp"
  );

  // D7: Tipping
  const [tippingEnabled, setTippingEnabled] = useState(config.tipping_enabled ?? false);
  const [tipPercentages, setTipPercentages] = useState(
    config.tipping_percentages?.join(", ") || "5, 10, 15"
  );

  // D8: Checkout Language
  const [checkoutLanguage, setCheckoutLanguage] = useState(config.checkout_language || "en");

  // D9: Advanced Preferences
  const [useShippingAsBilling, setUseShippingAsBilling] = useState(
    config.use_shipping_as_billing ?? true
  );
  const [addToCartLimitEnabled, setAddToCartLimitEnabled] = useState(
    config.add_to_cart_limit_enabled ?? true
  );
  const [maxCartItemQuantity, setMaxCartItemQuantity] = useState(
    config.max_cart_item_quantity || 10
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);

    const parsedPercentages = tipPercentages
      .split(",")
      .map((p) => parseInt(p.trim(), 10))
      .filter((n) => !isNaN(n) && n > 0);

    const result = await updateCheckoutConfiguration(config.id, {
      contact_method: contactMethod,
      show_shop_tracking_link: showShopTrackingLink,
      require_signin: requireSignin,
      name_requirement: nameRequirement,
      company_name_behavior: companyNameBehavior,
      address_line_2_behavior: addressLine2Behavior,
      shipping_phone_behavior: shippingPhoneBehavior,
      email_marketing_enabled: emailMarketingEnabled,
      email_marketing_preselect: emailMarketingPreselect,
      email_marketing_copy: emailMarketingCopy,
      sms_marketing_enabled: smsMarketingEnabled,
      sms_marketing_copy: smsMarketingCopy,
      whatsapp_marketing_enabled: whatsappMarketingEnabled,
      whatsapp_marketing_copy: whatsappMarketingCopy,
      tipping_enabled: tippingEnabled,
      tipping_percentages: parsedPercentages.length > 0 ? parsedPercentages : [5, 10, 15],
      checkout_language: checkoutLanguage,
      use_shipping_as_billing: useShippingAsBilling,
      add_to_cart_limit_enabled: addToCartLimitEnabled,
      max_cart_item_quantity: maxCartItemQuantity,
    });

    if (result.success) {
      setSuccess("Checkout configuration saved successfully.");
      setTimeout(() => setSuccess(null), 4000);
    } else {
      setError(result.error ?? "Failed to save checkout settings.");
    }

    setSaving(false);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl pb-16">
      {/* Notifications */}
      {error && (
        <div className="flex items-center gap-2 p-3 text-sm text-red-700 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 p-3 text-sm text-[#111111] dark:text-neutral-200 bg-[#e9e9e0] dark:bg-neutral-800/40 border border-[#d6d6cb] dark:border-neutral-700 rounded-lg">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* TASK D1: CONFIGURATIONS HEADING & METADATA */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-bold text-foreground">Configurations</h2>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#e9e9e0] dark:bg-neutral-800/40 text-neutral-900 dark:text-neutral-100 dark:text-neutral-300 border border-[#d6d6cb] uppercase">
              Active
            </span>
          </div>
          <span className="text-xs text-muted-foreground font-mono">
            Created: {new Date(config.created_at).toLocaleDateString()}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          Live customer checkout rules, form requirements, marketing consent checkboxes, and tipping defaults.
        </p>
      </div>

      {/* TASK D2: CUSTOMER CONTACT METHOD */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-4">
        <div>
          <h2 className="text-base font-semibold text-foreground">Customer contact method</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Select what contact options customers can use to check out and receive notifications.
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          <label className="flex items-start gap-3 p-3 rounded-lg border border-border bg-background hover:bg-muted/30 cursor-pointer transition-colors">
            <input
              type="radio"
              name="contact_method"
              value="phone_or_email"
              checked={contactMethod === "phone_or_email"}
              onChange={() => setContactMethod("phone_or_email")}
              className="mt-0.5 text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
            />
            <div>
              <span className="text-xs font-semibold text-foreground block">
                Phone number or email
              </span>
              <span className="text-xs text-muted-foreground">
                Shoppers can check out using either their mobile number (optimal for Pakistan &amp; COD) or email address.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 p-3 rounded-lg border border-border bg-background hover:bg-muted/30 cursor-pointer transition-colors">
            <input
              type="radio"
              name="contact_method"
              value="email_only"
              checked={contactMethod === "email_only"}
              onChange={() => setContactMethod("email_only")}
              className="mt-0.5 text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
            />
            <div>
              <span className="text-xs font-semibold text-foreground block">
                Email only
              </span>
              <span className="text-xs text-muted-foreground">
                Shoppers must enter a valid email address to complete checkout.
              </span>
            </div>
          </label>
        </div>

        {/* TASK D3: ORDER TRACKING LINK */}
        <div className="pt-3 border-t border-border/70">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={showShopTrackingLink}
              onChange={(e) => setShowShopTrackingLink(e.target.checked)}
              className="mt-0.5 rounded text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
            />
            <div>
              <span className="text-xs font-semibold text-foreground block">
                Show a link for customers to track their order
              </span>
              <span className="text-xs text-muted-foreground">
                Exposes live courier tracking and order-status app links directly on thank-you confirmation pages.
              </span>
            </div>
          </label>
        </div>
      </div>

      {/* TASK D4: SIGN-IN REQUIREMENT */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">Customer account sign-in</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Require customers to sign in to an authenticated account before proceeding to payment.
          </p>
        </div>

        <label className="flex items-start gap-3 p-3 rounded-lg border border-border bg-background hover:bg-muted/30 cursor-pointer transition-colors">
          <input
            type="checkbox"
            checked={requireSignin}
            onChange={(e) => setRequireSignin(e.target.checked)}
            className="mt-0.5 rounded text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
          />
          <div>
            <span className="text-xs font-semibold text-foreground block">
              Require customers to sign in before checkout
            </span>
            <span className="text-xs text-muted-foreground">
              When checked, guest checkouts are disabled and shoppers must log in or register before confirming cart orders.
            </span>
          </div>
        </label>
      </div>

      {/* TASK D5: CUSTOMER INFORMATION CONTROLS */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-4">
        <div>
          <h2 className="text-base font-semibold text-foreground">Customer information</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Control required and optional form fields presented to the customer during checkout.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          {/* Full Name Requirement */}
          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Full name
            </label>
            <select
              value={nameRequirement}
              onChange={(e) => setNameRequirement(e.target.value as NameRequirement)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-background"
            >
              <option value="first_and_last_name">Require first and last name</option>
              <option value="only_last_name">Only require last name</option>
            </select>
          </div>

          {/* Company Name */}
          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Company name
            </label>
            <select
              value={companyNameBehavior}
              onChange={(e) => setCompanyNameBehavior(e.target.value as FieldBehavior)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-background"
            >
              <option value="dont_include">Don't include</option>
              <option value="optional">Optional</option>
              <option value="required">Required</option>
            </select>
          </div>

          {/* Address Line 2 */}
          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Address line 2 (apartment, unit, etc.)
            </label>
            <select
              value={addressLine2Behavior}
              onChange={(e) => setAddressLine2Behavior(e.target.value as FieldBehavior)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-background"
            >
              <option value="optional">Optional</option>
              <option value="required">Required</option>
              <option value="dont_include">Don't include</option>
            </select>
          </div>

          {/* Shipping Address Phone */}
          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Shipping address phone number
            </label>
            <select
              value={shippingPhoneBehavior}
              onChange={(e) => setShippingPhoneBehavior(e.target.value as FieldBehavior)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-background"
            >
              <option value="required">Required (Recommended for delivery)</option>
              <option value="optional">Optional</option>
              <option value="dont_include">Don't include</option>
            </select>
          </div>
        </div>
      </div>

      {/* TASK D6: MARKETING OPT-IN */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-4">
        <div>
          <h2 className="text-base font-semibold text-foreground">Marketing options</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Configure consent checkboxes for email, SMS, and WhatsApp marketing subscriptions.
          </p>
        </div>

        <div className="space-y-4 pt-1">
          {/* Email Marketing */}
          <div className="p-3.5 rounded-lg border border-border bg-background space-y-2">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={emailMarketingEnabled}
                onChange={(e) => setEmailMarketingEnabled(e.target.checked)}
                className="mt-0.5 rounded text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
              />
              <span className="text-xs font-semibold text-foreground">
                Email marketing collection at checkout
              </span>
            </label>

            {emailMarketingEnabled && (
              <div className="pl-6 space-y-2 pt-1">
                <input
                  type="text"
                  value={emailMarketingCopy}
                  onChange={(e) => setEmailMarketingCopy(e.target.value)}
                  placeholder="Consent label"
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                />
                <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={emailMarketingPreselect}
                    onChange={(e) => setEmailMarketingPreselect(e.target.checked)}
                    className="rounded text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
                  />
                  <span>Preselect the sign-up checkbox</span>
                </label>
              </div>
            )}
          </div>

          {/* SMS Marketing */}
          <div className="p-3.5 rounded-lg border border-border bg-background space-y-2">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={smsMarketingEnabled}
                onChange={(e) => setSmsMarketingEnabled(e.target.checked)}
                className="mt-0.5 rounded text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
              />
              <span className="text-xs font-semibold text-foreground">
                SMS marketing collection at checkout
              </span>
            </label>

            {smsMarketingEnabled && (
              <div className="pl-6 pt-1">
                <input
                  type="text"
                  value={smsMarketingCopy}
                  onChange={(e) => setSmsMarketingCopy(e.target.value)}
                  placeholder="SMS consent label"
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                />
              </div>
            )}
          </div>

          {/* WhatsApp Marketing */}
          <div className="p-3.5 rounded-lg border border-border bg-background space-y-2">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={whatsappMarketingEnabled}
                onChange={(e) => setWhatsappMarketingEnabled(e.target.checked)}
                className="mt-0.5 rounded text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
              />
              <span className="text-xs font-semibold text-foreground">
                WhatsApp marketing &amp; dispatch updates
              </span>
            </label>

            {whatsappMarketingEnabled && (
              <div className="pl-6 pt-1">
                <input
                  type="text"
                  value={whatsappMarketingCopy}
                  onChange={(e) => setWhatsappMarketingCopy(e.target.value)}
                  placeholder="WhatsApp updates consent label"
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* TASK D7: TIPPING */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-4">
        <div>
          <h2 className="text-base font-semibold text-foreground">Tipping</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Allow shoppers to add a tip for staff or packaging teams at checkout.
          </p>
        </div>

        <label className="flex items-start gap-3 p-3 rounded-lg border border-border bg-background cursor-pointer">
          <input
            type="checkbox"
            checked={tippingEnabled}
            onChange={(e) => setTippingEnabled(e.target.checked)}
            className="mt-0.5 rounded text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
          />
          <div>
            <span className="text-xs font-semibold text-foreground block">
              Show tipping options at checkout
            </span>
            <span className="text-xs text-muted-foreground">
              Displays tip percentage buttons and custom tip entry at the final payment step.
            </span>
          </div>
        </label>

        {tippingEnabled && (
          <div className="pt-2">
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Tip percentage presets (comma-separated)
            </label>
            <input
              type="text"
              value={tipPercentages}
              onChange={(e) => setTipPercentages(e.target.value)}
              placeholder="5, 10, 15"
              className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-border bg-background"
            />
          </div>
        )}
      </div>

      {/* TASK D8: CHECKOUT LANGUAGE */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground">Checkout language</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Manage the language used across checkout labels and error notices.
            </p>
          </div>
          <Link
            href="/dashboard/theme"
            className="text-xs text-neutral-900 dark:text-neutral-100 hover:underline flex items-center gap-1"
          >
            <span>Edit checkout content</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
        </div>

        <select
          value={checkoutLanguage}
          onChange={(e) => setCheckoutLanguage(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-background"
        >
          <option value="en">English (Default)</option>
          <option value="ur">Urdu (اردو)</option>
          <option value="ar">Arabic (العربية)</option>
        </select>
      </div>

      {/* TASK D9: ADVANCED PREFERENCES & ADD-TO-CART LIMITS */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-4">
        <div>
          <h2 className="text-base font-semibold text-foreground">Advanced preferences &amp; limits</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Address collection behaviors and anti-hoarding inventory limits.
          </p>
        </div>

        <div className="space-y-3 pt-1">
          <label className="flex items-start gap-3 p-3 rounded-lg border border-border bg-background cursor-pointer">
            <input
              type="checkbox"
              checked={useShippingAsBilling}
              onChange={(e) => setUseShippingAsBilling(e.target.checked)}
              className="mt-0.5 rounded text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
            />
            <div>
              <span className="text-xs font-semibold text-foreground block">
                Use shipping address as billing address by default
              </span>
              <span className="text-xs text-muted-foreground">
                Reduces form friction during checkout by pre-matching billing and shipping locations.
              </span>
            </div>
          </label>

          <div className="p-3.5 rounded-lg border border-border bg-background space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-foreground block">
                  Add-to-cart inventory protection limit
                </span>
                <span className="text-xs text-muted-foreground">
                  Prevent bot hoarding and restrict bulk purchases to genuine customer quantities.
                </span>
              </div>
              <span className="text-[10px] font-bold text-neutral-900 dark:text-neutral-100 bg-[#e9e9e0] dark:bg-neutral-800/40 px-2 py-0.5 rounded border border-[#d6d6cb]">
                Recommended
              </span>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <input
                type="checkbox"
                checked={addToCartLimitEnabled}
                onChange={(e) => setAddToCartLimitEnabled(e.target.checked)}
                className="rounded text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
              />
              <span className="text-xs text-foreground">Maximum quantity per product:</span>
              <input
                type="number"
                min={1}
                max={99}
                value={maxCartItemQuantity}
                disabled={!addToCartLimitEnabled}
                onChange={(e) => setMaxCartItemQuantity(parseInt(e.target.value, 10) || 10)}
                className="w-20 px-2.5 py-1 text-xs font-mono rounded border border-border bg-background disabled:opacity-40"
              />
            </div>
          </div>
        </div>
      </div>

      {/* TASK D10: CHECKOUT RULES FRAMEWORK */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground">Checkout rules</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Conditional validations, purchase limits, and custom order constraints.
            </p>
          </div>
          <span className="text-xs text-muted-foreground">0 rules active</span>
        </div>

        <div className="p-4 rounded-lg border border-dashed border-border text-center text-xs text-muted-foreground">
          Rules allow custom age verification or product quantity limits under specific cart conditions. No third-party rules apps currently installed.
        </div>
      </div>

      {/* Submit Button */}
      <div className="flex items-center justify-end pt-4 border-t border-border">
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-neutral-200 dark:text-neutral-900 text-sm font-semibold transition-colors disabled:opacity-50 shadow-xs"
        >
          {saving ? "Saving settings..." : "Save checkout settings"}
        </button>
      </div>
    </form>
  );
}
