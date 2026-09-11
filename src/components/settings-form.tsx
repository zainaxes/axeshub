"use client";

import { useState } from "react";
import { updateStoreSettings } from "@/app/dashboard/settings/actions";

interface SettingsFormProps {
  store: {
    name: string;
    slug: string;
    whatsapp_number: string | null;
    instagram_url: string | null;
    contact_number: string | null;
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
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);

    const result = await updateStoreSettings({
      name,
      whatsappNumber,
      instagramUrl,
      contactNumber,
    });

    if (result.success) {
      setSuccess("Settings saved");
      setTimeout(() => setSuccess(null), 3000);
    } else {
      setError(result.error ?? "Something went wrong.");
    }

    setSaving(false);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-lg">
      {error && (
        <div
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {error}
        </div>
      )}
      {success && (
        <div
          className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
          role="status"
        >
          {success}
        </div>
      )}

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
          Contact Zedwix to change your store slug.
        </p>
      </div>

      <div>
        <label
          htmlFor="whatsapp-number"
          className="block text-sm font-medium mb-1.5"
        >
          WhatsApp number
        </label>
        <input
          id="whatsapp-number"
          type="tel"
          value={whatsappNumber}
          onChange={(e) => setWhatsappNumber(e.target.value)}
          placeholder="+923001234567"
          className="block w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
        />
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
          Contact number
        </label>
        <input
          id="contact-number"
          type="tel"
          value={contactNumber}
          onChange={(e) => setContactNumber(e.target.value)}
          placeholder="+923001234567"
          className="block w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
        />
      </div>

      <button
        type="submit"
        disabled={saving}
        className="rounded-md bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {saving ? "Saving..." : "Save settings"}
      </button>
    </form>
  );
}
