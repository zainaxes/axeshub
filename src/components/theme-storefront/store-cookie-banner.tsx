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
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#161513]/60">
        <div className="bg-[#fdfcf9] border border-[#dcd9cf] text-[#1a1917] rounded-lg w-full max-w-md p-6 space-y-4 shadow-xl">
          <div className="flex items-center gap-2.5">
            <Cookie className="w-5 h-5 text-[#5c5952] shrink-0" strokeWidth={1.5} />
            <h3 className="text-sm font-semibold text-[#1a1917]">We value your privacy</h3>
          </div>
          <p className="text-xs text-[#5c5952] leading-relaxed">
            {storeName} uses cookies and related technologies to optimize your shopping experience, analyze site traffic, and deliver personalized promotions.
          </p>
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => handleConsent(false)}
              className="px-3.5 py-1.5 text-xs font-medium rounded-md border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] hover:bg-[#efeee8] transition-colors"
            >
              Essential only
            </button>
            <button
              type="button"
              onClick={() => handleConsent(true)}
              className="px-4 py-1.5 text-xs font-medium rounded-md bg-[#1a1917] text-[#fdfcf9] hover:bg-[#2c2a27] transition-colors"
            >
              Accept all
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`fixed left-0 right-0 z-40 p-4 ${
        position === "top" ? "top-0" : "bottom-0"
      }`}
    >
      <div className="max-w-4xl mx-auto rounded-lg bg-[#161513] border border-[#262421] p-4 sm:p-5 shadow-xl text-[#efe9de] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Cookie className="w-5 h-5 text-[#b0a99d] shrink-0 mt-0.5" strokeWidth={1.5} />
          <div className="space-y-0.5">
            <h4 className="text-xs font-semibold text-[#efe9de]">Cookie and privacy preferences</h4>
            <p className="text-[11px] text-[#b0a99d] leading-relaxed max-w-xl">
              We use cookies to maintain your shopping bag, analyze traffic, and ensure seamless checkout performance.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => handleConsent(false)}
            className="px-3 py-1.5 text-xs font-medium rounded-md border border-[#3a3632] text-[#efe9de] hover:bg-[#262421] transition-colors"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => handleConsent(true)}
            className="px-4 py-1.5 text-xs font-medium rounded-md bg-[#fdfcf9] text-[#1a1917] hover:bg-[#efeee8] transition-colors"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
