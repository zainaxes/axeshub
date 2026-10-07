"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { 
  ArrowLeft, 
  Check, 
  AlertCircle, 
  Banknote, 
  ShieldCheck, 
  Lock,
  DollarSign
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
    <div className="min-h-screen bg-[#F6F6F7] text-[#1A1A1A]">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-zinc-900 text-white text-xs px-4 py-2.5 rounded-lg shadow-lg flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-200">
          <Check className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="bg-white border-b border-[#E1E3E5] px-6 py-4">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <Link 
            href="/dashboard/pos/settings"
            className="p-1.5 text-zinc-500 hover:text-zinc-800 rounded-lg hover:bg-zinc-100 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-zinc-900">Cash management</h1>
            <p className="text-xs text-zinc-500">Register cash drawer tracking and security policies</p>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
        {/* Register controls card */}
        <div className="bg-white rounded-xl border border-[#E1E3E5] shadow-2xs overflow-hidden">
          <div className="p-5 border-b border-[#E1E3E5]">
            <h2 className="text-sm font-semibold text-zinc-900">Register controls</h2>
          </div>

          <div className="p-5 flex items-start justify-between gap-6">
            <div className="space-y-1">
              <div className="text-sm font-semibold text-zinc-900">Reason codes</div>
              <p className="text-xs text-zinc-600 max-w-lg leading-relaxed">
                Require reasons for cash additions, removals, and drawer openings. Applies to all locations.
              </p>
              <div className="pt-2 flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] bg-zinc-100 text-zinc-600 px-2 py-0.5 rounded-md font-medium">
                  Petty cash purchase
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] bg-zinc-100 text-zinc-600 px-2 py-0.5 rounded-md font-medium">
                  Safe drop
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] bg-zinc-100 text-zinc-600 px-2 py-0.5 rounded-md font-medium">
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
                onClick={handleToggle}
                disabled={isPending}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[#008060] focus:ring-offset-2 ${
                  reasonCodesEnabled ? "bg-[#008060]" : "bg-zinc-300"
                } ${isPending ? "opacity-60" : ""}`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                    reasonCodesEnabled ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Audit policy card */}
        <div className="bg-white rounded-xl border border-[#E1E3E5] shadow-2xs p-5">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-[#008060] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-zinc-900">Automatic Drawer Balancing</h3>
              <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
                When cash register sessions are closed, discrepancies between expected sales float and physical counted cash are immediately logged into the central audit ledger for merchant review.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
