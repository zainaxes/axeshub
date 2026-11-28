"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  deleteOwnAccount,
} from "@/app/dashboard/settings/privacy-policy-actions";

interface SecurityOverviewViewProps {
  initialSettings: CollaboratorSecuritySettings;
  initialRequests: StoreCollaboratorRequest[];
}

export function SecurityOverviewView({
  initialSettings,
  initialRequests,
}: SecurityOverviewViewProps) {
  const router = useRouter();
  const [settings, setSettings] = useState<CollaboratorSecuritySettings>(initialSettings);
  const [requests, setRequests] = useState<StoreCollaboratorRequest[]>(initialRequests);
  const [copied, setCopied] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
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
              ? "bg-[#F5F5F5] border-[#E5E5E5] text-black"
              : "bg-[#F5F5F5] border-[#E5E5E5] text-[#7f1d1d]"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-black" strokeWidth={1.5} />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-[#7f1d1d]" strokeWidth={1.5} />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* SECTION 1: USER ACTIVITY LOGS */}
      <div className="rounded-lg border border-[#E5E5E5] bg-white p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-[#000000]">User activity logs</h2>
            <p className="text-xs text-black">Monitor and review user activities</p>
          </div>

          <Link
            href="/dashboard/settings/security/activity"
            className="px-3.5 py-2 text-xs font-medium rounded-md bg-white border border-[#E5E5E5] text-[#000000] hover:bg-white transition-colors inline-flex items-center gap-1.5"
          >
            <span>View</span>
            <ChevronRight className="w-3.5 h-3.5 text-[#737373]" strokeWidth={1.5} />
          </Link>
        </div>
      </div>

      {/* SECTION 2: COLLABORATORS & ACCESS CODE */}
      <div className="rounded-lg border border-[#E5E5E5] bg-white p-4 sm:p-5 space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-[#000000]">Collaborators</h2>
          <p className="text-xs text-black leading-relaxed">
            Give designers, developers, and marketers access to this store. Collaborators don&apos;t count toward your staff limit.{" "}
            <Link href="/dashboard/settings/users" className="underline text-[#000000] hover:text-black">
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
                className="px-3.5 py-1.5 rounded-md border border-[#E5E5E5] bg-white hover:bg-white text-xs font-mono font-semibold tabular-nums text-[#000000] flex items-center gap-2 transition-colors"
                title="Click to copy code"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-black" strokeWidth={1.5} />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[#737373]" strokeWidth={1.5} />
                )}
                <span>{settings.collaborator_request_code}</span>
              </button>
            ) : (
              <span className="text-xs text-[#737373] px-2">No code active</span>
            )}

            <button
              type="button"
              onClick={handleGenerateCode}
              disabled={isGenerating}
              className="px-3.5 py-1.5 text-xs font-medium rounded-md bg-white border border-[#E5E5E5] text-[#000000] hover:bg-white transition-colors flex items-center gap-1.5"
            >
              {isGenerating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} />
              ) : (
                <RefreshCw className="w-3.5 h-3.5 text-black" strokeWidth={1.5} />
              )}
              <span>Generate new code</span>
            </button>

            {settings.collaborator_request_code && (
              <button
                type="button"
                onClick={handleDeleteCode}
                disabled={isDeleting}
                className="p-2 text-xs font-medium rounded-md border border-[#E5E5E5] bg-white text-[#737373] hover:text-[#7f1d1d] hover:bg-[#F5F5F5] transition-colors"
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
        <p className="text-xs text-black pt-2 border-t border-[#E5E5E5] leading-relaxed">
          Share this code to allow someone to send you a collaborator request for this store. You&apos;ll still need to review and approve this request from{" "}
          <Link href="/dashboard/settings/users" className="underline text-[#000000] hover:text-black font-medium">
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
          <div className="rounded-lg border border-[#E5E5E5] bg-white p-8 text-center space-y-2">
            <Users className="w-8 h-8 text-[#737373] mx-auto" strokeWidth={1.5} />
            <p className="text-xs font-medium text-[#000000]">No collaborator requests received</p>
            <p className="text-[11px] text-black max-w-sm mx-auto">
              When external designers or agency partners submit an access request using your 4-digit code, they will appear here for review.
            </p>
          </div>
        ) : (
          <div className="rounded-lg border border-[#E5E5E5] bg-white divide-y divide-[#E5E5E5] overflow-hidden">
            {requests.map((req) => (
              <div key={req.id} className="p-4 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-[#000000]">
                      {req.applicant_name}{" "}
                      {req.organization && (
                        <span className="font-normal text-black">({req.organization})</span>
                      )}
                    </h3>
                    <p className="text-[11px] text-black">{req.applicant_email}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium capitalize ${
                        req.status === "approved"
                          ? "bg-[#F5F5F5] text-black border border-[#E5E5E5]"
                          : req.status === "pending"
                          ? "bg-[#F5F5F5] text-black border border-[#E5E5E5]"
                          : req.status === "revoked"
                          ? "bg-[#F5F5F5] text-black border border-[#E5E5E5]"
                          : "bg-[#F5F5F5] text-[#7f1d1d] border border-[#E5E5E5]"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          req.status === "approved"
                            ? "bg-black text-white"
                            : req.status === "pending"
                            ? "bg-[#E5E5E5]"
                            : req.status === "revoked"
                            ? "bg-[#737373]"
                            : "bg-[#7f1d1d]"
                        }`}
                      />
                      {req.status}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-black">
                  <span>Roles requested: {req.requested_roles.join(", ")}</span>
                  <span>•</span>
                  <span className="font-mono tabular-nums">Code used: {req.code_used}</span>
                  {req.message && (
                    <p className="w-full text-xs text-black bg-[#FAFAFA] border border-[#E5E5E5] p-2.5 rounded-md mt-1">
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
                        className="px-3 py-1.5 text-xs font-medium rounded-md bg-black text-white hover:bg-neutral-800 transition-colors flex items-center gap-1.5"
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
                        className="px-3 py-1.5 text-xs font-medium rounded-md border border-[#E5E5E5] bg-white text-black hover:text-[#000000] hover:bg-white transition-colors"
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
                      className="px-3 py-1.5 text-xs font-medium rounded-md border border-[#E5E5E5] bg-white text-[#7f1d1d] hover:bg-[#F5F5F5] transition-colors flex items-center gap-1.5"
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

      {/* Account Deletion */}
      <div className="rounded-lg border border-[#E5E5E5] bg-white p-5 space-y-4">
        <div className="space-y-1">
          <h3 className="text-sm font-medium text-[#7f1d1d]">Delete account</h3>
          <p className="text-xs text-[#737373] leading-relaxed">
            Permanently delete your Axes Hub account. If you are the store owner, your store, catalog, orders, and uploaded media will be permanently removed.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <input
            type="text"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            placeholder='Type "DELETE" to confirm'
            aria-label='Type "DELETE" to confirm account deletion'
            className="h-9 px-3 text-xs border border-[#E5E5E5] rounded-md bg-white text-black placeholder:text-[#A3A3A3] focus:border-black focus:outline-none sm:w-64"
          />
          <button
            type="button"
            disabled={isDeletingAccount || deleteConfirmText.trim().toUpperCase() !== "DELETE"}
            onClick={async () => {
              setIsDeletingAccount(true);
              try {
                const res = await deleteOwnAccount(deleteConfirmText);
                if (res.success) {
                  router.push("/login");
                  router.refresh();
                } else {
                  showNotification("error", res.error || "Failed to delete account.");
                }
              } catch {
                showNotification("error", "Network error deleting account.");
              } finally {
                setIsDeletingAccount(false);
              }
            }}
            className="h-9 px-4 rounded-md border border-[#E5E5E5] bg-[#fee2e2] text-[#7f1d1d] hover:bg-[#fecaca] disabled:opacity-50 disabled:cursor-not-allowed text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            {isDeletingAccount ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} />
            ) : (
              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
            )}
            <span>Delete account permanently</span>
          </button>
        </div>
      </div>
    </div>
  );
}
