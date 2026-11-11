"use client";

import React, { useState } from "react";
import Link from "next/link";
import { updateGeneralSettings } from "@/app/dashboard/settings/actions";
import { sanitizeDigitsOnly } from "@/lib/validation/auth-inputs";
import { AutoFulfillMode, StoreGeneralSettings, UnitSystem, WeightUnit } from "@/lib/settings/types";
import {
  Building2,
  Mail,
  MapPin,
  Globe2,
  Hash,
  PackageCheck,
  Palette,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  ChevronDown,
  Layers,
} from "lucide-react";

interface GeneralSettingsFormProps {
  store: StoreGeneralSettings;
}

export function GeneralSettingsForm({ store }: GeneralSettingsFormProps) {
  // A1: Business details
  const [legalBusinessName, setLegalBusinessName] = useState(store.legal_business_name || "");
  const [businessCountryRegion, setBusinessCountryRegion] = useState(store.business_country_region || "Pakistan");
  const [businessTaxId, setBusinessTaxId] = useState(store.business_tax_id || "");

  // A2: Store contact details
  const [name, setName] = useState(store.name || "");
  const [contactEmail, setContactEmail] = useState(store.contact_email || "");
  const [phoneNumber, setPhoneNumber] = useState(store.phone_number || "");
  const [addressStreet, setAddressStreet] = useState(store.address_street || "");
  const [addressCity, setAddressCity] = useState(store.address_city || "");
  const [addressState, setAddressState] = useState(store.address_state || "");
  const [addressPostalCode, setAddressPostalCode] = useState(store.address_postal_code || "");
  const [addressCountry, setAddressCountry] = useState(store.address_country || "Pakistan");

  // A3: Store defaults
  const [currency, setCurrency] = useState(store.currency || "PKR");
  const [backupRegion, setBackupRegion] = useState(store.backup_region || "Pakistan");
  const [unitSystem, setUnitSystem] = useState<UnitSystem>(store.unit_system || "metric");
  const [weightUnit, setWeightUnit] = useState<WeightUnit>(store.weight_unit || "kg");
  const [storeTimezone, setStoreTimezone] = useState(store.store_timezone || "Asia/Karachi");

  // A4: Order ID format
  const [orderIdPrefix, setOrderIdPrefix] = useState(store.order_id_prefix ?? "#");
  const [orderIdSuffix, setOrderIdSuffix] = useState(store.order_id_suffix ?? "");

  // A5: Order processing
  const [autoFulfillMode, setAutoFulfillMode] = useState<AutoFulfillMode>(store.auto_fulfill_mode || "none");
  const [autoArchiveOrders, setAutoArchiveOrders] = useState<boolean>(store.auto_archive_orders ?? true);

  // A6: Brand assets
  const [brandSlogan, setBrandSlogan] = useState(store.brand_assets?.slogan || "");
  const [brandDescription, setBrandDescription] = useState(store.brand_assets?.short_description || "");
  const [brandPrimaryColor, setBrandPrimaryColor] = useState(store.brand_assets?.colors?.primary || "#1a1917");

  // UI state
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Computed Order Number Preview
  const orderPreview = `${orderIdPrefix}1001${orderIdSuffix}`;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);

    const result = await updateGeneralSettings({
      name,
      legalBusinessName,
      businessCountryRegion,
      businessTaxId,
      contactEmail,
      phoneNumber,
      addressStreet,
      addressCity,
      addressState,
      addressPostalCode,
      addressCountry,
      currency,
      backupRegion,
      unitSystem,
      weightUnit,
      storeTimezone,
      orderIdPrefix,
      orderIdSuffix,
      autoFulfillMode,
      autoArchiveOrders,
      brandAssets: {
        logo: store.brand_assets?.logo || null,
        cover: store.brand_assets?.cover || null,
        slogan: brandSlogan,
        shortDescription: brandDescription,
        colors: {
          primary: brandPrimaryColor,
          contrast: "#000000",
        },
      },
    });

    if (result.success) {
      setSuccess("Store settings and order defaults saved successfully.");
      setTimeout(() => setSuccess(null), 4000);
    } else {
      setError(result.error ?? "Failed to save settings.");
    }

    setSaving(false);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl pb-16">
      {/* Status Notifications */}
      {error && (
        <div className="flex items-center gap-2 p-3 text-xs font-medium text-[#991b1b] bg-[#fef2f2] border border-[#fecaca] rounded-xl">
          <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 p-3 text-xs font-medium text-[#166534] bg-[#f0f7f2] border border-[#cfe5d5] rounded-xl">
          <CheckCircle2 className="w-4 h-4 text-[#15803d] shrink-0" strokeWidth={1.5} />
          <span>{success}</span>
        </div>
      )}

      {/* SECTION A1: BUSINESS DETAILS */}
      <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-5 space-y-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#efeee8] border border-[#e4e2da] text-[#1a1917] flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#1a1917]">Business details</h2>
              <p className="text-xs text-[#5c5952]">
                Identify the business entity used for financial payouts, markets, and tax compliance.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div>
            <label className="block text-xs font-medium text-[#1a1917] mb-1.5">
              Legal business name
            </label>
            <input
              type="text"
              value={legalBusinessName}
              onChange={(e) => setLegalBusinessName(e.target.value)}
              placeholder="e.g. ZainAxes Commerce Pvt Ltd"
              className="w-full h-9 px-3 text-xs rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] placeholder:text-[#68645b] focus:outline-none focus:border-[#1a1917] focus:ring-2 focus:ring-[#1a1917]/15"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1a1917] mb-1.5">
              Country / region
            </label>
            <select
              value={businessCountryRegion}
              onChange={(e) => setBusinessCountryRegion(e.target.value)}
              className="w-full h-9 px-3 text-xs rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] focus:outline-none focus:border-[#1a1917]"
            >
              <option value="Pakistan">Pakistan</option>
              <option value="United States">United States</option>
              <option value="United Kingdom">United Kingdom</option>
              <option value="United Arab Emirates">United Arab Emirates</option>
              <option value="Saudi Arabia">Saudi Arabia</option>
              <option value="Canada">Canada</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#1a1917] mb-1.5">
              Tax ID / NTN (optional)
            </label>
            <input
              type="text"
              value={businessTaxId}
              onChange={(e) => setBusinessTaxId(e.target.value)}
              placeholder="e.g. NTN-9842104"
              className="w-full h-9 px-3 text-xs font-mono rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] placeholder:text-[#68645b] focus:outline-none focus:border-[#1a1917]"
            />
          </div>
        </div>
      </div>

      {/* SECTION A2: STORE CONTACT DETAILS */}
      <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#efeee8] border border-[#e4e2da] text-[#1a1917] flex items-center justify-center shrink-0">
            <Mail className="w-4 h-4" strokeWidth={1.5} />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#1a1917]">Store contact details</h2>
            <p className="text-xs text-[#5c5952]">
              Contact details displayed on invoices, customer receipts, and notifications.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div>
            <label className="block text-xs font-medium text-[#1a1917] mb-1.5">
              Store name <span className="text-[#991b1b]">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Store name"
              className="w-full h-9 px-3 text-xs rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] placeholder:text-[#68645b] focus:outline-none focus:border-[#1a1917]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1a1917] mb-1.5">
              Contact email
            </label>
            <input
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="support@yourstore.com"
              className="w-full h-9 px-3 text-xs rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] placeholder:text-[#68645b] focus:outline-none focus:border-[#1a1917]"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#1a1917] mb-1.5">
              Phone number
            </label>
            <input
              type="tel"
              inputMode="numeric"
              pattern="[0-9]*"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(sanitizeDigitsOnly(e.target.value))}
              placeholder={phoneNumber ? phoneNumber : "03001234567"}
              className="w-full h-9 px-3 text-xs font-mono tabular-nums rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] placeholder:text-[#68645b] focus:outline-none focus:border-[#1a1917]"
            />
            {!phoneNumber && (
              <p className="text-[11px] text-[#92400e] mt-1">
                Adding a customer support phone number improves buyer confidence at checkout.
              </p>
            )}
          </div>

          {/* Physical Address Sub-section */}
          <div className="sm:col-span-2 pt-3 border-t border-[#e4e2da]">
            <div className="flex items-center gap-1.5 mb-3 text-xs font-medium text-[#5c5952]">
              <MapPin className="w-3.5 h-3.5" strokeWidth={1.5} />
              Store address
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#1a1917] mb-1.5">Street address</label>
                <input
                  type="text"
                  value={addressStreet}
                  onChange={(e) => setAddressStreet(e.target.value)}
                  placeholder="Street, building, floor"
                  className="w-full h-9 px-3 text-xs rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] placeholder:text-[#68645b] focus:outline-none focus:border-[#1a1917]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1a1917] mb-1.5">City</label>
                <input
                  type="text"
                  value={addressCity}
                  onChange={(e) => setAddressCity(e.target.value)}
                  placeholder="Karachi, Lahore, etc."
                  className="w-full h-9 px-3 text-xs rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] placeholder:text-[#68645b] focus:outline-none focus:border-[#1a1917]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1a1917] mb-1.5">State / province</label>
                <input
                  type="text"
                  value={addressState}
                  onChange={(e) => setAddressState(e.target.value)}
                  placeholder="Sindh, Punjab, etc."
                  className="w-full h-9 px-3 text-xs rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] placeholder:text-[#68645b] focus:outline-none focus:border-[#1a1917]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1a1917] mb-1.5">Postal code</label>
                <input
                  type="text"
                  value={addressPostalCode}
                  onChange={(e) => setAddressPostalCode(e.target.value)}
                  placeholder="75500"
                  className="w-full h-9 px-3 text-xs font-mono tabular-nums rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] placeholder:text-[#68645b] focus:outline-none focus:border-[#1a1917]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1a1917] mb-1.5">Country</label>
                <select
                  value={addressCountry}
                  onChange={(e) => setAddressCountry(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] focus:outline-none focus:border-[#1a1917]"
                >
                  <option value="Pakistan">Pakistan</option>
                  <option value="United States">United States</option>
                  <option value="United Kingdom">United Kingdom</option>
                  <option value="United Arab Emirates">United Arab Emirates</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION A3: STORE DEFAULTS */}
      <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#efeee8] border border-[#e4e2da] text-[#1a1917] flex items-center justify-center shrink-0">
            <Globe2 className="w-4 h-4" strokeWidth={1.5} />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#1a1917]">Store defaults</h2>
            <p className="text-xs text-[#5c5952]">
              Regional currency, measurement units, weight standards, and operating time zone.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          {/* Currency Display with Markets Linkage */}
          <div className="p-3.5 rounded-xl border border-[#e4e2da] bg-[#f7f6f2]">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-medium text-[#1a1917]">Store currency</span>
              <span className="text-xs font-mono font-medium text-[#1a1917] px-2 py-0.5 rounded-md bg-[#efeee8] border border-[#dcd9cf]">
                {currency}
              </span>
            </div>
            <p className="text-xs text-[#5c5952] mb-2.5">
              Primary currency used for orders and reporting.
            </p>
            <div className="flex items-center gap-2">
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="h-8 text-xs font-medium px-2.5 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] focus:outline-none focus:border-[#1a1917]"
              >
                <option value="PKR">PKR — Pakistani Rupee (Rs)</option>
                <option value="USD">USD — US Dollar ($)</option>
                <option value="AED">AED — Emirati Dirham (AED)</option>
                <option value="GBP">GBP — British Pound (£)</option>
                <option value="EUR">EUR — Euro (€)</option>
              </select>
              <Link
                href="/dashboard/settings"
                className="text-xs text-[#1a1917] hover:underline flex items-center gap-1 font-medium"
                title="Manage multi-currency in Markets"
              >
                <span>Markets</span>
                <ExternalLink className="w-3 h-3" strokeWidth={1.5} />
              </Link>
            </div>
          </div>

          {/* Backup Region */}
          <div className="p-3.5 rounded-xl border border-[#e4e2da] bg-[#f7f6f2]">
            <span className="text-xs font-medium text-[#1a1917] block mb-1">Backup region</span>
            <p className="text-xs text-[#5c5952] mb-2.5">
              Default regional pricing and shipping for customers outside defined markets.
            </p>
            <select
              value={backupRegion}
              onChange={(e) => setBackupRegion(e.target.value)}
              className="h-8 text-xs font-medium px-2.5 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] w-full focus:outline-none focus:border-[#1a1917]"
            >
              <option value="Pakistan">Pakistan (Default)</option>
              <option value="International">Rest of World</option>
              <option value="Middle East">Middle East</option>
            </select>
          </div>

          {/* Unit System */}
          <div>
            <label className="block text-xs font-medium text-[#1a1917] mb-1.5">
              Unit system
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setUnitSystem("metric")}
                className={`h-9 px-3 text-xs font-medium rounded-lg border text-center transition-colors ${
                  unitSystem === "metric"
                    ? "border-[#1a1917] bg-[#efeee8] text-[#1a1917]"
                    : "border-[#dcd9cf] bg-[#fdfcf9] text-[#5c5952] hover:bg-[#f7f6f2]"
                }`}
              >
                Metric (kg, cm)
              </button>
              <button
                type="button"
                onClick={() => setUnitSystem("imperial")}
                className={`h-9 px-3 text-xs font-medium rounded-lg border text-center transition-colors ${
                  unitSystem === "imperial"
                    ? "border-[#1a1917] bg-[#efeee8] text-[#1a1917]"
                    : "border-[#dcd9cf] bg-[#fdfcf9] text-[#5c5952] hover:bg-[#f7f6f2]"
                }`}
              >
                Imperial (lb, in)
              </button>
            </div>
          </div>

          {/* Default Weight Unit */}
          <div>
            <label className="block text-xs font-medium text-[#1a1917] mb-1.5">
              Default weight unit
            </label>
            <select
              value={weightUnit}
              onChange={(e) => setWeightUnit(e.target.value as WeightUnit)}
              className="w-full h-9 px-3 text-xs rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] focus:outline-none focus:border-[#1a1917]"
            >
              <option value="kg">Kilogram (kg)</option>
              <option value="g">Gram (g)</option>
              <option value="lb">Pound (lb)</option>
              <option value="oz">Ounce (oz)</option>
            </select>
          </div>

          {/* Time Zone */}
          <div className="sm:col-span-2">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-[#1a1917]">Store operating time zone</label>
              <span className="text-[11px] text-[#68645b]">Used for analytics &amp; orders</span>
            </div>
            <select
              value={storeTimezone}
              onChange={(e) => setStoreTimezone(e.target.value)}
              className="w-full h-9 px-3 text-xs rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] focus:outline-none focus:border-[#1a1917]"
            >
              <option value="Asia/Karachi">Islamabad, Karachi (GMT+5:00)</option>
              <option value="Asia/Dubai">Dubai, Abu Dhabi (GMT+4:00)</option>
              <option value="Asia/Riyadh">Riyadh (GMT+3:00)</option>
              <option value="Europe/London">London, Greenwich (GMT+0:00)</option>
              <option value="America/New_York">Eastern Time (US &amp; Canada) (GMT-5:00)</option>
              <option value="America/Los_Angeles">Pacific Time (US &amp; Canada) (GMT-8:00)</option>
            </select>
          </div>
        </div>
      </div>

      {/* SECTION A4: ORDER ID FORMAT */}
      <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#efeee8] border border-[#e4e2da] text-[#1a1917] flex items-center justify-center shrink-0">
            <Hash className="w-4 h-4" strokeWidth={1.5} />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#1a1917]">Order ID format</h2>
            <p className="text-xs text-[#5c5952]">
              Customize the prefix and suffix used for generated order numbers while preserving sequence uniqueness.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div>
            <label className="block text-xs font-medium text-[#1a1917] mb-1.5">Prefix</label>
            <input
              type="text"
              value={orderIdPrefix}
              onChange={(e) => setOrderIdPrefix(e.target.value)}
              placeholder="#"
              maxLength={10}
              className="w-full h-9 px-3 text-xs font-mono rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] focus:outline-none focus:border-[#1a1917]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1a1917] mb-1.5">Suffix</label>
            <input
              type="text"
              value={orderIdSuffix}
              onChange={(e) => setOrderIdSuffix(e.target.value)}
              placeholder="-A"
              maxLength={10}
              className="w-full h-9 px-3 text-xs font-mono rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] focus:outline-none focus:border-[#1a1917]"
            />
          </div>

          {/* Live Preview Card */}
          <div className="sm:col-span-2 p-3.5 rounded-lg border border-[#e4e2da] bg-[#f7f6f2] flex items-center justify-between">
            <span className="text-xs text-[#5c5952]">Your order numbers appear as</span>
            <span className="text-xs font-mono font-semibold text-[#1a1917] px-3 py-1 rounded-md bg-[#fdfcf9] border border-[#dcd9cf] tabular-nums">
              {orderPreview}
            </span>
          </div>
        </div>
      </div>

      {/* SECTION A5: ORDER PROCESSING RULES */}
      <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#efeee8] border border-[#e4e2da] text-[#1a1917] flex items-center justify-center shrink-0">
            <PackageCheck className="w-4 h-4" strokeWidth={1.5} />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#1a1917]">Order processing</h2>
            <p className="text-xs text-[#5c5952]">
              Configure automatic fulfillment workflows and order closure triggers.
            </p>
          </div>
        </div>

        <div className="space-y-2.5 pt-1">
          <span className="text-xs font-medium text-[#1a1917] block">After an order has been paid</span>

          <label className="flex items-start gap-3 p-3 rounded-lg border border-[#e4e2da] bg-[#f7f6f2]/50 hover:bg-[#efeee8]/70 cursor-pointer transition-colors">
            <input
              type="radio"
              name="auto_fulfill"
              value="all"
              checked={autoFulfillMode === "all"}
              onChange={() => setAutoFulfillMode("all")}
              className="mt-0.5 accent-[#1a1917]"
            />
            <div>
              <span className="text-xs font-medium text-[#1a1917] block">
                Automatically fulfill all order line items
              </span>
              <span className="text-xs text-[#5c5952]">
                All physical and digital items are marked fulfilled once payment confirms.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 p-3 rounded-lg border border-[#e4e2da] bg-[#f7f6f2]/50 hover:bg-[#efeee8]/70 cursor-pointer transition-colors">
            <input
              type="radio"
              name="auto_fulfill"
              value="gift_cards"
              checked={autoFulfillMode === "gift_cards"}
              onChange={() => setAutoFulfillMode("gift_cards")}
              className="mt-0.5 accent-[#1a1917]"
            />
            <div>
              <span className="text-xs font-medium text-[#1a1917] block">
                Automatically fulfill only gift cards
              </span>
              <span className="text-xs text-[#5c5952]">
                Gift cards fulfill instantly while physical goods wait for warehouse picking.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 p-3 rounded-lg border border-[#e4e2da] bg-[#f7f6f2]/50 hover:bg-[#efeee8]/70 cursor-pointer transition-colors">
            <input
              type="radio"
              name="auto_fulfill"
              value="none"
              checked={autoFulfillMode === "none"}
              onChange={() => setAutoFulfillMode("none")}
              className="mt-0.5 accent-[#1a1917]"
            />
            <div>
              <span className="text-xs font-medium text-[#1a1917] block">
                Do not automatically fulfill any order line items
              </span>
              <span className="text-xs text-[#5c5952]">
                Fulfillments require manual confirmation or courier dispatch booking.
              </span>
            </div>
          </label>

          <div className="pt-3 border-t border-[#e4e2da]">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={autoArchiveOrders}
                onChange={(e) => setAutoArchiveOrders(e.target.checked)}
                className="mt-0.5 rounded accent-[#1a1917]"
              />
              <div>
                <span className="text-xs font-medium text-[#1a1917] block">
                  Automatically archive the order
                </span>
                <span className="text-xs text-[#5c5952]">
                  Orders archive once fulfilled and paid or refunded.
                </span>
              </div>
            </label>
          </div>
        </div>
      </div>

      {/* SECTION A6: STORE ASSETS (BRAND & METAFIELDS) */}
      <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#efeee8] border border-[#e4e2da] text-[#1a1917] flex items-center justify-center shrink-0">
            <Palette className="w-4 h-4" strokeWidth={1.5} />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#1a1917]">Store assets &amp; brand</h2>
            <p className="text-xs text-[#5c5952]">
              Manage brand tagline, accent color, and store metadata.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div>
            <label className="block text-xs font-medium text-[#1a1917] mb-1.5">Brand tagline</label>
            <input
              type="text"
              value={brandSlogan}
              onChange={(e) => setBrandSlogan(e.target.value)}
              placeholder="e.g. Tailored cotton essentials"
              className="w-full h-9 px-3 text-xs rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] placeholder:text-[#68645b] focus:outline-none focus:border-[#1a1917]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1a1917] mb-1.5">Primary brand color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={brandPrimaryColor}
                onChange={(e) => setBrandPrimaryColor(e.target.value)}
                className="w-9 h-9 p-0.5 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] cursor-pointer"
              />
              <input
                type="text"
                value={brandPrimaryColor}
                onChange={(e) => setBrandPrimaryColor(e.target.value)}
                className="w-full h-9 px-3 text-xs font-mono rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] focus:outline-none focus:border-[#1a1917]"
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#1a1917] mb-1.5">Short store bio / description</label>
            <textarea
              rows={2}
              value={brandDescription}
              onChange={(e) => setBrandDescription(e.target.value)}
              placeholder="Brief overview displayed across storefront footers and checkout headers..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] placeholder:text-[#68645b] focus:outline-none focus:border-[#1a1917]"
            />
          </div>
        </div>
      </div>

      {/* Save Button */}
      <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#e4e2da]">
        <button
          type="submit"
          disabled={saving}
          className="h-9 px-5 rounded-lg bg-[#1a1917] hover:bg-[#2c2a27] text-[#fdfcf9] text-xs font-medium transition-colors disabled:opacity-50"
        >
          {saving ? "Saving changes..." : "Save general settings"}
        </button>
      </div>
    </form>
  );
}
