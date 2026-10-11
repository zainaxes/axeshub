"use client";

import React, { useState } from "react";
import Link from "next/link";
import { updateGeneralSettings } from "@/app/dashboard/settings/actions";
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
  const [brandPrimaryColor, setBrandPrimaryColor] = useState(store.brand_assets?.colors?.primary || "#10b981");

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

      {/* SECTION A1: BUSINESS DETAILS */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#e9e9e0] text-neutral-900 dark:text-neutral-100 flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground">Business details</h2>
              <p className="text-xs text-muted-foreground">
                Identify the business entity used for financial products, markets, and tax compliance.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Legal business name
            </label>
            <input
              type="text"
              value={legalBusinessName}
              onChange={(e) => setLegalBusinessName(e.target.value)}
              placeholder="e.g. Zedwix Commerce Pvt Ltd"
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-neutral-400 focus:border-neutral-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Country / Region
            </label>
            <select
              value={businessCountryRegion}
              onChange={(e) => setBusinessCountryRegion(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-neutral-400 focus:border-neutral-500"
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
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Tax ID / NTN (Optional)
            </label>
            <input
              type="text"
              value={businessTaxId}
              onChange={(e) => setBusinessTaxId(e.target.value)}
              placeholder="e.g. NTN-9842104"
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-neutral-400 focus:border-neutral-500"
            />
          </div>
        </div>
      </div>

      {/* SECTION A2: STORE CONTACT DETAILS */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#e9e9e0] text-neutral-900 dark:text-neutral-100 flex items-center justify-center">
            <Mail className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-foreground">Store contact details</h2>
            <p className="text-xs text-muted-foreground">
              Contact information displayed on invoices, customer receipts, and notifications.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Store name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Store name"
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-neutral-400 focus:border-neutral-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Contact email
            </label>
            <input
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="support@yourstore.com"
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-neutral-400 focus:border-neutral-500"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Phone number
            </label>
            <input
              type="tel"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder={phoneNumber ? phoneNumber : "No phone number added"}
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-neutral-400 focus:border-neutral-500"
            />
            {!phoneNumber && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
                No phone number configured. Adding a support number improves customer trust.
              </p>
            )}
          </div>

          {/* Physical Address Sub-section */}
          <div className="sm:col-span-2 pt-2 border-t border-border/60">
            <div className="flex items-center gap-1.5 mb-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              <MapPin className="w-3.5 h-3.5" />
              Store Address
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-foreground mb-1">Street Address</label>
                <input
                  type="text"
                  value={addressStreet}
                  onChange={(e) => setAddressStreet(e.target.value)}
                  placeholder="Street, Building, Floor"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground mb-1">City</label>
                <input
                  type="text"
                  value={addressCity}
                  onChange={(e) => setAddressCity(e.target.value)}
                  placeholder="Karachi, Lahore, etc."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground mb-1">State / Province</label>
                <input
                  type="text"
                  value={addressState}
                  onChange={(e) => setAddressState(e.target.value)}
                  placeholder="Sindh, Punjab, etc."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground mb-1">Postal Code</label>
                <input
                  type="text"
                  value={addressPostalCode}
                  onChange={(e) => setAddressPostalCode(e.target.value)}
                  placeholder="75500"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground mb-1">Country</label>
                <select
                  value={addressCountry}
                  onChange={(e) => setAddressCountry(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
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
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#e9e9e0] text-neutral-900 dark:text-neutral-100 flex items-center justify-center">
            <Globe2 className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-foreground">Store defaults</h2>
            <p className="text-xs text-muted-foreground">
              Regional currency, measurement units, weight standards, and operating time zone.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          {/* Currency Display with Markets Linkage */}
          <div className="p-3 rounded-lg border border-border bg-muted/30">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-semibold text-foreground">Store Currency</span>
              <span className="text-xs font-mono font-bold text-neutral-900 dark:text-neutral-100 dark:text-neutral-300 px-2 py-0.5 rounded bg-[#e9e9e0] dark:bg-neutral-800/40 border border-[#d6d6cb]">
                {currency}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mb-2">
              Primary currency used for orders and reporting.
            </p>
            <div className="flex items-center gap-2">
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="text-xs font-medium px-2 py-1.5 rounded border border-border bg-background"
              >
                <option value="PKR">PKR — Pakistani Rupee (Rs)</option>
                <option value="USD">USD — US Dollar ($)</option>
                <option value="AED">AED — Emirati Dirham (AED)</option>
                <option value="GBP">GBP — British Pound (£)</option>
                <option value="EUR">EUR — Euro (€)</option>
              </select>
              <Link
                href="/dashboard/settings"
                className="text-xs text-neutral-900 dark:text-neutral-100 hover:underline flex items-center gap-1"
                title="Manage multi-currency in Markets"
              >
                <span>Markets</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          </div>

          {/* Backup Region */}
          <div className="p-3 rounded-lg border border-border bg-muted/30">
            <span className="text-xs font-semibold text-foreground block mb-1">Backup Region</span>
            <p className="text-xs text-muted-foreground mb-2">
              Provides default regional pricing and shipping for customers outside defined markets.
            </p>
            <select
              value={backupRegion}
              onChange={(e) => setBackupRegion(e.target.value)}
              className="text-xs font-medium px-2 py-1.5 rounded border border-border bg-background w-full"
            >
              <option value="Pakistan">Pakistan (Default)</option>
              <option value="International">Rest of World</option>
              <option value="Middle East">Middle East</option>
            </select>
          </div>

          {/* Unit System */}
          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Unit system
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setUnitSystem("metric")}
                className={`py-2 px-3 text-xs font-medium rounded-lg border text-center transition-colors ${
                  unitSystem === "metric"
                    ? "border-neutral-900 dark:border-neutral-100 bg-[#e9e9e0]/60 dark:bg-neutral-800/20 text-neutral-900 dark:text-neutral-100 dark:text-neutral-300 font-semibold"
                    : "border-border bg-background text-muted-foreground hover:bg-muted"
                }`}
              >
                Metric (kg, cm)
              </button>
              <button
                type="button"
                onClick={() => setUnitSystem("imperial")}
                className={`py-2 px-3 text-xs font-medium rounded-lg border text-center transition-colors ${
                  unitSystem === "imperial"
                    ? "border-neutral-900 dark:border-neutral-100 bg-[#e9e9e0]/60 dark:bg-neutral-800/20 text-neutral-900 dark:text-neutral-100 dark:text-neutral-300 font-semibold"
                    : "border-border bg-background text-muted-foreground hover:bg-muted"
                }`}
              >
                Imperial (lb, in)
              </button>
            </div>
          </div>

          {/* Default Weight Unit */}
          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Default weight unit
            </label>
            <select
              value={weightUnit}
              onChange={(e) => setWeightUnit(e.target.value as WeightUnit)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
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
              <label className="text-xs font-medium text-foreground">Store operating time zone</label>
              <span className="text-[11px] text-muted-foreground">Used for analytics &amp; orders</span>
            </div>
            <select
              value={storeTimezone}
              onChange={(e) => setStoreTimezone(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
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
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#e9e9e0] text-neutral-900 dark:text-neutral-100 flex items-center justify-center">
            <Hash className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-foreground">Order ID format</h2>
            <p className="text-xs text-muted-foreground">
              Customize the prefix and suffix used for generated order numbers without breaking sequence uniqueness.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">Prefix</label>
            <input
              type="text"
              value={orderIdPrefix}
              onChange={(e) => setOrderIdPrefix(e.target.value)}
              placeholder="#"
              maxLength={10}
              className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-border bg-background"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">Suffix</label>
            <input
              type="text"
              value={orderIdSuffix}
              onChange={(e) => setOrderIdSuffix(e.target.value)}
              placeholder="-A"
              maxLength={10}
              className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-border bg-background"
            />
          </div>

          {/* Live Preview Card */}
          <div className="sm:col-span-2 p-3.5 rounded-lg border border-border/80 bg-muted/40 flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Your order numbers will appear as:</span>
            <span className="text-sm font-mono font-bold text-foreground px-3 py-1 rounded-md bg-background border border-border shadow-2xs">
              {orderPreview}
            </span>
          </div>
        </div>
      </div>

      {/* SECTION A5: ORDER PROCESSING RULES */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#e9e9e0] text-neutral-900 dark:text-neutral-100 flex items-center justify-center">
            <PackageCheck className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-foreground">Order processing</h2>
            <p className="text-xs text-muted-foreground">
              Configure automatic fulfillment workflows and order closure triggers.
            </p>
          </div>
        </div>

        <div className="space-y-3 pt-2">
          <span className="text-xs font-semibold text-foreground block">After an order has been paid</span>

          <label className="flex items-start gap-3 p-3 rounded-lg border border-border bg-background hover:bg-muted/40 cursor-pointer transition-colors">
            <input
              type="radio"
              name="auto_fulfill"
              value="all"
              checked={autoFulfillMode === "all"}
              onChange={() => setAutoFulfillMode("all")}
              className="mt-0.5 text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
            />
            <div>
              <span className="text-xs font-semibold text-foreground block">
                Automatically fulfill all order line items
              </span>
              <span className="text-xs text-muted-foreground">
                All physical and digital items will be automatically marked as fulfilled once payment is confirmed.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 p-3 rounded-lg border border-border bg-background hover:bg-muted/40 cursor-pointer transition-colors">
            <input
              type="radio"
              name="auto_fulfill"
              value="gift_cards"
              checked={autoFulfillMode === "gift_cards"}
              onChange={() => setAutoFulfillMode("gift_cards")}
              className="mt-0.5 text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
            />
            <div>
              <span className="text-xs font-semibold text-foreground block">
                Automatically fulfill only gift cards
              </span>
              <span className="text-xs text-muted-foreground">
                Gift cards will be fulfilled and emailed instantly, while physical goods remain unfulfilled for warehouse picking.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 p-3 rounded-lg border border-border bg-background hover:bg-muted/40 cursor-pointer transition-colors">
            <input
              type="radio"
              name="auto_fulfill"
              value="none"
              checked={autoFulfillMode === "none"}
              onChange={() => setAutoFulfillMode("none")}
              className="mt-0.5 text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
            />
            <div>
              <span className="text-xs font-semibold text-foreground block">
                Do not automatically fulfill any order line items
              </span>
              <span className="text-xs text-muted-foreground">
                All fulfillments require manual confirmation or warehouse scanner dispatch.
              </span>
            </div>
          </label>

          <div className="pt-3 border-t border-border/60">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={autoArchiveOrders}
                onChange={(e) => setAutoArchiveOrders(e.target.checked)}
                className="mt-0.5 rounded text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
              />
              <div>
                <span className="text-xs font-semibold text-foreground block">
                  Automatically archive the order
                </span>
                <span className="text-xs text-muted-foreground">
                  Orders will be archived automatically after they are fulfilled and paid or refunded.
                </span>
              </div>
            </label>
          </div>
        </div>
      </div>

      {/* SECTION A6: STORE ASSETS (BRAND & METAFIELDS) */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#e9e9e0] text-neutral-900 dark:text-neutral-100 flex items-center justify-center">
            <Palette className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-foreground">Store assets &amp; Brand</h2>
            <p className="text-xs text-muted-foreground">
              Manage centralized brand assets, slogan, primary brand palette, and structured metafields.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">Brand Slogan</label>
            <input
              type="text"
              value={brandSlogan}
              onChange={(e) => setBrandSlogan(e.target.value)}
              placeholder="e.g. Elevating Pakistani Commerce"
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">Primary Brand Color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={brandPrimaryColor}
                onChange={(e) => setBrandPrimaryColor(e.target.value)}
                className="w-9 h-9 p-0.5 rounded border border-border bg-background cursor-pointer"
              />
              <input
                type="text"
                value={brandPrimaryColor}
                onChange={(e) => setBrandPrimaryColor(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-border bg-background"
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-foreground mb-1.5">Short Store Bio / Description</label>
            <textarea
              rows={2}
              value={brandDescription}
              onChange={(e) => setBrandDescription(e.target.value)}
              placeholder="Brief overview used across theme footers and checkout headers..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
            />
          </div>
        </div>
      </div>

      {/* Save Button */}
      <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-neutral-200 dark:text-neutral-900 text-sm font-semibold transition-colors disabled:opacity-50 shadow-xs"
        >
          {saving ? "Saving changes..." : "Save general settings"}
        </button>
      </div>
    </form>
  );
}
