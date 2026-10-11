"use client";

import React, { useState } from "react";
import { User, Phone, Mail, ShieldCheck, CheckCircle2, Save } from "lucide-react";
import { CustomerProfileData } from "@/lib/customer-accounts/types";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";

interface ProfileClientProps {
  storeSlug: string;
  customer: CustomerProfileData;
  globalSettings: GlobalThemeSettings;
}

export function ProfileClient({
  storeSlug,
  customer,
  globalSettings,
}: ProfileClientProps) {
  const [name, setName] = useState(customer.name || "");
  const [phone, setPhone] = useState(customer.phone || "");
  const [marketingOptIn, setMarketingOptIn] = useState(customer.marketing_opt_in ?? true);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setSaved(false);

    try {
      const res = await fetch(`/api/storefront/account?storeSlug=${storeSlug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          marketing_opt_in: marketingOptIn,
        }),
      });

      if (res.ok) {
        setSaved(true);
        setTimeout(() => setSaved(false), 4000);
      } else {
        alert("Failed to update profile.");
      }
    } catch {
      alert("Network error.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Profile Details Form Card */}
      <div className="bg-white rounded-xl border border-neutral-200 p-6 sm:p-8 shadow-xs">
        <div className="pb-6 border-b border-neutral-200 mb-6">
          <h2
            className="text-lg font-bold text-neutral-900"
            style={{ fontFamily: globalSettings.typography.headingFont }}
          >
            Personal Details
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Update your account details and contact preferences.
          </p>
        </div>

        {saved && (
          <div className="mb-6 p-4 rounded-xl bg-neutral-100 border border-neutral-300 text-neutral-900 text-xs flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-neutral-900 shrink-0" />
            <span>Profile details updated successfully!</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wide mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <User className="absolute left-3 top-3 w-4 h-4 text-neutral-400" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-10 pr-3 py-2.5 text-sm bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-none focus:border-neutral-950"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wide mb-1.5">
                Phone Number
              </label>
              <div className="relative">
                <Phone className="absolute left-3 top-3 w-4 h-4 text-neutral-400" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+92 300 1234567"
                  className="w-full pl-10 pr-3 py-2.5 text-sm bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-none focus:border-neutral-950"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wide mb-1.5">
              Email Address (Verified)
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 w-4 h-4 text-neutral-400" />
              <input
                type="email"
                disabled
                value={customer.email}
                className="w-full pl-10 pr-3 py-2.5 text-sm bg-neutral-100/80 border border-neutral-200 rounded-lg text-neutral-500 cursor-not-allowed"
              />
            </div>
            <p className="text-[11px] text-neutral-400 mt-1">
              Your email is used for passwordless OTP verification and order tracking.
            </p>
          </div>

          {/* Marketing Consents (Section 11.6 Privacy & Consent) */}
          <div className="pt-6 border-t border-neutral-100">
            <h3 className="text-xs font-bold text-neutral-900 uppercase tracking-wider mb-3">
              Communication Preferences
            </h3>
            <div className="space-y-3">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={marketingOptIn}
                  onChange={(e) => setMarketingOptIn(e.target.checked)}
                  className="mt-0.5 rounded border-neutral-300 text-neutral-900 focus:ring-0"
                />
                <div>
                  <span className="text-xs font-bold text-neutral-800 block">
                    Product Drops & Exclusive Promotions
                  </span>
                  <span className="text-[11px] text-neutral-500 block">
                    Receive announcements regarding new arrivals and seasonal sale events.
                  </span>
                </div>
              </label>
            </div>
          </div>

          <div className="pt-6 flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: globalSettings.colors.primary }}
            >
              <Save className="w-4 h-4" />
              {loading ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>

      {/* Security & Account Information Card */}
      <div className="bg-white rounded-xl border border-neutral-200 p-6 shadow-xs">
        <div className="flex items-center gap-2 mb-3 text-neutral-900">
          <ShieldCheck className="w-5 h-5 text-neutral-900" />
          <h3 className="text-sm font-bold uppercase tracking-wide">
            Security & Session State
          </h3>
        </div>
        <div className="text-xs text-neutral-500 space-y-2">
          <p>
            • Authenticated via <strong>Secure Single-Use Email OTP</strong> (OWASP Session Standard)
          </p>
          <p>
            • Customer Account ID: <code className="bg-neutral-100 px-1.5 py-0.5 rounded font-mono text-[11px] text-neutral-800">{customer.id}</code>
          </p>
          <p>
            • Account Created: <strong>{new Date(customer.created_at).toLocaleDateString()}</strong>
          </p>
          <p>
            • Multi-tenant constraint: This account is private and strictly isolated to this store.
          </p>
        </div>
      </div>
    </div>
  );
}
