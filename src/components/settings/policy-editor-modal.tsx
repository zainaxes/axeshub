"use client";

import React, { useState } from "react";
import {
  X,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  FileText,
  Eye,
} from "lucide-react";
import { StorePolicy, PolicyStatus } from "@/lib/settings/privacy-policy-types";
import {
  saveStorePolicy,
  generatePolicyTemplate,
} from "@/app/dashboard/settings/privacy-policy-actions";

interface PolicyEditorModalProps {
  policy: StorePolicy;
  isOpen: boolean;
  onClose: () => void;
  onSaved: (updatedPolicy: StorePolicy) => void;
}

export function PolicyEditorModal({
  policy,
  isOpen,
  onClose,
  onSaved,
}: PolicyEditorModalProps) {
  const [title, setTitle] = useState(policy.title);
  const [content, setContent] = useState(policy.content);
  const [status, setStatus] = useState<PolicyStatus>(policy.status);
  const [showInFooter, setShowInFooter] = useState(policy.show_in_footer);
  const [showAtCheckout, setShowAtCheckout] = useState(policy.show_at_checkout);

  const [isSaving, setIsSaving] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  if (!isOpen) return null;

  const handleGenerateTemplate = async () => {
    setIsGenerating(true);
    try {
      const res = await generatePolicyTemplate(policy.policy_type);
      if (res.success && res.content) {
        setContent(res.content);
        if (status === "no_policy_set") {
          setStatus("automated");
        }
        setFeedback({
          type: "success",
          message: "Standard automated policy template inserted.",
        });
      } else {
        setFeedback({
          type: "error",
          message: res.error || "Failed to generate template",
        });
      }
    } catch {
      setFeedback({ type: "error", message: "Error generating template" });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!title.trim()) {
      setFeedback({ type: "error", message: "Policy title cannot be empty." });
      return;
    }

    setIsSaving(true);
    try {
      const isAutomated = status === "automated";
      const res = await saveStorePolicy({
        policy_type: policy.policy_type,
        title: title.trim(),
        content: content.trim(),
        status,
        is_automated: isAutomated,
        show_in_footer: showInFooter,
        show_at_checkout: showAtCheckout,
      });

      if (res.success) {
        onSaved({
          ...policy,
          title: title.trim(),
          content: content.trim(),
          status,
          is_automated: isAutomated,
          show_in_footer: showInFooter,
          show_at_checkout: showAtCheckout,
        });
        onClose();
      } else {
        setFeedback({ type: "error", message: res.error || "Failed to save policy" });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error saving policy" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#161513]/50">
      <div className="bg-[#fdfcf9] border border-[#dcd9cf] rounded-lg w-full max-w-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#e4e2da] bg-[#fdfcf9]">
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-[#5c5952]" strokeWidth={1.5} />
            <div>
              <h2 className="text-base font-semibold text-[#1a1917]">{policy.title}</h2>
              <p className="text-xs text-[#5c5952]">
                Configure content and publication status for customer storefront display.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-md text-[#68645b] hover:text-[#1a1917] hover:bg-[#efeee8] transition-colors"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div
            className={`mx-6 mt-4 p-3 rounded-md text-xs flex items-center gap-2 border ${
              feedback.type === "success"
                ? "bg-[#f0f7f2] border-[#cfe5d5] text-[#166534]"
                : "bg-[#fef2f2] border-[#fecaca] text-[#991b1b]"
            }`}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#15803d]" strokeWidth={1.5} />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-[#991b1b]" strokeWidth={1.5} />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Form Body */}
        <div className="p-6 space-y-4 overflow-y-auto flex-1">
          {/* Status & Actions Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-lg bg-[#efeee8]/60 border border-[#e4e2da]">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#1a1917]">Publication status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PolicyStatus)}
                className="w-full px-3 py-1.5 text-xs rounded-md border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] focus:outline-none focus:border-[#1a1917] font-medium"
              >
                <option value="no_policy_set">No policy set (Draft / Hidden)</option>
                <option value="automated">Automated (System default)</option>
                <option value="published">Published (Live on storefront)</option>
              </select>
            </div>

            <div className="flex items-end justify-between sm:justify-end gap-2">
              <button
                type="button"
                onClick={handleGenerateTemplate}
                disabled={isGenerating}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] hover:bg-[#e8e6de] flex items-center gap-1.5 transition-colors"
                title="Populate standard legal language"
              >
                {isGenerating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} />
                ) : (
                  <FileText className="w-3.5 h-3.5 text-[#5c5952]" strokeWidth={1.5} />
                )}
                Insert standard template
              </button>

              <button
                type="button"
                onClick={() => setPreviewMode(!previewMode)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors flex items-center gap-1.5 ${
                  previewMode
                    ? "bg-[#1a1917] text-[#fdfcf9] border-[#1a1917]"
                    : "border-[#dcd9cf] bg-[#fdfcf9] text-[#5c5952] hover:text-[#1a1917] hover:bg-[#e8e6de]"
                }`}
              >
                <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
                {previewMode ? "Edit Markdown" : "Preview"}
              </button>
            </div>
          </div>

          {/* Title Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#1a1917]">Policy title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-md border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] focus:outline-none focus:border-[#1a1917] font-medium"
              placeholder="e.g. Return and refund policy"
            />
          </div>

          {/* Content Editor / Preview */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#1a1917]">
              {previewMode ? "Formatted preview" : "Policy content (Markdown supported)"}
            </label>
            {previewMode ? (
              <div className="w-full min-h-[220px] max-h-[300px] overflow-y-auto p-4 rounded-md border border-[#e4e2da] bg-[#f7f6f2] text-xs text-[#1a1917] max-w-none whitespace-pre-wrap leading-relaxed">
                {content || <span className="text-[#68645b]">No content provided yet.</span>}
              </div>
            ) : (
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={10}
                className="w-full p-3.5 text-xs font-mono rounded-md border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] focus:outline-none focus:border-[#1a1917] leading-relaxed resize-y"
                placeholder="Enter statutory policy terms, return periods, refund steps..."
              />
            )}
          </div>

          {/* Exposure Placement Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <label className="flex items-center gap-2.5 p-3 rounded-md border border-[#e4e2da] bg-[#fdfcf9] hover:bg-[#f7f6f2] cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={showInFooter}
                onChange={(e) => setShowInFooter(e.target.checked)}
                className="rounded border-[#dcd9cf] accent-[#1a1917]"
              />
              <span className="font-medium text-[#1a1917]">Show in online store footer</span>
            </label>

            <label className="flex items-center gap-2.5 p-3 rounded-md border border-[#e4e2da] bg-[#fdfcf9] hover:bg-[#f7f6f2] cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={showAtCheckout}
                onChange={(e) => setShowAtCheckout(e.target.checked)}
                className="rounded border-[#dcd9cf] accent-[#1a1917]"
              />
              <span className="font-medium text-[#1a1917]">Show link at checkout</span>
            </label>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-[#e4e2da] bg-[#efeee8]/50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium rounded-md border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] hover:bg-[#e8e6de] transition-colors"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="px-5 py-2 text-xs font-medium rounded-md bg-[#1a1917] text-[#fdfcf9] hover:bg-[#2c2a27] disabled:opacity-50 transition-colors flex items-center gap-1.5"
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} />
            ) : (
              <Save className="w-3.5 h-3.5" strokeWidth={1.5} />
            )}
            Save policy
          </button>
        </div>
      </div>
    </div>
  );
}
