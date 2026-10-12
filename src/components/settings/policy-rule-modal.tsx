"use client";

import React, { useState } from "react";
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
    if (!confirm("Are you sure you want to delete this policy rule?")) return;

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-card border border-border rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-neutral-900 dark:text-neutral-100 dark:text-neutral-700" />
            <h3 className="text-base font-semibold text-foreground">
              {rule ? "Edit Policy Rule" : "Add Policy Rule"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-muted-foreground hover:text-foreground"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {feedback && (
          <div
            className={`mx-6 mt-4 p-3 rounded-xl text-xs flex items-center gap-2 border ${
              feedback.type === "success"
                ? "bg-[#e9e9e0] text-[#111111] dark:text-neutral-200 border-[#d6d6cb]"
                : "bg-red-50 text-red-800 border-red-200"
            }`}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-neutral-900 dark:text-neutral-100" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        <div className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">Rule Name</label>
            <input
              type="text"
              value={ruleName}
              onChange={(e) => setRuleName(e.target.value)}
              placeholder="e.g. Standard 30-Day Window"
              className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-card text-foreground focus:ring-2 focus:ring-neutral-400"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">Rule Type</label>
            <select
              value={ruleType}
              onChange={(e) => setRuleType(e.target.value as PolicyRuleType)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-card text-foreground focus:ring-2 focus:ring-neutral-400"
            >
              <option value="return_window">Return Window (Days)</option>
              <option value="restocking_fee">Restocking Fee</option>
              <option value="return_shipping_fee">Return Shipping Fee</option>
              <option value="final_sale">Final Sale / Non-Returnable Category</option>
              <option value="condition_requirement">Item Condition Requirement</option>
            </select>
          </div>

          {ruleType === "return_window" && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">
                Return Period Window (Days)
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={windowDays}
                onChange={(e) => setWindowDays(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-card text-foreground focus:ring-2 focus:ring-neutral-400"
              />
            </div>
          )}

          {(ruleType === "restocking_fee" || ruleType === "return_shipping_fee") && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Fee Mode</label>
                <select
                  value={feeType}
                  onChange={(e) => setFeeType(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-card text-foreground"
                >
                  <option value="free">Free / Waived</option>
                  <option value="percentage">Percentage (%)</option>
                  <option value="flat">Flat Amount</option>
                </select>
              </div>

              {feeType !== "free" && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Fee Value</label>
                  <input
                    type="number"
                    min={0}
                    value={feeAmount}
                    onChange={(e) => setFeeAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-card text-foreground"
                  />
                </div>
              )}
            </div>
          )}

          <div className="space-y-2 pt-2 border-t border-border">
            <span className="text-xs font-semibold text-foreground">Mandatory Conditions</span>
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireReceipt}
                  onChange={(e) => setRequireReceipt(e.target.checked)}
                  className="rounded border-border text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
                />
                <span>Require proof of purchase or order number</span>
              </label>

              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={originalPackaging}
                  onChange={(e) => setOriginalPackaging(e.target.checked)}
                  className="rounded border-border text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
                />
                <span>Must be unworn and in original manufacturer packaging</span>
              </label>

              <label className="flex items-center gap-2 text-xs cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded border-border text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
                />
                <span className="font-semibold text-neutral-900 dark:text-neutral-100 dark:text-neutral-700">
                  Rule is active and evaluated during return submissions
                </span>
              </label>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-border bg-muted/20">
          {rule?.id ? (
            <button
              type="button"
              onClick={handleDelete}
              disabled={isDeleting}
              className="px-3.5 py-1.5 text-xs font-medium text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl transition-colors flex items-center gap-1.5"
            >
              {isDeleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
              Delete Rule
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-medium rounded-xl border border-border hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="px-4 py-1.5 text-xs font-semibold rounded-xl bg-neutral-900 dark:bg-neutral-100 text-white hover:bg-neutral-800 flex items-center gap-1.5"
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Save Rule
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
