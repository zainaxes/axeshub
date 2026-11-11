"use client";

import React, { useState } from "react";
import { confirmDialog } from "@/components/ui/feedback";
import {
  X,
  Save,
  Loader2,
  Trash2,
  Sliders,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { StorePolicyRule, PolicyRuleType } from "@/lib/settings/privacy-policy-types";
import {
  saveStorePolicyRule,
  deleteStorePolicyRule,
} from "@/app/dashboard/settings/privacy-policy-actions";

interface PolicyRuleModalProps {
  rule?: StorePolicyRule | null;
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export function PolicyRuleModal({
  rule,
  isOpen,
  onClose,
  onSaved,
}: PolicyRuleModalProps) {
  const [ruleName, setRuleName] = useState(rule?.rule_name || "");
  const [ruleType, setRuleType] = useState<PolicyRuleType>(
    rule?.rule_type || "return_window"
  );
  const [windowDays, setWindowDays] = useState(rule?.window_days ?? 30);
  const [feeType, setFeeType] = useState<"flat" | "percentage" | "free">(
    rule?.fee_type || "free"
  );
  const [feeAmount, setFeeAmount] = useState(rule?.fee_amount ?? 0);
  const [isActive, setIsActive] = useState(rule?.is_active ?? true);

  const [requireReceipt, setRequireReceipt] = useState(
    rule?.conditions?.require_receipt ?? true
  );
  const [originalPackaging, setOriginalPackaging] = useState(
    rule?.conditions?.original_packaging ?? true
  );

  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  if (!isOpen) return null;

  const handleSave = async () => {
    if (!ruleName.trim()) {
      setFeedback({ type: "error", message: "Rule name is required." });
      return;
    }

    setIsSaving(true);
    try {
      const res = await saveStorePolicyRule({
        id: rule?.id,
        rule_name: ruleName.trim(),
        rule_type: ruleType,
        window_days: Number(windowDays),
        fee_type: feeType,
        fee_amount: Number(feeAmount),
        is_active: isActive,
        conditions: {
          require_receipt: requireReceipt,
          original_packaging: originalPackaging,
        },
      });

      if (res.success) {
        onSaved();
        onClose();
      } else {
        setFeedback({ type: "error", message: res.error || "Failed to save rule" });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error saving rule" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!rule?.id) return;
    const ok = await confirmDialog({
      title: "Delete policy rule",
      message: "Are you sure you want to delete this policy rule?",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;

    setIsDeleting(true);
    try {
      const res = await deleteStorePolicyRule(rule.id);
      if (res.success) {
        onSaved();
        onClose();
      } else {
        setFeedback({ type: "error", message: res.error || "Failed to delete rule" });
      }
    } catch {
      setFeedback({ type: "error", message: "Error deleting rule" });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#000000]/50">
      <div className="bg-[#d6d1dc] border border-[#968da3] rounded-lg w-full max-w-lg shadow-xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#a59cb0]">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-[#1f1c24]" strokeWidth={1.5} />
            <h3 className="text-base font-semibold text-[#000000]">
              {rule ? "Edit policy rule" : "Add policy rule"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-md text-[#3d3745] hover:text-[#000000] hover:bg-[#bbb4c4] transition-colors"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        {feedback && (
          <div
            className={`mx-6 mt-4 p-3 rounded-md text-xs flex items-center gap-2 border ${
              feedback.type === "success"
                ? "bg-[#c6d4d2] text-[#005454] border-[#8fb3b0]"
                : "bg-[#fef2f2] text-[#991b1b] border-[#fecaca]"
            }`}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#005454]" strokeWidth={1.5} />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-[#991b1b]" strokeWidth={1.5} />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        <div className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#000000]">Rule name</label>
            <input
              type="text"
              value={ruleName}
              onChange={(e) => setRuleName(e.target.value)}
              placeholder="e.g. Standard 30-day window"
              className="w-full px-3 py-2 text-xs rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] focus:outline-none focus:border-[#000000]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#000000]">Rule type</label>
            <select
              value={ruleType}
              onChange={(e) => setRuleType(e.target.value as PolicyRuleType)}
              className="w-full px-3 py-2 text-xs rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] focus:outline-none focus:border-[#000000]"
            >
              <option value="return_window">Return window (Days)</option>
              <option value="restocking_fee">Restocking fee</option>
              <option value="return_shipping_fee">Return shipping fee</option>
              <option value="final_sale">Final sale / Non-returnable category</option>
              <option value="condition_requirement">Item condition requirement</option>
            </select>
          </div>

          {ruleType === "return_window" && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#000000]">
                Return period window (days)
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={windowDays}
                onChange={(e) => setWindowDays(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] focus:outline-none focus:border-[#000000]"
              />
            </div>
          )}

          {(ruleType === "restocking_fee" || ruleType === "return_shipping_fee") && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#000000]">Fee mode</label>
                <select
                  value={feeType}
                  onChange={(e) => setFeeType(e.target.value as any)}
              className="w-full px-3 py-2 text-xs rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] focus:outline-none focus:border-[#000000]"
                >
                  <option value="free">Free / Waived</option>
                  <option value="percentage">Percentage (%)</option>
                  <option value="flat">Flat amount (PKR)</option>
                </select>
              </div>

              {feeType !== "free" && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#000000]">Fee value</label>
                  <input
                    type="number"
                    min={0}
                    value={feeAmount}
                    onChange={(e) => setFeeAmount(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] focus:outline-none focus:border-[#000000]"
                  />
                </div>
              )}
            </div>
          )}

          <div className="space-y-2 pt-2 border-t border-[#a59cb0]">
            <span className="text-xs font-medium text-[#000000]">Mandatory conditions</span>
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-xs text-[#000000] cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireReceipt}
                  onChange={(e) => setRequireReceipt(e.target.checked)}
                  className="rounded border-[#968da3] accent-[#000000]"
                />
                <span>Require proof of purchase or order number</span>
              </label>

              <label className="flex items-center gap-2 text-xs text-[#000000] cursor-pointer">
                <input
                  type="checkbox"
                  checked={originalPackaging}
                  onChange={(e) => setOriginalPackaging(e.target.checked)}
                  className="rounded border-[#968da3] accent-[#000000]"
                />
                <span>Must be unworn and in original manufacturer packaging</span>
              </label>

              <label className="flex items-center gap-2 text-xs cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded border-[#968da3] accent-[#000000]"
                />
                <span className="font-medium text-[#000000]">
                  Rule is active and evaluated during return submissions
                </span>
              </label>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-[#a59cb0] bg-[#bbb4c4]/50">
          {rule?.id ? (
            <button
              type="button"
              onClick={handleDelete}
              disabled={isDeleting}
              className="px-3.5 py-1.5 text-xs font-medium text-[#991b1b] hover:bg-[#fef2f2] rounded-md transition-colors flex items-center gap-1.5"
            >
              {isDeleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} /> : <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />}
              Delete rule
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-medium rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] hover:bg-[#bbb4c4] transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="px-4 py-1.5 text-xs font-medium rounded-md bg-[#000000] text-[#e1dde7] hover:bg-[#1d1a22] disabled:opacity-50 flex items-center gap-1.5 transition-colors"
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} /> : <Save className="w-3.5 h-3.5" strokeWidth={1.5} />}
              Save rule
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
