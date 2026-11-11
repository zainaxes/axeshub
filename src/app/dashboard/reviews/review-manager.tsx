"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, MessageSquare, Pin, Star, Trash2, X } from "lucide-react";
import { updateReviewStatus, toggleReviewPinned, replyToReview, deleteReview } from "./actions";
import type { StoreReview } from "@/lib/types";

interface ReviewManagerProps {
  reviews: StoreReview[];
  currentStatus: string;
  currentRating: string;
}

export function ReviewManager({ reviews, currentStatus, currentRating }: ReviewManagerProps) {
  const router = useRouter();
  const [replyModalId, setReplyModalId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [loading, setLoading] = useState(false);

  const totalReviews = reviews.length;
  const avgRating =
    totalReviews > 0
      ? (reviews.reduce((acc, r) => acc + r.rating, 0) / totalReviews).toFixed(1)
      : "0.0";
  const verifiedCount = reviews.filter((r) => r.is_verified_buyer).length;

  async function handleStatusChange(id: string, status: "published" | "pending" | "rejected") {
    await updateReviewStatus(id, status);
    router.refresh();
  }

  async function handleTogglePin(id: string, currentPin: boolean) {
    await toggleReviewPinned(id, currentPin);
    router.refresh();
  }

  async function handleDelete(id: string) {
    if (!confirm("Are you sure you want to permanently delete this customer review?")) return;
    await deleteReview(id);
    router.refresh();
  }

  async function handleSendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!replyModalId || !replyText.trim()) return;

    setLoading(true);
    await replyToReview(replyModalId, replyText);
    setLoading(false);
    setReplyModalId(null);
    setReplyText("");
    router.refresh();
  }

  function handleFilter(status: string, rating: string) {
    const params = new URLSearchParams();
    if (status !== "all") params.set("status", status);
    if (rating !== "all") params.set("rating", rating);
    router.push(`/dashboard/reviews?${params.toString()}`);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#1a1917]">Product &amp; store reviews</h1>
          <p className="text-xs text-[#5c5952] mt-0.5">
            Moderate customer feedback, highlight verified buyers, and publish official store responses.
          </p>
        </div>
      </div>

      {/* Metrics strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-4">
          <div className="text-xs font-medium text-[#5c5952]">Average rating</div>
          <div className="flex items-center gap-2.5 mt-1">
            <span className="text-xl font-semibold font-mono text-[#1a1917] tabular-nums">{avgRating} / 5.0</span>
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  strokeWidth={1.5}
                  className={`w-3.5 h-3.5 ${
                    s <= Math.round(Number(avgRating))
                      ? "fill-[#d97706] text-[#d97706]"
                      : "fill-[#efeee8] text-[#d6d3c9]"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-4">
          <div className="text-xs font-medium text-[#5c5952]">Total feedback</div>
          <div className="text-xl font-semibold font-mono text-[#1a1917] mt-1 tabular-nums">{totalReviews} reviews</div>
        </div>

        <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-4">
          <div className="text-xs font-medium text-[#5c5952]">Verified buyers</div>
          <div className="text-xl font-semibold font-mono text-[#1a1917] mt-1 tabular-nums">{verifiedCount} verified</div>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4e2da] pb-3">
        <div className="flex items-center gap-1.5">
          {["all", "published", "pending", "rejected"].map((st) => (
            <button
              key={st}
              onClick={() => handleFilter(st, currentRating)}
              className={`h-8 px-3 text-xs font-medium rounded-lg capitalize transition-colors ${
                currentStatus === st
                  ? "bg-[#1a1917] text-[#fdfcf9]"
                  : "bg-[#fdfcf9] text-[#5c5952] hover:text-[#1a1917] hover:bg-[#efeee8] border border-[#dcd9cf]"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-[#5c5952] font-medium">Filter by rating</span>
          <select
            value={currentRating}
            onChange={(e) => handleFilter(currentStatus, e.target.value)}
            className="h-8 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] px-2.5 text-xs text-[#1a1917] outline-none focus:border-[#1a1917]"
          >
            <option value="all">All stars</option>
            <option value="5">5 stars</option>
            <option value="4">4 stars</option>
            <option value="3">3 stars</option>
            <option value="2">2 stars</option>
            <option value="1">1 star</option>
          </select>
        </div>
      </div>

      {/* Reviews list */}
      <div className="space-y-3">
        {reviews.length === 0 ? (
          <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-10 text-center">
            <h2 className="text-sm font-semibold text-[#1a1917]">No reviews found</h2>
            <p className="text-xs text-[#5c5952] mt-1.5 max-w-sm mx-auto leading-relaxed">
              Customer reviews submitted on your storefront appear here for verification and response.
            </p>
          </div>
        ) : (
          reviews.map((rev) => (
            <div
              key={rev.id}
              className={`rounded-xl border p-4 transition-colors ${
                rev.is_pinned ? "border-[#d97706]/50 bg-[#fefce8]/40" : "border-[#e4e2da] bg-[#fdfcf9]"
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-xs text-[#1a1917]">{rev.customer_name}</span>
                    {rev.customer_city && (
                      <span className="text-[11px] text-[#5c5952]">({rev.customer_city})</span>
                    )}
                    {rev.is_verified_buyer && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#f0f7f2] px-2 py-0.5 text-[11px] font-medium text-[#166534] border border-[#cfe5d5]">
                        <Check className="w-3 h-3 text-[#15803d]" strokeWidth={1.5} />
                        Verified buyer
                      </span>
                    )}
                    {rev.is_pinned && (
                      <span className="rounded-md bg-[#fef3c7] px-2 py-0.5 text-[11px] font-medium text-[#92400e] border border-[#fde68a]">
                        Pinned feature
                      </span>
                    )}
                    <span className="text-[11px] text-[#68645b] tabular-nums">
                      {new Date(rev.created_at).toLocaleDateString()}
                    </span>
                  </div>

                  {/* Stars & product */}
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          strokeWidth={1.5}
                          className={`w-3 h-3 ${
                            s <= rev.rating
                              ? "fill-[#d97706] text-[#d97706]"
                              : "fill-[#efeee8] text-[#d6d3c9]"
                          }`}
                        />
                      ))}
                    </div>
                    {rev.product?.name && (
                      <span className="text-[11px] text-[#5c5952]">
                        Product: <span className="font-medium text-[#1a1917]">{rev.product.name}</span>
                      </span>
                    )}
                  </div>

                  {/* Content */}
                  <div className="pt-1">
                    <div className="text-xs font-semibold text-[#1a1917]">{rev.subject}</div>
                    <p className="text-xs text-[#5c5952] mt-0.5 leading-relaxed">{rev.comment}</p>
                  </div>

                  {/* Merchant reply */}
                  {rev.merchant_reply && (
                    <div className="mt-2.5 rounded-lg border border-[#e4e2da] bg-[#f7f6f2] p-3 text-xs text-[#1a1917]">
                      <div className="font-medium text-[#1a1917] text-[11px] mb-0.5">
                        Official store response
                      </div>
                      <p className="text-[11px] text-[#5c5952] leading-relaxed">{rev.merchant_reply}</p>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1.5 shrink-0 self-start">
                  <button
                    onClick={() => handleTogglePin(rev.id, rev.is_pinned)}
                    title={rev.is_pinned ? "Unpin review" : "Pin to top of store"}
                    aria-label={rev.is_pinned ? "Unpin review" : "Pin review"}
                    className={`p-1.5 rounded-lg border text-xs transition-colors ${
                      rev.is_pinned
                        ? "bg-[#fef3c7] text-[#92400e] border-[#fde68a]"
                        : "bg-[#fdfcf9] text-[#5c5952] border-[#dcd9cf] hover:bg-[#efeee8] hover:text-[#1a1917]"
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>

                  <button
                    onClick={() => {
                      setReplyModalId(rev.id);
                      setReplyText(rev.merchant_reply || "");
                    }}
                    className="p-1.5 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-[#5c5952] hover:bg-[#efeee8] hover:text-[#1a1917] text-xs transition-colors"
                    title="Reply to review"
                    aria-label="Reply to review"
                  >
                    <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>

                  <select
                    value={rev.status || "published"}
                    onChange={(e) =>
                      handleStatusChange(rev.id, e.target.value as "published" | "pending" | "rejected")
                    }
                    className="h-7 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] px-2 text-xs text-[#1a1917] font-medium outline-none focus:border-[#1a1917]"
                  >
                    <option value="published">Published</option>
                    <option value="pending">Pending</option>
                    <option value="rejected">Rejected</option>
                  </select>

                  <button
                    onClick={() => handleDelete(rev.id)}
                    className="p-1.5 rounded-lg text-[#68645b] hover:text-[#991b1b] hover:bg-[#fef2f2] transition-colors"
                    title="Delete review"
                    aria-label="Delete review"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Reply modal */}
      {replyModalId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#161513]/50 p-4"
          onClick={() => setReplyModalId(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#e4e2da] pb-3">
              <h3 className="text-sm font-semibold text-[#1a1917]">Merchant response</h3>
              <button
                type="button"
                onClick={() => setReplyModalId(null)}
                aria-label="Close modal"
                className="text-[#5c5952] hover:text-[#1a1917] p-1 rounded-md hover:bg-[#efeee8] transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleSendReply} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-[#1a1917] mb-1.5">Public reply</label>
                <textarea
                  rows={4}
                  required
                  placeholder="Thank you for your feedback. We appreciate your order..."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  className="w-full rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] p-3 text-xs text-[#1a1917] placeholder:text-[#68645b] focus:border-[#1a1917] outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#e4e2da] pt-3">
                <button
                  type="button"
                  onClick={() => setReplyModalId(null)}
                  className="h-8 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] px-3 text-xs font-medium text-[#1a1917] hover:bg-[#efeee8] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="h-8 rounded-lg bg-[#1a1917] px-4 text-xs font-medium text-[#fdfcf9] hover:bg-[#2c2a27] disabled:opacity-50 transition-colors"
                >
                  {loading ? "Saving..." : "Publish reply"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
