"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { 
  ArrowLeft, 
  Check, 
  ShieldCheck 
} from "lucide-react";
import { toggleReasonCodes } from "../../actions";

interface CashManagementClientProps {
  initialReasonCodesEnabled: boolean;
}

export function CashManagementClient({ initialReasonCodesEnabled }: CashManagementClientProps) {
  const [reasonCodesEnabled, setReasonCodesEnabled] = useState(initialReasonCodesEnabled);
  const [isPending, startTransition] = useTransition();
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const handleToggle = () => {
    const nextState = !reasonCodesEnabled;
    setReasonCodesEnabled(nextState);

    startTransition(async () => {
      const res = await toggleReasonCodes(nextState);
      if (res.success) {
        setToastMessage(`Reason codes ${nextState ? "enabled" : "disabled"} successfully`);
        setTimeout(() => setToastMessage(null), 3000);
      } else {
        // Rollback
        setReasonCodesEnabled(!nextState);
        setToastMessage("Failed to update setting. Please try again.");
        setTimeout(() => setToastMessage(null), 3500);
      }
    });
  };

  return (
    <div className="min-h-screen bg-[#f7f6f2] text-[#1a1917]">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-[#161513] text-[#efe9de] text-xs px-4 py-2.5 rounded-lg flex items-center gap-2 border border-[#262421]">
          <Check className="w-4 h-4 text-[#4cc38a]" strokeWidth={1.5} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="bg-[#fdfcf9] border-b border-[#e4e2da] px-6 py-4">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <Link
            href="/dashboard/pos/settings"
            aria-label="Back to Point of Sale settings"
            className="p-1.5 text-[#5c5952] hover:text-[#1a1917] rounded-lg hover:bg-[#efeee8] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          </Link>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-[#1a1917]">Cash management</h1>
            <p className="text-xs text-[#5c5952]">Register cash drawer tracking and security policies</p>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
        {/* Register controls card */}
        <div className="bg-[#fdfcf9] rounded-xl border border-[#e4e2da] overflow-hidden">
          <div className="p-5 border-b border-[#e4e2da]">
            <h2 className="text-sm font-medium text-[#1a1917]">Register controls</h2>
          </div>

          <div className="p-5 flex items-start justify-between gap-6">
            <div className="space-y-1">
              <div className="text-sm font-medium text-[#1a1917]">Reason codes</div>
              <p className="text-xs text-[#5c5952] max-w-lg leading-relaxed">
                Require reasons for cash additions, removals, and drawer openings. Applies to all locations.
              </p>
              <div className="pt-2 flex flex-wrap gap-2">
                <span className="inline-flex items-center text-[11px] bg-[#efeee8] border border-[#e4e2da] text-[#5c5952] px-2 py-0.5 rounded-md font-medium">
                  Petty cash purchase
                </span>
                <span className="inline-flex items-center text-[11px] bg-[#efeee8] border border-[#e4e2da] text-[#5c5952] px-2 py-0.5 rounded-md font-medium">
                  Safe drop
                </span>
                <span className="inline-flex items-center text-[11px] bg-[#efeee8] border border-[#e4e2da] text-[#5c5952] px-2 py-0.5 rounded-md font-medium">
                  Change float replenishment
                </span>
              </div>
            </div>

            {/* Toggle switch */}
            <div className="pt-1">
              <button
                type="button"
                role="switch"
                aria-checked={reasonCodesEnabled}
                aria-label="Require reason codes for cash drawer activity"
                onClick={handleToggle}
                disabled={isPending}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus:outline-none focus:ring-2 focus:ring-[#1a1917] focus:ring-offset-2 ${
                  reasonCodesEnabled ? "bg-[#15803d]" : "bg-[#d6d3c9]"
                } ${isPending ? "opacity-60" : ""}`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-[#fdfcf9] ring-0 transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    reasonCodesEnabled ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Audit policy card */}
        <div className="bg-[#fdfcf9] rounded-xl border border-[#e4e2da] p-5">
          <div className="flex items-start gap-3.5">
            <div className="w-9 h-9 rounded-lg bg-[#efeee8] text-[#1a1917] border border-[#e4e2da] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
            </div>
            <div>
              <h3 className="text-sm font-medium text-[#1a1917]">Automatic drawer balancing</h3>
              <p className="text-xs text-[#5c5952] mt-1 leading-relaxed">
                When cash register sessions are closed, discrepancies between expected sales float and physical counted cash are immediately logged into the central audit ledger for merchant review.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
