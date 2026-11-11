"use client";

import { useState } from "react";
import { updateStoreSettings } from "@/app/dashboard/settings/actions";
import { sanitizeDigitsOnly } from "@/lib/validation/auth-inputs";


interface SettingsFormProps {
  store: {
    name: string;
    slug: string;
    whatsapp_number: string | null;
    instagram_url: string | null;
    contact_number: string | null;
    theme_config?: any;
    custom_domain?: string | null;
  };
}

export function SettingsForm({ store }: SettingsFormProps) {
  const [name, setName] = useState(store.name);
  const [whatsappNumber, setWhatsappNumber] = useState(
    store.whatsapp_number ?? ""
  );
  const [instagramUrl, setInstagramUrl] = useState(
    store.instagram_url ?? ""
  );
  const [contactNumber, setContactNumber] = useState(
    store.contact_number ?? ""
  );
  const [customDomain, setCustomDomain] = useState(
    store.custom_domain || store.theme_config?.custom_domain || ""
  );

  // Shipping Configuration State
  const initialShipping = store.theme_config?.shipping || {};
  const [deliveryFee, setDeliveryFee] = useState<number>(
    initialShipping.deliveryFee !== undefined ? Number(initialShipping.deliveryFee) : 250
  );
  const [freeShippingEnabled, setFreeShippingEnabled] = useState<boolean>(
    initialShipping.freeShippingEnabled !== undefined ? Boolean(initialShipping.freeShippingEnabled) : true
  );
  const [freeShippingThreshold, setFreeShippingThreshold] = useState<string>(
    initialShipping.freeShippingThreshold !== null && initialShipping.freeShippingThreshold !== undefined
      ? String(initialShipping.freeShippingThreshold)
      : "3000"
  );
  const [estimatedDays, setEstimatedDays] = useState<string>(
    initialShipping.estimatedDays || "2-4 Business Days"
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);

    const parsedThreshold = freeShippingEnabled
      ? Number(freeShippingThreshold) || 0
      : null;

    const result = await updateStoreSettings({
      name,
      whatsappNumber,
      instagramUrl,
      contactNumber,
      customDomain: customDomain.trim(),
      shipping: {
        deliveryFee: Math.max(0, Number(deliveryFee) || 0),
        freeShippingEnabled,
        freeShippingThreshold: parsedThreshold,
        estimatedDays: estimatedDays.trim() || "2-4 Business Days",
      },
    });

    if (result.success) {
      setSuccess("Store settings and delivery rates saved successfully!");
      setTimeout(() => setSuccess(null), 4000);
    } else {
      setError(result.error ?? "Something went wrong.");
    }

    setSaving(false);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8 max-w-xl">
      {error && (
        <div
          className="rounded-md border border-[#b98390] bg-[#dfc5cc] px-4 py-3 text-sm text-[#7f1d1d] font-medium"
          role="alert"
        >
          {error}
        </div>
      )}
      {success && (
        <div
          className="rounded-md border border-[#87a987] bg-[#c1d3c1] px-4 py-3 text-sm text-[#1e3f20] font-medium flex items-center gap-2"
          role="status"
        >
          <svg className="w-4 h-4 text-[#1e3f20] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
          {success}
        </div>
      )}

      {/* Store Identity & Contact */}
      <div className="space-y-4">
        <h2 className="text-base font-semibold text-foreground">General Information</h2>

        <div>
          <label htmlFor="store-name" className="block text-sm font-medium mb-1.5">
            Store name
          </label>
          <input
            id="store-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="block w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1.5 text-muted-foreground">
            Store URL slug
          </label>
          <p className="text-sm text-muted-foreground bg-muted rounded-md px-3 py-2.5 border border-border">
            {store.slug}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Store slug is permanent and maps directly to your web storefront address at <code>/s/{store.slug}</code>.
          </p>
        </div>

        {/* Custom Domain (Option B: Cloudflare for SaaS Architecture) */}
        <div className="rounded-lg border border-border bg-card p-4 space-y-3">
          <div>
            <label htmlFor="custom-domain" className="block text-sm font-medium text-foreground">
              Custom Domain (Cloudflare / SSL Powered)
            </label>
            <p className="text-xs text-muted-foreground mt-0.5">
              Connect your own custom domain (e.g. <code>shop.yourbrand.com</code> or <code>yourbrand.com</code>).
            </p>
          </div>

          <div className="flex gap-2">
            <input
              id="custom-domain"
              type="text"
              value={customDomain}
              onChange={(e) => setCustomDomain(e.target.value.toLowerCase().replace(/https?:\/\//, "").replace(/\/$/, ""))}
              placeholder="e.g. shop.fashionest.com"
              className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </div>

          {customDomain && (
            <div className="rounded-md bg-[#bbb4c4] border border-[#a59cb0] p-3 text-xs space-y-1.5 font-mono">
              <div className="font-sans font-semibold text-[#000000] flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#1e3f20]"></span>
                DNS Configuration for {customDomain}:
              </div>
              <div className="text-[#1f1c24] font-sans">
                Add the following DNS record at your domain provider (GoDaddy, Namecheap, Cloudflare):
              </div>
              <div className="bg-[#d6d1dc] border border-[#968da3] rounded px-2.5 py-1.5 text-xs text-[#000000] select-all">
                <strong>Type:</strong> CNAME &nbsp;|&nbsp; <strong>Name:</strong> {customDomain.includes(".") && !customDomain.startsWith("www.") ? customDomain.split(".")[0] : "@"} &nbsp;|&nbsp; <strong>Target:</strong> {process.env.NEXT_PUBLIC_CNAME_TARGET || "axeshub.zainaxes.com"}
              </div>
              <p className="font-sans text-[11px] text-muted-foreground">
                Automatic SSL is issued by Cloudflare Edge Gateway within 5-15 minutes once DNS propagates.
              </p>
            </div>
          )}
        </div>

        <div>
          <label
            htmlFor="whatsapp-number"
            className="block text-sm font-medium mb-1.5"
          >
            WhatsApp ordering number
          </label>
          <input
            id="whatsapp-number"
            type="tel"
            inputMode="numeric"
            pattern="[0-9]*"
            value={whatsappNumber}
            onChange={(e) => setWhatsappNumber(sanitizeDigitsOnly(e.target.value))}
            placeholder="923001234567"
            className="block w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
          />
          <p className="text-xs text-muted-foreground mt-1">
            Customers use this to send WhatsApp order inquiries directly from your storefront.
          </p>
        </div>

        <div>
          <label
            htmlFor="instagram-url"
            className="block text-sm font-medium mb-1.5"
          >
            Instagram URL
          </label>
          <input
            id="instagram-url"
            type="url"
            value={instagramUrl}
            onChange={(e) => setInstagramUrl(e.target.value)}
            placeholder="https://instagram.com/yourstore"
            className="block w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>

        <div>
          <label
            htmlFor="contact-number"
            className="block text-sm font-medium mb-1.5"
          >
            Support contact phone
          </label>
          <input
            id="contact-number"
            type="tel"
            inputMode="numeric"
            pattern="[0-9]*"
            value={contactNumber}
            onChange={(e) => setContactNumber(sanitizeDigitsOnly(e.target.value))}
            placeholder="923001234567"
            className="block w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>
      </div>

      {/* Delivery & Shipping Rates Management */}
      <div className="pt-6 border-t border-border space-y-5">
        <div>
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
              <rect x="1" y="3" width="15" height="13" rx="1" />
              <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
              <circle cx="5.5" cy="18.5" r="2.5" />
              <circle cx="18.5" cy="18.5" r="2.5" />
            </svg>
            <h2 className="text-base font-semibold text-foreground">Delivery & Shipping Rates</h2>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Manage your delivery fee anytime as fuel and courier rates fluctuate so your business never bears the loss.
          </p>
        </div>

        {/* Standard Delivery Fee */}
        <div>
          <label htmlFor="delivery-fee" className="block text-sm font-medium mb-1.5">
            Standard Delivery Fee (PKR)
          </label>
          <div className="relative">
            <span className="absolute left-3 top-2.5 text-sm text-muted-foreground font-semibold">Rs.</span>
            <input
              id="delivery-fee"
              type="number"
              min="0"
              step="10"
              value={deliveryFee}
              onChange={(e) => setDeliveryFee(Math.max(0, parseInt(e.target.value, 10) || 0))}
              required
              className="block w-full rounded-md border border-input bg-background pl-12 pr-3 py-2.5 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Standard courier charge applied at checkout for Cash on Delivery (COD).
          </p>
        </div>

        {/* Free Shipping Toggle */}
        <div className="rounded-lg border border-border p-4 bg-muted/30 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <label htmlFor="free-shipping-toggle" className="text-sm font-medium cursor-pointer">
                Free Delivery Promotion
              </label>
              <p className="text-xs text-muted-foreground">
                Encourage higher order values by offering free shipping on carts above a minimum spend.
              </p>
            </div>
            <input
              id="free-shipping-toggle"
              type="checkbox"
              checked={freeShippingEnabled}
              onChange={(e) => setFreeShippingEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer"
            />
          </div>

          {freeShippingEnabled && (
            <div className="pt-2 border-t border-border">
              <label htmlFor="free-shipping-threshold" className="block text-xs font-semibold text-foreground mb-1">
                Minimum Cart Total for Free Delivery (PKR)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-sm text-muted-foreground font-semibold">Rs.</span>
                <input
                  id="free-shipping-threshold"
                  type="number"
                  min="0"
                  step="100"
                  value={freeShippingThreshold}
                  onChange={(e) => setFreeShippingThreshold(e.target.value)}
                  placeholder="3000"
                  className="block w-full rounded-md border border-input bg-background pl-12 pr-3 py-2 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Carts of Rs. {Number(freeShippingThreshold || 0).toLocaleString()} or higher get FREE delivery automatically.
              </p>
            </div>
          )}
        </div>

        {/* Estimated Days */}
        <div>
          <label htmlFor="estimated-days" className="block text-sm font-medium mb-1.5">
            Estimated Delivery Timeframe
          </label>
          <input
            id="estimated-days"
            type="text"
            value={estimatedDays}
            onChange={(e) => setEstimatedDays(e.target.value)}
            placeholder="2-4 Business Days"
            className="block w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
          />
          <p className="text-xs text-muted-foreground mt-1">
            Displayed on your checkout receipts and customer order notifications.
          </p>
        </div>

        {/* Live Policy Preview */}
        <div className="rounded-lg bg-primary/5 border border-primary/20 p-3.5 text-xs space-y-1.5">
          <div className="font-semibold text-primary flex items-center gap-1.5">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3m.08 4h.01" />
            </svg> Customer Checkout Policy Preview:
          </div>
          <div className="text-muted-foreground">
            • Orders below {freeShippingEnabled ? `Rs. ${Number(freeShippingThreshold || 0).toLocaleString()}` : "any amount"}:{" "}
            <span className="font-semibold text-foreground">Rs. {deliveryFee}</span>
          </div>
          {freeShippingEnabled && (
            <div className="text-muted-foreground">
              • Orders of Rs. {Number(freeShippingThreshold || 0).toLocaleString()}+:{" "}
              <span className="font-semibold text-[#1e3f20]">FREE SHIPPING</span>
            </div>
          )}
          <div className="text-muted-foreground">
            • Estimated transit time: <span className="font-semibold text-foreground">{estimatedDays}</span>
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="rounded-md bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
      >
        {saving ? "Saving settings..." : "Save settings"}
      </button>
    </form>
  );
}

