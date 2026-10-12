"use client";

import React, { useState } from "react";
import {
  X,
  Sparkles,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  FileText,
  Eye,
  Check,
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-card border border-border rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-card">
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-neutral-900 dark:text-neutral-100 dark:text-neutral-700" />
            <div>
              <h2 className="text-base font-semibold text-foreground">{policy.title}</h2>
              <p className="text-xs text-muted-foreground">
                Configure content and publication status for customer storefront display.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div
            className={`mx-6 mt-4 p-3 rounded-xl text-xs flex items-center gap-2 border ${
              feedback.type === "success"
                ? "bg-[#e9e9e0]/80 border-[#d6d6cb] text-[#111111] dark:text-neutral-200 dark:bg-neutral-800/30 dark:border-neutral-700 dark:text-neutral-700"
                : "bg-red-50/80 border-red-200 text-red-800 dark:bg-red-950/30 dark:border-red-800/50 dark:text-red-700"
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

        {/* Form Body */}
        <div className="p-6 space-y-4 overflow-y-auto flex-1">
          {/* Status & Actions Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-muted/40 border border-border">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Publication Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PolicyStatus)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-card text-foreground focus:ring-2 focus:ring-neutral-400 font-medium"
              >
                <option value="no_policy_set">No policy set (Draft / Hidden)</option>
                <option value="automated">Automated (System Default)</option>
                <option value="published">Published (Live on Storefront)</option>
              </select>
            </div>

            <div className="flex items-end justify-between sm:justify-end gap-2">
              <button
                type="button"
                onClick={handleGenerateTemplate}
                disabled={isGenerating}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#d6d6cb] bg-[#e9e9e0] text-neutral-900 dark:text-neutral-100 dark:text-neutral-700 hover:bg-neutral-200/40 flex items-center gap-1.5 transition-colors"
                title="Populate standard legal language"
              >
                {isGenerating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-neutral-900 dark:text-neutral-100" />
                )}
                Auto-generate Template
              </button>

              <button
                type="button"
                onClick={() => setPreviewMode(!previewMode)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors flex items-center gap-1.5 ${
                  previewMode
                    ? "bg-neutral-800 text-white border-neutral-700"
                    : "border-border text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                {previewMode ? "Edit Markdown" : "Preview"}
              </button>
            </div>
          </div>

          {/* Title Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">Policy Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-card text-foreground focus:ring-2 focus:ring-neutral-400 font-medium"
              placeholder="e.g. Return and refund policy"
            />
          </div>

          {/* Content Editor / Preview */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">
              {previewMode ? "Formatted Preview" : "Policy Content (Markdown supported)"}
            </label>
            {previewMode ? (
              <div className="w-full min-h-[220px] max-h-[300px] overflow-y-auto p-4 rounded-xl border border-border bg-muted/20 text-xs text-foreground prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap leading-relaxed">
                {content || <span className="text-muted-foreground italic">No content provided yet.</span>}
              </div>
            ) : (
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={10}
                className="w-full p-3.5 text-xs font-mono rounded-xl border border-border bg-card text-foreground focus:ring-2 focus:ring-neutral-400 leading-relaxed resize-y"
                placeholder="Enter statutory policy terms, return periods, refund steps..."
              />
            )}
          </div>

          {/* Exposure Placement Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-border hover:bg-muted/30 cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={showInFooter}
                onChange={(e) => setShowInFooter(e.target.checked)}
                className="rounded border-border text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
              />
              <span className="font-medium text-foreground">Show in online store footer</span>
            </label>

            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-border hover:bg-muted/30 cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={showAtCheckout}
                onChange={(e) => setShowAtCheckout(e.target.checked)}
                className="rounded border-border text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
              />
              <span className="font-medium text-foreground">Show link at checkout</span>
            </label>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-border bg-muted/20">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium rounded-xl border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="px-5 py-2 text-xs font-semibold rounded-xl bg-neutral-900 dark:bg-neutral-100 text-white hover:bg-neutral-800 transition-colors flex items-center gap-1.5 shadow-sm"
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            Save Policy
          </button>
        </div>
      </div>
    </div>
  );
}
