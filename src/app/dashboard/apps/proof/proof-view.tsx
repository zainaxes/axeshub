"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  StoreReview,
  ProofAnalytics,
  ReviewStatus,
} from "@/lib/apps/proof/service";
import { moderateReviewAction, replyToReviewAction } from "./actions";

interface ProofViewProps {
  storeId: string;
  initialReviews: StoreReview[];
  initialAnalytics: ProofAnalytics;
}

export function ProofView({
  storeId,
  initialReviews,
  initialAnalytics,
}: ProofViewProps) {
  const [reviews, setReviews] = useState<StoreReview[]>(initialReviews);
  const [analytics, setAnalytics] = useState<ProofAnalytics>(initialAnalytics);
  const [activeTab, setActiveTab] = useState<"pending" | "approved" | "all">("pending");
  const [replyReviewId, setReplyReviewId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleModerate = async (
    reviewId: string,
    action: "approved" | "rejected" | "hidden" | "marked_spam" | "featured"
  ) => {
    setSaving(true);
    setStatusMessage(null);
    const res = await moderateReviewAction(storeId, reviewId, action);
    setSaving(false);
    if (res.success && res.review) {
      setReviews(reviews.map((r) => (r.id === reviewId ? res.review : r)));
      setStatusMessage(`Review status updated to ${action}.`);
      setTimeout(() => setStatusMessage(null), 3000);
    } else {
      setStatusMessage("Failed to moderate review: " + res.error);
    }
  };

  const handleSendReply = async (reviewId: string) => {
    if (!replyText.trim()) return;
    setSaving(true);
    const res = await replyToReviewAction(storeId, reviewId, replyText);
    setSaving(false);
    if (res.success && res.review) {
      setReviews(reviews.map((r) => (r.id === reviewId ? res.review : r)));
      setReplyReviewId(null);
      setReplyText("");
      setStatusMessage("Merchant response published.");
      setTimeout(() => setStatusMessage(null), 3000);
    } else {
      setStatusMessage("Failed to post reply: " + res.error);
    }
  };

  const filteredReviews =
    activeTab === "pending"
      ? reviews.filter((r) => r.status === "pending")
      : activeTab === "approved"
      ? reviews.filter((r) => r.status === "approved")
      : reviews;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-4 pb-4 border-b border-[#E7E3D8]">
        <div>
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/apps"
              className="text-xs text-[#68665D] hover:text-[#292923] transition-colors"
            >
              Apps
            </Link>
            <span className="text-xs text-[#E7E3D8]">/</span>
            <span className="text-xs text-[#292923] font-medium">Proof</span>
          </div>
          <h1 className="text-xl font-semibold text-[#292923] mt-1 tracking-tight">
            Proof
          </h1>
          <p className="text-xs text-[#68665D] mt-0.5">
            Verified product testimonials, order cross-checks, and review moderation.
          </p>
        </div>

        <Link
          href="/dashboard/apps/proof"
          className="text-xs text-[#68665D] hover:text-[#292923] transition-colors self-start"
        >
          App details
        </Link>
      </div>

      {statusMessage && (
        <div className="py-2 px-3 text-xs border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]">
          {statusMessage}
        </div>
      )}

      {/* Horizontal Metric Ledger */}
      <div className="py-2.5 px-4 bg-[#FFFEFA] border border-[#E7E3D8] flex flex-wrap items-center gap-6 text-xs">
        <div>
          <span className="text-[#68665D]">Pending queue: </span>
          <span className="font-semibold text-[#292923]">{analytics.pendingModeration}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Approved: </span>
          <span className="font-semibold text-[#292923]">{analytics.approvedReviews}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Average rating: </span>
          <span className="font-semibold text-[#292923]">{analytics.averageStoreRating.toFixed(1)} / 5.0</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Verified purchase ratio: </span>
          <span className="font-medium text-[#292923]">{analytics.verifiedPurchaseRatio}%</span>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="border-b border-[#E7E3D8] flex items-center gap-6 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab("pending")}
          className={`pb-2.5 transition-colors ${
            activeTab === "pending"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Moderation queue ({reviews.filter((r) => r.status === "pending").length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("approved")}
          className={`pb-2.5 transition-colors ${
            activeTab === "approved"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Published reviews ({reviews.filter((r) => r.status === "approved").length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("all")}
          className={`pb-2.5 transition-colors ${
            activeTab === "all"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          All records ({reviews.length})
        </button>
      </div>

      {/* Reviews List */}
      <div className="border border-[#E7E3D8] bg-[#FFFEFA]">
        {filteredReviews.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#68665D]">
            No reviews found in this view.
          </div>
        ) : (
          <div className="divide-y divide-[#E7E3D8]">
            {filteredReviews.map((review) => (
              <div key={review.id} className="p-4 space-y-2.5 hover:bg-[#F7F5EE]/30 transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-semibold text-[#292923]">
                      {review.customer_name}
                    </span>
                    {review.is_verified_purchase && (
                      <span className="text-[11px] text-[#68665D] font-mono">
                        [Verified purchase]
                      </span>
                    )}
                    {review.is_featured && (
                      <span className="text-[11px] font-medium text-[#292923]">
                        [Featured]
                      </span>
                    )}
                    <span className="text-[#68665D]">
                      {new Date(review.created_at).toLocaleDateString()}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-mono text-[#292923]">
                      {"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)} ({review.rating}/5)
                    </span>
                    <span className="capitalize font-medium text-[#292923]">
                      {review.status}
                    </span>
                  </div>
                </div>

                {review.subject && (
                  <p className="text-xs font-medium text-[#292923]">{review.subject}</p>
                )}
                <p className="text-xs text-[#68665D] leading-relaxed">{review.comment}</p>

                {/* Merchant Reply */}
                {review.merchant_reply && (
                  <div className="p-2.5 bg-[#F7F5EE] border-l-2 border-[#292923] text-xs space-y-0.5 mt-2">
                    <span className="font-medium text-[#292923]">Merchant response:</span>
                    <p className="text-[#68665D]">{review.merchant_reply}</p>
                  </div>
                )}

                {/* Moderation Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs">
                  <div className="flex items-center gap-3">
                    {review.status !== "approved" && (
                      <button
                        type="button"
                        onClick={() => handleModerate(review.id, "approved")}
                        disabled={saving}
                        className="px-2.5 py-1 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors"
                      >
                        Approve
                      </button>
                    )}
                    {review.status !== "rejected" && (
                      <button
                        type="button"
                        onClick={() => handleModerate(review.id, "rejected")}
                        disabled={saving}
                        className="px-2.5 py-1 border border-[#E7E3D8] text-xs text-red-700 hover:bg-red-50 transition-colors"
                      >
                        Reject
                      </button>
                    )}
                    {review.status !== "spam" && (
                      <button
                        type="button"
                        onClick={() => handleModerate(review.id, "marked_spam")}
                        disabled={saving}
                        className="text-xs text-[#68665D] hover:text-[#292923] underline"
                      >
                        Spam
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleModerate(review.id, "featured")}
                      disabled={saving}
                      className="text-xs text-[#68665D] hover:text-[#292923] underline"
                    >
                      {review.is_featured ? "Unfeature" : "Feature"}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setReplyReviewId(replyReviewId === review.id ? null : review.id)}
                    className="text-xs text-[#68665D] hover:text-[#292923] underline"
                  >
                    {replyReviewId === review.id ? "Cancel reply" : "Reply to customer"}
                  </button>
                </div>

                {/* Inline Reply Form */}
                {replyReviewId === review.id && (
                  <div className="pt-2 space-y-2 border-t border-[#E7E3D8] mt-2">
                    <textarea
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write merchant response..."
                      rows={2}
                      className="w-full text-xs p-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                    />
                    <button
                      type="button"
                      onClick={() => handleSendReply(review.id)}
                      disabled={saving || !replyText.trim()}
                      className="px-3 py-1 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors disabled:opacity-50"
                    >
                      Post response
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
