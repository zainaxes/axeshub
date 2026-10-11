"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
          <h1 className="text-xl font-bold tracking-tight text-[#111111]">Product &amp; Store Reviews</h1>
          <p className="text-xs text-[#55554e]">
            Moderate customer feedback, highlight verified buyers, and publish official merchant responses.
          </p>
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#e2e2d9] bg-[#fbfbfa] p-3.5">
          <div className="text-[11px] font-semibold text-[#55554e] uppercase tracking-wider">Average Rating</div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-lg font-bold text-[#111111]">{avgRating} / 5.0</span>
            <div className="flex text-amber-500">
              {[1, 2, 3, 4, 5].map((s) => (
                <svg
                  key={s}
                  className={`w-3.5 h-3.5 ${s <= Math.round(Number(avgRating)) ? "fill-amber-400 text-amber-500" : "fill-gray-200 text-gray-300"}`}
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[#e2e2d9] bg-[#fbfbfa] p-3.5">
          <div className="text-[11px] font-semibold text-[#55554e] uppercase tracking-wider">Total Feedback</div>
          <div className="text-lg font-bold text-[#111111] mt-0.5">{totalReviews} Reviews</div>
        </div>

        <div className="rounded-xl border border-[#e2e2d9] bg-[#fbfbfa] p-3.5">
          <div className="text-[11px] font-semibold text-[#55554e] uppercase tracking-wider">Verified Buyers</div>
          <div className="text-lg font-bold text-[#111111] mt-0.5">{verifiedCount} Orders Verified</div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e2e2d9] pb-3">
        <div className="flex items-center gap-1.5">
          {["all", "published", "pending", "rejected"].map((st) => (
            <button
              key={st}
              onClick={() => handleFilter(st, currentRating)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg capitalize transition-colors ${
                currentStatus === st
                  ? "bg-[#111111] text-white"
                  : "bg-white text-[#55554e] hover:bg-[#f1f1eb] border border-[#d8d8cc]"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-[#55554e] font-medium">Filter by Rating:</span>
          <select
            value={currentRating}
            onChange={(e) => handleFilter(currentStatus, e.target.value)}
            className="rounded-lg border border-[#d8d8cc] bg-white px-2.5 py-1 text-xs text-[#111111] outline-none"
          >
            <option value="all">All Stars</option>
            <option value="5">5 Stars</option>
            <option value="4">4 Stars</option>
            <option value="3">3 Stars</option>
            <option value="2">2 Stars</option>
            <option value="1">1 Star</option>
          </select>
        </div>
      </div>

      {/* Reviews List */}
      <div className="space-y-3">
        {reviews.length === 0 ? (
          <div className="rounded-xl border border-[#e2e2d9] bg-white p-8 text-center">
            <h3 className="text-sm font-semibold text-[#111111]">No reviews found</h3>
            <p className="text-xs text-[#55554e] mt-1">
              Customer reviews submitted on your storefront will appear here for verification and response.
            </p>
          </div>
        ) : (
          reviews.map((rev) => (
            <div
              key={rev.id}
              className={`rounded-xl border p-4 bg-white shadow-2xs transition-colors ${
                rev.is_pinned ? "border-amber-400/80 bg-amber-50/20" : "border-[#e2e2d9]"
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-xs text-[#111111]">{rev.customer_name}</span>
                    {rev.customer_city && (
                      <span className="text-[11px] text-[#666660]">({rev.customer_city})</span>
                    )}
                    {rev.is_verified_buyer && (
                      <span className="inline-flex items-center gap-1 rounded bg-[#e9e9e0] px-1.5 py-0.5 text-[10px] font-semibold text-[#111111] border border-[#d6d6cb]">
                        <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                        Verified Buyer
                      </span>
                    )}
                    {rev.is_pinned && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900 border border-amber-300">
                        Pinned Feature
                      </span>
                    )}
                    <span className="text-[11px] text-[#888880]">
                      {new Date(rev.created_at).toLocaleDateString()}
                    </span>
                  </div>

                  {/* Stars & Product */}
                  <div className="flex items-center gap-2 pt-0.5">
                    <div className="flex text-amber-500">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <svg
                          key={s}
                          className={`w-3 h-3 ${s <= rev.rating ? "fill-amber-400 text-amber-500" : "fill-gray-200 text-gray-300"}`}
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        >
                          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                        </svg>
                      ))}
                    </div>
                    {rev.product?.name && (
                      <span className="text-[11px] text-[#55554e] font-medium">
                        Product: <span className="text-[#111111]">{rev.product.name}</span>
                      </span>
                    )}
                  </div>

                  {/* Content */}
                  <div className="pt-1.5">
                    <div className="text-xs font-semibold text-[#111111]">{rev.subject}</div>
                    <p className="text-xs text-[#333330] mt-0.5 leading-relaxed">{rev.comment}</p>
                  </div>

                  {/* Merchant Reply */}
                  {rev.merchant_reply && (
                    <div className="mt-3 rounded-lg border border-[#e2e2d9] bg-[#f9f9f7] p-2.5 text-xs text-[#222220]">
                      <div className="font-semibold text-[#111111] text-[11px] mb-0.5">
                        Official Store Response:
                      </div>
                      <p className="text-[11px] text-[#444440] leading-relaxed">{rev.merchant_reply}</p>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1.5 shrink-0 self-start">
                  <button
                    onClick={() => handleTogglePin(rev.id, rev.is_pinned)}
                    title={rev.is_pinned ? "Unpin review" : "Pin to top of store"}
                    className={`p-1.5 rounded-lg border text-xs transition-colors ${
                      rev.is_pinned
                        ? "bg-amber-100 text-amber-800 border-amber-300"
                        : "bg-white text-[#55554e] border-[#d8d8cc] hover:bg-[#f1f1eb]"
                    }`}
                  >
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <line x1="12" y1="17" x2="12" y2="22" />
                      <path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z" />
                    </svg>
                  </button>

                  <button
                    onClick={() => {
                      setReplyModalId(rev.id);
                      setReplyText(rev.merchant_reply || "");
                    }}
                    className="p-1.5 rounded-lg border border-[#d8d8cc] bg-white text-[#55554e] hover:bg-[#f1f1eb] text-xs"
                    title="Reply to review"
                  >
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    </svg>
                  </button>

                  <select
                    value={rev.status || "published"}
                    onChange={(e) =>
                      handleStatusChange(rev.id, e.target.value as "published" | "pending" | "rejected")
                    }
                    className="rounded-lg border border-[#d8d8cc] bg-white px-2 py-1 text-xs text-[#111111] font-medium outline-none"
                  >
                    <option value="published">Published</option>
                    <option value="pending">Pending</option>
                    <option value="rejected">Rejected</option>
                  </select>

                  <button
                    onClick={() => handleDelete(rev.id)}
                    className="p-1.5 rounded-lg text-[#888880] hover:text-red-700 hover:bg-red-50 transition-colors"
                    title="Delete review"
                  >
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Reply Modal */}
      {replyModalId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#d8d8cc] bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#e2e2d9] pb-3">
              <h3 className="text-sm font-bold text-[#111111]">Merchant Response</h3>
              <button
                onClick={() => setReplyModalId(null)}
                className="text-[#666660] hover:text-[#111111] p-1 text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSendReply} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#111111] mb-1">Public Reply</label>
                <textarea
                  rows={4}
                  required
                  placeholder="Thank you for your feedback! We are thrilled to hear that..."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  className="w-full rounded-lg border border-[#d8d8cc] p-3 text-xs focus:border-[#111111] outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#e2e2d9] pt-3">
                <button
                  type="button"
                  onClick={() => setReplyModalId(null)}
                  className="rounded-lg border border-[#d8d8cc] bg-white px-3 py-1.5 text-xs font-semibold text-[#111111] hover:bg-[#f1f1eb]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-lg bg-[#111111] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#222222] disabled:opacity-50 transition-colors"
                >
                  {loading ? "Saving..." : "Publish Reply"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
