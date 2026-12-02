"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ShieldAlert, ShieldCheck, Check, X, Loader2 } from "lucide-react";
import type { DryRunDiff, RiskTier } from "@/lib/agent/types";

interface ApprovalCardProps {
  approvalId: string;
  runId: string;
  toolName: string;
  riskTier: RiskTier;
  title: string;
  description: string;
  diff: DryRunDiff;
  status?: "PENDING" | "APPROVED" | "REJECTED" | "EXECUTED";
  onApprove: (params: {
    runId: string;
    approvalId: string;
    typedConfirmation?: string;
  }) => Promise<void>;
  onReject: (params: {
    runId: string;
    approvalId: string;
    reason?: string;
  }) => Promise<void>;
}

export function ApprovalCard({
  approvalId,
  runId,
  toolName,
  riskTier,
  title,
  description,
  diff,
  status = "PENDING",
  onApprove,
  onReject,
}: ApprovalCardProps) {
  const [typedText, setTypedText] = useState("");
  const [submitting, setSubmitting] = useState<"approve" | "reject" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isTier3 = riskTier === 3 || Boolean(diff?.requiresTypedConfirmation);
  const requiredPhrase = diff?.confirmationPhrase || "CONFIRM";
  const confirmationSatisfied = !isTier3 || typedText.trim() === requiredPhrase;
  const isPending = status === "PENDING";

  const handleApproveClick = useCallback(async () => {
    if (!isPending || submitting || !confirmationSatisfied) return;
    setSubmitting("approve");
    setErrorMsg(null);
    try {
      await onApprove({
        runId,
        approvalId,
        typedConfirmation: isTier3 ? typedText.trim() : undefined,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Approval failed.");
    } finally {
      setSubmitting(null);
    }
  }, [isPending, submitting, confirmationSatisfied, onApprove, runId, approvalId, isTier3, typedText]);

  const handleRejectClick = async () => {
    if (!isPending || submitting) return;
    setSubmitting("reject");
    setErrorMsg(null);
    try {
      await onReject({ runId, approvalId, reason: "Declined by operator" });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Reject failed.");
    } finally {
      setSubmitting(null);
    }
  };

  useEffect(() => {
    if (!isPending) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && confirmationSatisfied && !submitting) {
        e.preventDefault();
        void handleApproveClick();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isPending, confirmationSatisfied, submitting, handleApproveClick]);

  const items = Array.isArray(diff?.items) ? diff.items : [];

  return (
    <div
      className={`mt-2 rounded-md border bg-white text-[#171717] overflow-hidden ${
        isTier3 ? "border-[#FCA5A5]" : "border-[#E5E5E5]"
      }`}
    >
      <div className="px-3 py-2 bg-[#FAFAFA] border-b border-[#E5E5E5] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {isTier3 ? (
            <ShieldAlert className="w-4 h-4 text-[#EF4444] shrink-0 stroke-[1.5]" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-[#D97706] shrink-0 stroke-[1.5]" />
          )}
          <span className="text-xs font-semibold truncate">{title}</span>
        </div>
        <span
          className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-medium shrink-0 border ${
            isTier3
              ? "border-[#FCA5A5] text-[#B91C1C] bg-[#FEF2F2]"
              : "border-[#FDE68A] text-[#92400E] bg-[#FFFBEB]"
          }`}
        >
          Tier {riskTier} · {toolName}
        </span>
      </div>

      <div className="p-3 space-y-2.5">
        {description && <p className="text-xs text-[#525252] leading-relaxed">{description}</p>}

        {items.length > 0 && (
          <div className="rounded border border-[#E5E5E5] overflow-hidden">
            <div className="bg-[#FAFAFA] px-2.5 py-1 border-b border-[#E5E5E5] text-[10px] font-mono uppercase tracking-wider text-[#737373] flex justify-between">
              <span>Dry-Run Preview ({diff.affectedCount ?? items.length} record{items.length === 1 ? "" : "s"})</span>
              <span>Before → After</span>
            </div>
            <div className="divide-y divide-[#E5E5E5] max-h-44 overflow-y-auto">
              {items.slice(0, 8).map((item, idx) => (
                <div
                  key={`${item.targetId}-${idx}`}
                  className="px-2.5 py-1.5 text-[11px] font-mono flex flex-col gap-0.5 bg-white"
                >
                  <span className="font-semibold text-[#171717] font-sans">{item.label}</span>
                  <div className="grid grid-cols-2 gap-2 text-[#525252]">
                    <span className="truncate bg-[#FAFAFA] px-1.5 py-0.5 rounded border border-[#E5E5E5]">
                      {JSON.stringify(item.before)}
                    </span>
                    <span className="truncate bg-[#F5F5F5] px-1.5 py-0.5 rounded border border-[#D4D4D4] text-[#000000]">
                      {JSON.stringify(item.after)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {isPending && isTier3 && (
          <div className="space-y-1.5 pt-1">
            <label className="block text-[11px] font-medium text-[#B91C1C]">
              Type <code className="font-mono bg-[#FEF2F2] px-1 py-0.5 rounded">{requiredPhrase}</code> to unlock execution:
            </label>
            <input
              type="text"
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
              placeholder={requiredPhrase}
              className="w-full h-8 px-2.5 rounded border border-[#E5E5E5] focus:border-[#000000] outline-none text-xs font-mono bg-white"
            />
          </div>
        )}

        {errorMsg && <p className="text-[11px] font-medium text-[#EF4444]">{errorMsg}</p>}

        {isPending ? (
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleRejectClick}
              disabled={submitting !== null}
              className="h-8 px-3 rounded border border-[#E5E5E5] bg-white hover:bg-[#F5F5F5] text-xs font-medium text-[#525252] flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              {submitting === "reject" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <X className="w-3.5 h-3.5 stroke-[1.5]" />
              )}
              <span>Reject</span>
            </button>
            <button
              type="button"
              onClick={handleApproveClick}
              disabled={!confirmationSatisfied || submitting !== null}
              className={`h-8 px-3 rounded text-xs font-medium flex items-center gap-1.5 disabled:opacity-40 cursor-pointer transition-colors ${
                isTier3
                  ? "bg-[#B91C1C] hover:bg-[#991B1B] text-white"
                  : "bg-[#000000] hover:bg-[#262626] text-white"
              }`}
            >
              {submitting === "approve" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5 stroke-[1.75]" />
              )}
              <span>Approve</span>
              {!isTier3 && (
                <kbd className="hidden sm:inline text-[10px] font-mono text-[#A3A3A3] ml-0.5">
                  ⌘↵
                </kbd>
              )}
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between text-[11px] font-mono text-[#737373] pt-1 border-t border-[#F0F0F0]">
            <span>Decision recorded</span>
            <span className="font-semibold text-[#171717]">{status}</span>
          </div>
        )}
      </div>
    </div>
  );
}
