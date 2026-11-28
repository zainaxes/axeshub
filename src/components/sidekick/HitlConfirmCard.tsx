"use client";

import React, { useState } from "react";
import { AlertTriangle, Check, X, Loader2 } from "lucide-react";

interface HitlConfirmCardProps {
  title: string;
  description: string;
  details?: Array<{ label: string; value: string }>;
  confirmLabel?: string;
  destructive?: boolean;
  status: "inProgress" | "executing" | "complete";
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}

export function HitlConfirmCard({
  title,
  description,
  details = [],
  confirmLabel = "Confirm",
  destructive = true,
  status,
  onConfirm,
  onCancel,
}: HitlConfirmCardProps) {
  const [submitting, setSubmitting] = useState(false);
  const [decision, setDecision] = useState<"confirmed" | "cancelled" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (status === "inProgress") {
    return (
      <div className="my-2 border border-[#E5E5E5] bg-[#FAFAFA] p-3 text-xs text-[#525252] flex items-center gap-2 rounded-md">
        <Loader2 className="w-3.5 h-3.5 animate-spin text-black" />
        <span>Preparing action: {title}...</span>
      </div>
    );
  }

  if (decision === "confirmed") {
    return (
      <div className="my-2 border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 flex items-center gap-2 rounded-md">
        <Check className="w-4 h-4 text-emerald-600 shrink-0" />
        <span className="font-medium">Confirmed: {title}</span>
      </div>
    );
  }

  if (decision === "cancelled" || status === "complete") {
    return (
      <div className="my-2 border border-[#E5E5E5] bg-[#FAFAFA] p-3 text-xs text-[#525252] flex items-center gap-2 rounded-md">
        <X className="w-4 h-4 text-[#737373] shrink-0" />
        <span>Cancelled: {title}</span>
      </div>
    );
  }

  return (
    <div className="my-2 border border-[#E5E5E5] bg-white p-3.5 rounded-md shadow-sm space-y-2.5 text-left">
      <div className="flex items-start gap-2">
        <AlertTriangle
          className={`w-4 h-4 shrink-0 mt-0.5 ${
            destructive ? "text-red-600" : "text-amber-600"
          }`}
        />
        <div>
          <h4 className="text-xs font-semibold text-black">{title}</h4>
          <p className="text-[11px] text-[#525252] mt-0.5 leading-relaxed">
            {description}
          </p>
        </div>
      </div>

      {details.length > 0 && (
        <div className="border-t border-[#F0F0F0] pt-2 space-y-1">
          {details.map((d, idx) => (
            <div key={idx} className="flex items-center justify-between text-[11px] gap-2">
              <span className="text-[#737373]">{d.label}</span>
              <span className="font-mono text-black truncate max-w-[180px]">{d.value}</span>
            </div>
          ))}
        </div>
      )}

      {errorMsg && (
        <p className="text-[11px] text-red-600 bg-red-50 border border-red-200 px-2 py-1 rounded">
          {errorMsg}
        </p>
      )}

      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          disabled={submitting}
          onClick={() => {
            setDecision("cancelled");
            onCancel();
          }}
          className="h-7 px-2.5 border border-[#E5E5E5] bg-white hover:bg-[#F5F5F5] text-black text-[11px] font-medium rounded transition-colors cursor-pointer disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={async () => {
            setSubmitting(true);
            setErrorMsg(null);
            try {
              await onConfirm();
              setDecision("confirmed");
            } catch (err) {
              setErrorMsg(err instanceof Error ? err.message : "Action failed");
            } finally {
              setSubmitting(false);
            }
          }}
          className={`h-7 px-3 text-white text-[11px] font-medium rounded inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 ${
            destructive
              ? "bg-red-600 hover:bg-red-700"
              : "bg-black hover:bg-neutral-800"
          }`}
        >
          {submitting && <Loader2 className="w-3 h-3 animate-spin" />}
          <span>{confirmLabel}</span>
        </button>
      </div>
    </div>
  );
}
