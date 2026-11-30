"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";

interface StoreSlugInputProps {
  onConfirm: (slug: string) => void | Promise<void>;
}

export function StoreSlugInput({ onConfirm }: StoreSlugInputProps) {
  const [slug, setSlug] = useState("");
  const [checking, setChecking] = useState(false);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [reason, setReason] = useState<string>("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const normalized = slug
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  async function checkAvailability(val: string) {
    if (val.length < 2) {
      setAvailable(null);
      setReason("");
      return;
    }
    setChecking(true);
    try {
      const res = await fetch(
        `/api/stores/check-slug?slug=${encodeURIComponent(val)}`
      );
      const json = await res.json();
      setAvailable(Boolean(json.available));
      setReason(json.reason || "");
    } catch {
      setAvailable(false);
      setReason("Could not verify slug availability.");
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="space-y-3">
      <label className="block text-sm font-medium text-neutral-800">
        Permanent Store Slug
      </label>
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={slug}
          onChange={(e) => {
            setSlug(e.target.value);
            setAvailable(null);
          }}
          onBlur={() => checkAvailability(normalized)}
          placeholder="e.g. veronica (Permanent — cannot be changed later)"
          className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
        <button
          type="button"
          disabled={!available || checking}
          onClick={() => setConfirmOpen(true)}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-40"
        >
          {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : "Claim"}
        </button>
      </div>

      {/* First explicit warning: helper text */}
      <p className="text-xs text-amber-700">
        Warning: Store slugs are one-time and permanent per store. Once claimed,
        they cannot be swapped or reassigned.
      </p>

      {reason && (
        <p
          className={`flex items-center gap-1.5 text-xs ${
            available ? "text-emerald-600" : "text-red-600"
          }`}
        >
          {available && <CheckCircle2 className="h-3.5 w-3.5" />}
          {reason}
        </p>
      )}

      {/* Second explicit warning: confirmation modal */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-3 flex items-center gap-2 text-amber-600">
              <AlertTriangle className="h-5 w-5" />
              <h3 className="text-base font-semibold text-neutral-900">
                Confirm Permanent Store Slug
              </h3>
            </div>
            <p className="text-sm text-neutral-600">
              You are about to permanently claim{" "}
              <strong className="text-neutral-900">{normalized}</strong>. This
              action cannot be undone or changed later.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm text-neutral-700 hover:bg-neutral-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmOpen(false);
                  await onConfirm(normalized);
                }}
                className="rounded-lg bg-indigo-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
              >
                Yes, Claim Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
