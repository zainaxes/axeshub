"use client";

import React, { useState } from "react";
import Link from "next/link";
import { confirmDialog } from "@/components/ui/feedback";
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
    const ok = await confirmDialog({
      title: "Invalidate collaborator code",
      message: "Are you sure you want to invalidate your current collaborator code?",
      confirmLabel: "Invalidate",
      destructive: true,
    });
    if (!ok) return;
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
          className={`flex items-center gap-2.5 p-3.5 rounded-lg text-xs font-medium border ${
            feedback.type === "success"
              ? "bg-[#c6d4d2] border-[#8fb3b0] text-[#005454]"
              : "bg-[#fef2f2] border-[#fecaca] text-[#991b1b]"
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

      {/* SECTION 1: USER ACTIVITY LOGS */}
      <div className="rounded-lg border border-[#a59cb0] bg-[#d6d1dc] p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-[#000000]">User activity logs</h2>
            <p className="text-xs text-[#1f1c24]">Monitor and review user activities</p>
          </div>

          <Link
            href="/dashboard/settings/security/activity"
            className="px-3.5 py-2 text-xs font-medium rounded-md bg-[#d6d1dc] border border-[#968da3] text-[#000000] hover:bg-[#bbb4c4] transition-colors inline-flex items-center gap-1.5"
          >
            <span>View</span>
            <ChevronRight className="w-3.5 h-3.5 text-[#3d3745]" strokeWidth={1.5} />
          </Link>
        </div>
      </div>

      {/* SECTION 2: COLLABORATORS & ACCESS CODE */}
      <div className="rounded-lg border border-[#a59cb0] bg-[#d6d1dc] p-4 sm:p-5 space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-[#000000]">Collaborators</h2>
          <p className="text-xs text-[#1f1c24] leading-relaxed">
            Give designers, developers, and marketers access to this store. Collaborators don&apos;t count toward your staff limit.{" "}
            <Link href="/dashboard/settings/users" className="underline text-[#000000] hover:text-[#1f1c24]">
              Learn more about collaborators
            </Link>
            .
          </p>
        </div>

        {/* Code Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <span className="text-xs font-medium text-[#000000]">
            {settings.store_name}
          </span>

          <div className="flex items-center gap-2">
            {settings.collaborator_request_code ? (
              <button
                type="button"
                onClick={handleCopyCode}
                className="px-3.5 py-1.5 rounded-md border border-[#968da3] bg-[#d6d1dc] hover:bg-[#bbb4c4] text-xs font-mono font-semibold tabular-nums text-[#000000] flex items-center gap-2 transition-colors"
                title="Click to copy code"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-[#005454]" strokeWidth={1.5} />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[#3d3745]" strokeWidth={1.5} />
                )}
                <span>{settings.collaborator_request_code}</span>
              </button>
            ) : (
              <span className="text-xs text-[#3d3745] px-2">No code active</span>
            )}

            <button
              type="button"
              onClick={handleGenerateCode}
              disabled={isGenerating}
              className="px-3.5 py-1.5 text-xs font-medium rounded-md bg-[#d6d1dc] border border-[#968da3] text-[#000000] hover:bg-[#bbb4c4] transition-colors flex items-center gap-1.5"
            >
              {isGenerating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} />
              ) : (
                <RefreshCw className="w-3.5 h-3.5 text-[#1f1c24]" strokeWidth={1.5} />
              )}
              <span>Generate new code</span>
            </button>

            {settings.collaborator_request_code && (
              <button
                type="button"
                onClick={handleDeleteCode}
                disabled={isDeleting}
                className="p-2 text-xs font-medium rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#3d3745] hover:text-[#991b1b] hover:bg-[#fef2f2] transition-colors"
                title="Invalidate code"
              >
                {isDeleting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Footnote */}
        <p className="text-xs text-[#1f1c24] pt-2 border-t border-[#a59cb0] leading-relaxed">
          Share this code to allow someone to send you a collaborator request for this store. You&apos;ll still need to review and approve this request from{" "}
          <Link href="/dashboard/settings/users" className="underline text-[#000000] hover:text-[#1f1c24] font-medium">
            Users
          </Link>
          .
        </p>
      </div>

      {/* SECTION 3: COLLABORATOR REQUESTS REVIEW */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-[#000000] px-1">
          Pending and active collaborator requests
        </h2>

        {requests.length === 0 ? (
          <div className="rounded-lg border border-[#a59cb0] bg-[#d6d1dc] p-8 text-center space-y-2">
            <Users className="w-8 h-8 text-[#3d3745] mx-auto" strokeWidth={1.5} />
            <p className="text-xs font-medium text-[#000000]">No collaborator requests received</p>
            <p className="text-[11px] text-[#1f1c24] max-w-sm mx-auto">
              When external designers or agency partners submit an access request using your 4-digit code, they will appear here for review.
            </p>
          </div>
        ) : (
          <div className="rounded-lg border border-[#a59cb0] bg-[#d6d1dc] divide-y divide-[#a59cb0] overflow-hidden">
            {requests.map((req) => (
              <div key={req.id} className="p-4 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-[#000000]">
                      {req.applicant_name}{" "}
                      {req.organization && (
                        <span className="font-normal text-[#1f1c24]">({req.organization})</span>
                      )}
                    </h3>
                    <p className="text-[11px] text-[#1f1c24]">{req.applicant_email}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium capitalize ${
                        req.status === "approved"
                          ? "bg-[#c6d4d2] text-[#005454] border border-[#8fb3b0]"
                          : req.status === "pending"
                          ? "bg-[#fef3c7] text-[#92400e] border border-[#fde68a]"
                          : req.status === "revoked"
                          ? "bg-[#c6d4d2] text-[#005454] border border-[#8fb3b0]"
                          : "bg-[#fef2f2] text-[#991b1b] border border-[#fecaca]"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          req.status === "approved"
                            ? "bg-[#15803d]"
                            : req.status === "pending"
                            ? "bg-[#d97706]"
                            : req.status === "revoked"
                            ? "bg-[#3d3745]"
                            : "bg-[#991b1b]"
                        }`}
                      />
                      {req.status}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#1f1c24]">
                  <span>Roles requested: {req.requested_roles.join(", ")}</span>
                  <span>•</span>
                  <span className="font-mono tabular-nums">Code used: {req.code_used}</span>
                  {req.message && (
                    <p className="w-full text-xs text-[#1f1c24] bg-[#c8c2cf] border border-[#a59cb0] p-2.5 rounded-md mt-1">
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
                        className="px-3 py-1.5 text-xs font-medium rounded-md bg-[#000000] text-[#e1dde7] hover:bg-[#1d1a22] transition-colors flex items-center gap-1.5"
                      >
                        {reviewingId === req.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" strokeWidth={1.5} />
                        ) : (
                          <UserCheck className="w-3.5 h-3.5" strokeWidth={1.5} />
                        )}
                        Approve access
                      </button>

                      <button
                        type="button"
                        onClick={() => handleReviewRequest(req.id, "rejected")}
                        disabled={reviewingId === req.id}
                        className="px-3 py-1.5 text-xs font-medium rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#1f1c24] hover:text-[#000000] hover:bg-[#bbb4c4] transition-colors"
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
                      className="px-3 py-1.5 text-xs font-medium rounded-md border border-[#fecaca] bg-[#d6d1dc] text-[#991b1b] hover:bg-[#fef2f2] transition-colors flex items-center gap-1.5"
                    >
                      {reviewingId === req.id ? (
                        <Loader2 className="w-3 h-3 animate-spin" strokeWidth={1.5} />
                      ) : (
                        <UserX className="w-3.5 h-3.5" strokeWidth={1.5} />
                      )}
                      Revoke collaborator access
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
