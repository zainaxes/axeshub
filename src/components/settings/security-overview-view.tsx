"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Shield,
  Clock,
  Users,
  Copy,
  Check,
  RefreshCw,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
  ChevronRight,
  UserCheck,
  UserX,
} from "lucide-react";
import {
  CollaboratorSecuritySettings,
  StoreCollaboratorRequest,
} from "@/lib/settings/privacy-policy-types";
import {
  generateCollaboratorCode,
  deleteCollaboratorCode,
  reviewCollaboratorRequest,
} from "@/app/dashboard/settings/privacy-policy-actions";

interface SecurityOverviewViewProps {
  initialSettings: CollaboratorSecuritySettings;
  initialRequests: StoreCollaboratorRequest[];
}

export function SecurityOverviewView({
  initialSettings,
  initialRequests,
}: SecurityOverviewViewProps) {
  const [settings, setSettings] = useState<CollaboratorSecuritySettings>(initialSettings);
  const [requests, setRequests] = useState<StoreCollaboratorRequest[]>(initialRequests);
  const [copied, setCopied] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const showNotification = (type: "success" | "error", message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleCopyCode = async () => {
    if (!settings.collaborator_request_code) return;
    try {
      await navigator.clipboard.writeText(settings.collaborator_request_code);
      setCopied(true);
      showNotification("success", "Collaborator code copied to clipboard.");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      showNotification("error", "Could not copy code to clipboard.");
    }
  };

  const handleGenerateCode = async () => {
    setIsGenerating(true);
    try {
      const res = await generateCollaboratorCode();
      if (res.success && res.code) {
        setSettings((prev) => ({
          ...prev,
          collaborator_request_code: res.code!,
          collaborator_requests_enabled: true,
        }));
        showNotification("success", `New collaborator code generated: ${res.code}`);
      } else {
        showNotification("error", res.error || "Failed to generate code");
      }
    } catch {
      showNotification("error", "Network error generating code");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDeleteCode = async () => {
    if (!confirm("Are you sure you want to invalidate your current collaborator code?")) return;
    setIsDeleting(true);
    try {
      const res = await deleteCollaboratorCode();
      if (res.success) {
        setSettings((prev) => ({
          ...prev,
          collaborator_request_code: "",
          collaborator_requests_enabled: false,
        }));
        showNotification("success", "Collaborator code has been invalidated.");
      } else {
        showNotification("error", res.error || "Failed to invalidate code");
      }
    } catch {
      showNotification("error", "Network error invalidating code");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleReviewRequest = async (
    requestId: string,
    decision: "approved" | "rejected" | "revoked"
  ) => {
    setReviewingId(requestId);
    try {
      const res = await reviewCollaboratorRequest(requestId, decision);
      if (res.success) {
        setRequests((prev) =>
          prev.map((r) => (r.id === requestId ? { ...r, status: decision } : r))
        );
        showNotification(
          "success",
          `Collaborator request was marked as ${decision}.`
        );
      } else {
        showNotification("error", res.error || "Failed to process request");
      }
    } catch {
      showNotification("error", "Network error updating request");
    } finally {
      setReviewingId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto pb-20">
      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center gap-2.5 p-3.5 rounded-xl text-xs font-medium border ${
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

      {/* SECTION 1: USER ACTIVITY LOGS (Task 73, 74) */}
      <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-foreground">User activity logs</h2>
            <p className="text-xs text-muted-foreground">Monitor and review user activities</p>
          </div>

          <Link
            href="/dashboard/settings/security/activity"
            className="px-4 py-2 text-xs font-semibold rounded-xl bg-card border border-border text-foreground hover:bg-muted transition-colors shadow-sm inline-flex items-center gap-1.5"
          >
            <span>View</span>
            <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
          </Link>
        </div>
      </div>

      {/* SECTION 2: COLLABORATORS & ACCESS CODE (Task 76) */}
      <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-sm space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-foreground">Collaborators</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Give designers, developers, and marketers access to this store. Collaborators don&apos;t count toward your staff limit.{" "}
            <Link href="/dashboard/settings/users" className="underline hover:text-foreground">
              Learn more about collaborators
            </Link>
            .
          </p>
        </div>

        {/* Code Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <span className="text-xs font-medium text-foreground">
            {settings.store_name}
          </span>

          <div className="flex items-center gap-2">
            {settings.collaborator_request_code ? (
              <button
                type="button"
                onClick={handleCopyCode}
                className="px-3.5 py-1.5 rounded-xl border border-border bg-card hover:bg-muted text-xs font-mono font-bold text-foreground flex items-center gap-2 transition-colors shadow-sm"
                title="Click to copy code"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-neutral-900 dark:text-neutral-100 dark:text-neutral-700" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-muted-foreground" />
                )}
                <span>{settings.collaborator_request_code}</span>
              </button>
            ) : (
              <span className="text-xs text-muted-foreground italic px-2">No code active</span>
            )}

            <button
              type="button"
              onClick={handleGenerateCode}
              disabled={isGenerating}
              className="px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-card border border-border text-foreground hover:bg-muted transition-colors shadow-sm flex items-center gap-1.5"
            >
              {isGenerating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5 text-muted-foreground" />
              )}
              <span>Generate new code</span>
            </button>

            {settings.collaborator_request_code && (
              <button
                type="button"
                onClick={handleDeleteCode}
                disabled={isDeleting}
                className="p-2 text-xs font-medium rounded-xl border border-border text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors"
                title="Invalidate code"
              >
                {isDeleting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Footnote matching screenshot */}
        <p className="text-xs text-muted-foreground pt-1 border-t border-border/70 leading-relaxed">
          Share this code to allow someone to send you a collaborator request for this store. You&apos;ll still need to review and approve this request from{" "}
          <Link href="/dashboard/settings/users" className="underline hover:text-foreground font-medium">
            Users
          </Link>
          .
        </p>
      </div>

      {/* SECTION 3: COLLABORATOR REQUESTS REVIEW (Tasks 77, 78) */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-foreground px-1">
          Pending & active collaborator requests
        </h2>

        {requests.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card p-8 text-center space-y-2">
            <Users className="w-8 h-8 text-muted-foreground/60 mx-auto" />
            <p className="text-xs font-medium text-foreground">No collaborator requests received</p>
            <p className="text-[11px] text-muted-foreground max-w-sm mx-auto">
              When external designers or agency partners submit an access request using your 4-digit code, they will appear here for review.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-card shadow-sm divide-y divide-border/60 overflow-hidden">
            {requests.map((req) => (
              <div key={req.id} className="p-4 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-foreground">
                      {req.applicant_name}{" "}
                      {req.organization && (
                        <span className="font-normal text-muted-foreground">({req.organization})</span>
                      )}
                    </h3>
                    <p className="text-[11px] text-muted-foreground">{req.applicant_email}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                        req.status === "approved"
                          ? "bg-[#e9e9e0] text-neutral-900 dark:text-neutral-100 dark:text-neutral-700 border border-[#d6d6cb]"
                          : req.status === "pending"
                          ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20"
                          : req.status === "revoked"
                          ? "bg-neutral-500/10 text-neutral-600 border border-neutral-500/20"
                          : "bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/20"
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                  <span>Roles requested: {req.requested_roles.join(", ")}</span>
                  <span>•</span>
                  <span>Code used: {req.code_used}</span>
                  {req.message && (
                    <p className="w-full text-xs italic text-muted-foreground/90 bg-muted/30 p-2 rounded-lg">
                      &quot;{req.message}&quot;
                    </p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 pt-2">
                  {req.status === "pending" && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleReviewRequest(req.id, "approved")}
                        disabled={reviewingId === req.id}
                        className="px-3 py-1 text-xs font-semibold rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white hover:bg-neutral-800 transition-colors flex items-center gap-1.5"
                      >
                        {reviewingId === req.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <UserCheck className="w-3 h-3" />
                        )}
                        Approve Access
                      </button>

                      <button
                        type="button"
                        onClick={() => handleReviewRequest(req.id, "rejected")}
                        disabled={reviewingId === req.id}
                        className="px-3 py-1 text-xs font-semibold rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                      >
                        Decline
                      </button>
                    </>
                  )}

                  {req.status === "approved" && (
                    <button
                      type="button"
                      onClick={() => handleReviewRequest(req.id, "revoked")}
                      disabled={reviewingId === req.id}
                      className="px-3 py-1 text-xs font-semibold rounded-lg border border-red-200 dark:border-red-900/40 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors flex items-center gap-1.5"
                    >
                      {reviewingId === req.id ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <UserX className="w-3 h-3" />
                      )}
                      Revoke Collaborator Access
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
