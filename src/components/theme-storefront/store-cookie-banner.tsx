"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Cookie, X, Check, Shield } from "lucide-react";

interface StoreCookieBannerProps {
  storeSlug: string;
}

export function StoreCookieBanner({ storeSlug }: StoreCookieBannerProps) {
  const [visible, setVisible] = useState(false);
  const [position, setPosition] = useState<"bottom" | "top" | "modal">("bottom");
  const [storeName, setStoreName] = useState("");

  useEffect(() => {
    // Check if user already made a choice
    const consent = localStorage.getItem(`cookie_consent_${storeSlug}`);
    if (consent) return;

    let ignore = false;
    async function loadPrivacy() {
      try {
        const res = await fetch(`/api/public/${storeSlug}/privacy`);
        if (res.ok) {
          const data = await res.json();
          if (!ignore && data.privacy?.cookie_banner_enabled) {
            setPosition(data.privacy.cookie_banner_position || "bottom");
            setStoreName(data.storeName || "this store");
            setVisible(true);
          }
        }
      } catch (err) {
        console.error("Failed loading cookie banner preferences", err);
      }
    }
    loadPrivacy();
    return () => {
      ignore = true;
    };
  }, [storeSlug]);

  const handleConsent = (accepted: boolean) => {
    localStorage.setItem(
      `cookie_consent_${storeSlug}`,
      JSON.stringify({ accepted, timestamp: new Date().toISOString() })
    );
    setVisible(false);
  };

  if (!visible) return null;

  if (position === "modal") {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
        <div className="bg-neutral-900 border border-neutral-800 text-neutral-200 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl animate-in zoom-in-95 duration-200">
          <div className="flex items-center gap-2.5">
            <Cookie className="w-5 h-5 text-neutral-600 shrink-0" />
            <h3 className="text-sm font-semibold text-white">We value your privacy</h3>
          </div>
          <p className="text-xs text-neutral-600 leading-relaxed">
            {storeName} uses cookies and related technologies to optimize your shopping experience, analyze site traffic, and deliver personalized promotions.
          </p>
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => handleConsent(false)}
              className="px-3.5 py-1.5 text-xs font-medium rounded-xl border border-neutral-700 text-neutral-700 hover:bg-neutral-800 transition-colors"
            >
              Essential Only
            </button>
            <button
              type="button"
              onClick={() => handleConsent(true)}
              className="px-4 py-1.5 text-xs font-semibold rounded-xl bg-white text-neutral-900 hover:bg-neutral-200 transition-colors shadow-sm"
            >
              Accept All
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`fixed left-0 right-0 z-40 p-4 animate-in slide-in-from-bottom duration-300 ${
        position === "top" ? "top-0" : "bottom-0"
      }`}
    >
      <div className="max-w-4xl mx-auto rounded-2xl bg-neutral-900/95 border border-neutral-800/90 backdrop-blur-md p-4 sm:p-5 shadow-2xl text-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Cookie className="w-5 h-5 text-neutral-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <h4 className="text-xs font-semibold text-white">Cookie & Privacy Preferences</h4>
            <p className="text-[11px] text-neutral-600 leading-relaxed max-w-xl">
              We use cookies to maintain your shopping bag, analyze traffic, and ensure seamless checkout performance.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => handleConsent(false)}
            className="px-3 py-1.5 text-xs font-medium rounded-xl border border-neutral-700 text-neutral-600 hover:text-white hover:bg-neutral-800 transition-colors"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => handleConsent(true)}
            className="px-4 py-1.5 text-xs font-semibold rounded-xl bg-white text-neutral-900 hover:bg-neutral-200 transition-colors shadow-sm"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
