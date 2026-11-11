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
  CheckCircle2,
  AlertCircle,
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
        <div className="flex items-center gap-2 p-3 text-xs font-medium text-[#7f1d1d] bg-[#dfc5cc] border border-[#b98390] rounded-xl">
          <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 p-3 text-xs font-medium text-[#1e3f20] bg-[#c1d3c1] border border-[#87a987] rounded-xl">
          <CheckCircle2 className="w-4 h-4 text-[#1e3f20] shrink-0" strokeWidth={1.5} />
          <span>{success}</span>
        </div>
      )}

      {/* TASK D1: CONFIGURATIONS HEADING & METADATA */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-semibold text-[#000000]">Configurations</h2>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-md bg-[#c1d3c1] text-[#1e3f20] border border-[#87a987]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1e3f20]" />
              Active
            </span>
          </div>
          <span className="text-xs text-[#3d3745] font-mono tabular-nums">
            Created {new Date(config.created_at).toLocaleDateString()}
          </span>
        </div>
        <p className="text-xs text-[#1f1c24]">
          Live customer checkout rules, form requirements, marketing consent checkboxes, and tipping defaults.
        </p>
      </div>

      {/* TASK D2: CUSTOMER CONTACT METHOD */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-[#000000]">Customer contact method</h2>
          <p className="text-xs text-[#1f1c24] mt-0.5">
            Select what contact options customers can use to check out and receive notifications.
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          <label className="flex items-start gap-3 p-3 rounded-lg border border-[#a59cb0] bg-[#c8c2cf]/50 hover:bg-[#bbb4c4]/70 cursor-pointer transition-colors">
            <input
              type="radio"
              name="contact_method"
              value="phone_or_email"
              checked={contactMethod === "phone_or_email"}
              onChange={() => setContactMethod("phone_or_email")}
              className="mt-0.5 accent-[#000000]"
            />
            <div>
              <span className="text-xs font-medium text-[#000000] block">
                Phone number or email
              </span>
              <span className="text-xs text-[#1f1c24]">
                Shoppers check out with a mobile number (optimal for Pakistan COD) or email address.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 p-3 rounded-lg border border-[#a59cb0] bg-[#c8c2cf]/50 hover:bg-[#bbb4c4]/70 cursor-pointer transition-colors">
            <input
              type="radio"
              name="contact_method"
              value="email_only"
              checked={contactMethod === "email_only"}
              onChange={() => setContactMethod("email_only")}
              className="mt-0.5 accent-[#000000]"
            />
            <div>
              <span className="text-xs font-medium text-[#000000] block">
                Email only
              </span>
              <span className="text-xs text-[#1f1c24]">
                Shoppers must enter a valid email address to complete checkout.
              </span>
            </div>
          </label>
        </div>

        {/* TASK D3: ORDER TRACKING LINK */}
        <div className="pt-3 border-t border-[#a59cb0]">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={showShopTrackingLink}
              onChange={(e) => setShowShopTrackingLink(e.target.checked)}
              className="mt-0.5 rounded accent-[#000000]"
            />
            <div>
              <span className="text-xs font-medium text-[#000000] block">
                Show a link for customers to track their order
              </span>
              <span className="text-xs text-[#1f1c24]">
                Exposes live courier tracking and order-status links on thank-you confirmation pages.
              </span>
            </div>
          </label>
        </div>
      </div>

      {/* TASK D4: SIGN-IN REQUIREMENT */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5 space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-[#000000]">Customer account sign-in</h2>
          <p className="text-xs text-[#1f1c24] mt-0.5">
            Require customers to sign in to an authenticated account before proceeding to payment.
          </p>
        </div>

          <label className="flex items-start gap-3 p-3 rounded-lg border border-[#a59cb0] bg-[#c8c2cf]/50 hover:bg-[#bbb4c4]/70 cursor-pointer transition-colors">
          <input
            type="checkbox"
            checked={requireSignin}
            onChange={(e) => setRequireSignin(e.target.checked)}
            className="mt-0.5 rounded accent-[#000000]"
          />
          <div>
              <span className="text-xs font-medium text-[#000000] block">
              Require customers to sign in before checkout
            </span>
              <span className="text-xs text-[#1f1c24]">
              When enabled, guest checkouts are disabled and shoppers must sign in before placing orders.
            </span>
          </div>
        </label>
      </div>

      {/* TASK D5: CUSTOMER INFORMATION CONTROLS */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-[#000000]">Customer information</h2>
          <p className="text-xs text-[#1f1c24] mt-0.5">
            Control required and optional form fields presented to the customer during checkout.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div>
            <label className="block text-xs font-medium text-[#000000] mb-1.5">
              Full name
            </label>
            <select
              value={nameRequirement}
              onChange={(e) => setNameRequirement(e.target.value as NameRequirement)}
              className="w-full h-9 px-3 text-xs rounded-lg border border-[#968da3] bg-[#d6d1dc] text-[#000000] focus:border-[#000000] focus:outline-none"
            >
              <option value="first_and_last_name">Require first and last name</option>
              <option value="only_last_name">Only require last name</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#000000] mb-1.5">
              Company name
            </label>
            <select
              value={companyNameBehavior}
              onChange={(e) => setCompanyNameBehavior(e.target.value as FieldBehavior)}
              className="w-full h-9 px-3 text-xs rounded-lg border border-[#968da3] bg-[#d6d1dc] text-[#000000] focus:border-[#000000] focus:outline-none"
            >
              <option value="dont_include">Don&apos;t include</option>
              <option value="optional">Optional</option>
              <option value="required">Required</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#000000] mb-1.5">
              Address line 2 (apartment, unit, etc.)
            </label>
            <select
              value={addressLine2Behavior}
              onChange={(e) => setAddressLine2Behavior(e.target.value as FieldBehavior)}
              className="w-full h-9 px-3 text-xs rounded-lg border border-[#968da3] bg-[#d6d1dc] text-[#000000] focus:border-[#000000] focus:outline-none"
            >
              <option value="optional">Optional</option>
              <option value="required">Required</option>
              <option value="dont_include">Don&apos;t include</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#000000] mb-1.5">
              Shipping address phone number
            </label>
            <select
              value={shippingPhoneBehavior}
              onChange={(e) => setShippingPhoneBehavior(e.target.value as FieldBehavior)}
              className="w-full h-9 px-3 text-xs rounded-lg border border-[#968da3] bg-[#d6d1dc] text-[#000000] focus:border-[#000000] focus:outline-none"
            >
              <option value="required">Required (recommended for delivery)</option>
              <option value="optional">Optional</option>
              <option value="dont_include">Don&apos;t include</option>
            </select>
          </div>
        </div>
      </div>

      {/* TASK D6: MARKETING OPT-IN */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-[#000000]">Marketing options</h2>
          <p className="text-xs text-[#1f1c24] mt-0.5">
            Configure consent checkboxes for email, SMS, and WhatsApp marketing updates.
          </p>
        </div>

        <div className="space-y-3 pt-1">
          {/* Email Marketing */}
          <div className="p-3.5 rounded-lg border border-[#a59cb0] bg-[#c8c2cf]/50 space-y-2">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={emailMarketingEnabled}
                onChange={(e) => setEmailMarketingEnabled(e.target.checked)}
                className="mt-0.5 rounded accent-[#000000]"
              />
              <span className="text-xs font-medium text-[#000000]">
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
                  className="w-full h-8 px-3 text-xs rounded-lg border border-[#968da3] bg-[#d6d1dc] text-[#000000] focus:border-[#000000] focus:outline-none"
                />
                <label className="flex items-center gap-2 text-xs text-[#1f1c24] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={emailMarketingPreselect}
                    onChange={(e) => setEmailMarketingPreselect(e.target.checked)}
                    className="rounded accent-[#000000]"
                  />
                  <span>Preselect the sign-up checkbox</span>
                </label>
              </div>
            )}
          </div>

          {/* SMS Marketing */}
          <div className="p-3.5 rounded-lg border border-[#a59cb0] bg-[#c8c2cf]/50 space-y-2">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={smsMarketingEnabled}
                onChange={(e) => setSmsMarketingEnabled(e.target.checked)}
                className="mt-0.5 rounded accent-[#000000]"
              />
              <span className="text-xs font-medium text-[#000000]">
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
                  className="w-full h-8 px-3 text-xs rounded-lg border border-[#968da3] bg-[#d6d1dc] text-[#000000] focus:border-[#000000] focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* WhatsApp Marketing */}
          <div className="p-3.5 rounded-lg border border-[#a59cb0] bg-[#c8c2cf]/50 space-y-2">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={whatsappMarketingEnabled}
                onChange={(e) => setWhatsappMarketingEnabled(e.target.checked)}
                className="mt-0.5 rounded accent-[#000000]"
              />
              <span className="text-xs font-medium text-[#000000]">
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
                  className="w-full h-8 px-3 text-xs rounded-lg border border-[#968da3] bg-[#d6d1dc] text-[#000000] focus:border-[#000000] focus:outline-none"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* TASK D7: TIPPING */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-[#000000]">Tipping</h2>
          <p className="text-xs text-[#1f1c24] mt-0.5">
            Allow shoppers to add a tip for staff or packaging teams at checkout.
          </p>
        </div>

        <label className="flex items-start gap-3 p-3 rounded-lg border border-[#a59cb0] bg-[#c8c2cf]/50 cursor-pointer">
          <input
            type="checkbox"
            checked={tippingEnabled}
            onChange={(e) => setTippingEnabled(e.target.checked)}
            className="mt-0.5 rounded accent-[#000000]"
          />
          <div>
              <span className="text-xs font-medium text-[#000000] block">
              Show tipping options at checkout
            </span>
              <span className="text-xs text-[#1f1c24]">
              Displays tip percentage presets and custom tip entry at the final payment step.
            </span>
          </div>
        </label>

        {tippingEnabled && (
          <div className="pt-1">
            <label className="block text-xs font-medium text-[#000000] mb-1.5">
              Tip percentage presets (comma-separated)
            </label>
            <input
              type="text"
              value={tipPercentages}
              onChange={(e) => setTipPercentages(e.target.value)}
              placeholder="5, 10, 15"
              className="w-full h-9 px-3 text-xs font-mono tabular-nums rounded-lg border border-[#968da3] bg-[#d6d1dc] text-[#000000] focus:border-[#000000] focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* TASK D8: CHECKOUT LANGUAGE */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#000000]">Checkout language</h2>
          <p className="text-xs text-[#1f1c24] mt-0.5">
              Manage the language used across checkout labels and notices.
            </p>
          </div>
          <Link
            href="/dashboard/theme"
            className="text-xs font-medium text-[#000000] hover:underline flex items-center gap-1"
          >
            <span>Edit checkout content</span>
            <ExternalLink className="w-3 h-3" strokeWidth={1.5} />
          </Link>
        </div>

        <select
          value={checkoutLanguage}
          onChange={(e) => setCheckoutLanguage(e.target.value)}
              className="w-full h-9 px-3 text-xs rounded-lg border border-[#968da3] bg-[#d6d1dc] text-[#000000] focus:border-[#000000] focus:outline-none"
        >
          <option value="en">English (Default)</option>
          <option value="ur">Urdu (اردو)</option>
          <option value="ar">Arabic (العربية)</option>
        </select>
      </div>

      {/* TASK D9: ADVANCED PREFERENCES & ADD-TO-CART LIMITS */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-[#000000]">Advanced preferences &amp; limits</h2>
          <p className="text-xs text-[#1f1c24] mt-0.5">
            Address collection behaviors and anti-hoarding inventory limits.
          </p>
        </div>

        <div className="space-y-3 pt-1">
        <label className="flex items-start gap-3 p-3 rounded-lg border border-[#a59cb0] bg-[#c8c2cf]/50 cursor-pointer">
            <input
              type="checkbox"
              checked={useShippingAsBilling}
              onChange={(e) => setUseShippingAsBilling(e.target.checked)}
              className="mt-0.5 rounded accent-[#000000]"
            />
            <div>
              <span className="text-xs font-medium text-[#000000] block">
                Use shipping address as billing address by default
              </span>
              <span className="text-xs text-[#1f1c24]">
                Reduces form friction during checkout by pre-matching billing and shipping locations.
              </span>
            </div>
          </label>

          <div className="p-3.5 rounded-lg border border-[#a59cb0] bg-[#c8c2cf]/50 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
              <span className="text-xs font-medium text-[#000000] block">
                  Add-to-cart inventory protection limit
                </span>
              <span className="text-xs text-[#1f1c24]">
                  Restrict bulk cart hoarding per product line item.
                </span>
              </div>
              <span className="text-[11px] font-medium text-[#1e3f20] bg-[#c1d3c1] px-2 py-0.5 rounded-md border border-[#87a987]">
                Recommended
              </span>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <input
                type="checkbox"
                checked={addToCartLimitEnabled}
                onChange={(e) => setAddToCartLimitEnabled(e.target.checked)}
                className="rounded accent-[#000000]"
              />
              <span className="text-xs text-[#000000]">Maximum quantity per product</span>
              <input
                type="number"
                min={1}
                max={99}
                value={maxCartItemQuantity}
                disabled={!addToCartLimitEnabled}
                onChange={(e) => setMaxCartItemQuantity(parseInt(e.target.value, 10) || 10)}
                className="w-20 h-8 px-2.5 text-xs font-mono tabular-nums rounded-lg border border-[#968da3] bg-[#d6d1dc] text-[#000000] disabled:opacity-40 focus:border-[#000000] focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* TASK D10: CHECKOUT RULES FRAMEWORK */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#000000]">Checkout rules</h2>
          <p className="text-xs text-[#1f1c24] mt-0.5">
              Conditional validations, purchase limits, and custom order constraints.
            </p>
          </div>
          <span className="text-xs font-mono text-[#1f1c24] tabular-nums">0 rules active</span>
        </div>

        <div className="p-4 rounded-lg border border-dashed border-[#968da3] bg-[#c8c2cf] text-center text-xs text-[#1f1c24]">
          Conditional quantity limits or custom cart validations appear here when configured.
        </div>
      </div>

      {/* Submit Button */}
      <div className="flex items-center justify-end pt-4 border-t border-[#a59cb0]">
        <button
          type="submit"
          disabled={saving}
          className="h-9 px-5 rounded-lg bg-[#1e3f20] hover:bg-[#142c16] text-[#e1dde7] text-xs font-medium transition-colors disabled:opacity-50"
        >
          {saving ? "Saving settings..." : "Save checkout settings"}
        </button>
      </div>
    </form>
  );
}
