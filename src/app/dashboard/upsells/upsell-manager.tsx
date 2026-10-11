"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CURRENCY_SYMBOL } from "@/lib/constants";
import { createUpsellOffer, toggleUpsellActive, deleteUpsellOffer } from "./actions";
import type { UpsellOffer, UpsellOfferType, UpsellDiscountType } from "@/lib/types";

interface ProductOption {
  id: string;
  name: string;
  price: number;
  sale_price: number | null;
}

interface UpsellManagerProps {
  offers: UpsellOffer[];
  products: ProductOption[];
}

export function UpsellManager({ offers, products }: UpsellManagerProps) {
  const router = useRouter();
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [offerType, setOfferType] = useState<UpsellOfferType>("product_addon");
  const [triggerProductId, setTriggerProductId] = useState<string>("");
  const [offerProductId, setOfferProductId] = useState<string>("");
  const [discountType, setDiscountType] = useState<UpsellDiscountType>("percentage");
  const [discountValue, setDiscountValue] = useState<number>(15);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Please enter an offer title.");
      return;
    }
    if (!offerProductId) {
      setError("Please select the product to offer.");
      return;
    }

    setLoading(true);
    setError(null);

    const res = await createUpsellOffer({
      title,
      description: description || undefined,
      offerType,
      triggerProductId: triggerProductId || null,
      offerProductId,
      discountType,
      discountValue: Number(discountValue) || 0,
    });

    setLoading(false);
    if (res.success) {
      setShowModal(false);
      setTitle("");
      setDescription("");
      setTriggerProductId("");
      setOfferProductId("");
      router.refresh();
    } else {
      setError(res.error || "Failed to create offer.");
    }
  }

  async function handleToggle(offer: UpsellOffer) {
    await toggleUpsellActive(offer.id, offer.is_active);
    router.refresh();
  }

  async function handleDelete(id: string) {
    if (!confirm("Are you sure you want to delete this offer?")) return;
    await deleteUpsellOffer(id);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#111111]">Upsells &amp; Cross-Sells</h1>
          <p className="text-xs text-[#55554e]">
            Boost Average Order Value (AOV) with automated add-ons, checkout bumps, and complementary bundles.
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 transition-colors shadow-xs"
        >
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          <span>Create Offer</span>
        </button>
      </div>

      {/* Metrics Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#e2e2d9] bg-[#fbfbfa] p-3.5">
          <div className="text-[11px] font-semibold text-[#55554e] uppercase tracking-wider">Active Offers</div>
          <div className="text-lg font-bold text-[#111111] mt-0.5">
            {offers.filter((o) => o.is_active).length}
          </div>
        </div>
        <div className="rounded-xl border border-[#e2e2d9] bg-[#fbfbfa] p-3.5">
          <div className="text-[11px] font-semibold text-[#55554e] uppercase tracking-wider">Total Impressions</div>
          <div className="text-lg font-bold text-[#111111] mt-0.5">
            {offers.reduce((acc, o) => acc + (o.impressions_count || 0), 0).toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl border border-[#e2e2d9] bg-[#fbfbfa] p-3.5">
          <div className="text-[11px] font-semibold text-[#55554e] uppercase tracking-wider">Conversions</div>
          <div className="text-lg font-bold text-[#111111] mt-0.5">
            {offers.reduce((acc, o) => acc + (o.conversions_count || 0), 0).toLocaleString()}
          </div>
        </div>
      </div>

      {/* Offers Table */}
      <div className="rounded-xl border border-[#e2e2d9] bg-white overflow-hidden shadow-2xs">
        {offers.length === 0 ? (
          <div className="p-8 text-center">
            <div className="w-10 h-10 mx-auto rounded-lg bg-[#f1f1eb] flex items-center justify-center text-[#55554e] mb-3">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
              </svg>
            </div>
            <h3 className="text-sm font-semibold text-[#111111]">No upsell offers configured</h3>
            <p className="text-xs text-[#55554e] mt-1 max-w-sm mx-auto">
              Create product add-ons and checkout bumps to automatically suggest high-margin accessories and bundles.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#e2e2d9] bg-[#f8f8f6] text-[#55554e] font-semibold">
                  <th className="py-2.5 px-4">Offer</th>
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-4">Trigger</th>
                  <th className="py-2.5 px-4">Offered Item</th>
                  <th className="py-2.5 px-4">Discount</th>
                  <th className="py-2.5 px-4">Performance</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e2d9]">
                {offers.map((offer) => {
                  const convRate =
                    offer.impressions_count > 0
                      ? Math.round((offer.conversions_count / offer.impressions_count) * 100)
                      : 0;

                  return (
                    <tr key={offer.id} className="hover:bg-[#fafaf7] transition-colors">
                      <td className="py-3 px-4 font-semibold text-[#111111]">
                        {offer.title}
                        {offer.description && (
                          <div className="text-[11px] font-normal text-[#666660] truncate max-w-[200px]">
                            {offer.description}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-[#f1f1eb] text-[#333330] border border-[#d8d8cc]">
                          {offer.offer_type === "product_addon" && "Product Page Add-on"}
                          {offer.offer_type === "checkout_bump" && "Checkout Bump"}
                          {offer.offer_type === "frequently_bought_together" && "Bought Together"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[#333330]">
                        {offer.trigger_product?.name || "All Products"}
                      </td>
                      <td className="py-3 px-4 text-[#111111] font-medium">
                        {offer.offer_product?.name || "Product"}
                      </td>
                      <td className="py-3 px-4 text-[#333330]">
                        {offer.discount_type === "none" && "No discount"}
                        {offer.discount_type === "percentage" && `${offer.discount_value}% off`}
                        {offer.discount_type === "fixed" && `${CURRENCY_SYMBOL} ${offer.discount_value} off`}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-[#111111]">{offer.conversions_count}</span>
                        <span className="text-[#666660] ml-1">({convRate}%)</span>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          onClick={() => handleToggle(offer)}
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold transition-colors ${
                            offer.is_active
                              ? "bg-[#e9e9e0] text-neutral-900 border border-[#d6d6cb]"
                              : "bg-gray-100 text-gray-600 border border-gray-200"
                          }`}
                        >
                          {offer.is_active ? "Active" : "Paused"}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleDelete(offer.id)}
                          className="text-[#888880] hover:text-red-700 transition-colors p-1"
                          title="Delete offer"
                        >
                          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                          </svg>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Offer Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-[#d8d8cc] bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#e2e2d9] pb-3">
              <h3 className="text-sm font-bold text-[#111111]">Create Upsell Offer</h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-[#666660] hover:text-[#111111] p-1 text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4 text-xs">
              {error && (
                <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 text-red-700">
                  {error}
                </div>
              )}

              <div>
                <label className="block font-semibold text-[#111111] mb-1">Offer Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Add matching belt for 20% off"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-lg border border-[#d8d8cc] px-3 py-2 text-xs focus:border-neutral-900 outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#111111] mb-1">Subtitle / Callout (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Frequently bought together with this product"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-[#d8d8cc] px-3 py-2 text-xs focus:border-neutral-900 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#111111] mb-1">Offer Placement Type</label>
                  <select
                    value={offerType}
                    onChange={(e) => setOfferType(e.target.value as UpsellOfferType)}
                    className="w-full rounded-lg border border-[#d8d8cc] px-3 py-2 text-xs focus:border-neutral-900 outline-none bg-white"
                  >
                    <option value="product_addon">Product Page Add-on</option>
                    <option value="checkout_bump">Checkout Bump</option>
                    <option value="frequently_bought_together">Frequently Bought Together</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[#111111] mb-1">Trigger Condition</label>
                  <select
                    value={triggerProductId}
                    onChange={(e) => setTriggerProductId(e.target.value)}
                    className="w-full rounded-lg border border-[#d8d8cc] px-3 py-2 text-xs focus:border-neutral-900 outline-none bg-white"
                  >
                    <option value="">Any Product (Global)</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        When viewing: {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#111111] mb-1">Product to Offer</label>
                <select
                  required
                  value={offerProductId}
                  onChange={(e) => setOfferProductId(e.target.value)}
                  className="w-full rounded-lg border border-[#d8d8cc] px-3 py-2 text-xs focus:border-neutral-900 outline-none bg-white"
                >
                  <option value="">Select a product...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({CURRENCY_SYMBOL} {p.sale_price ?? p.price})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#111111] mb-1">Discount Incentive</label>
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as UpsellDiscountType)}
                    className="w-full rounded-lg border border-[#d8d8cc] px-3 py-2 text-xs focus:border-neutral-900 outline-none bg-white"
                  >
                    <option value="percentage">Percentage Off (%)</option>
                    <option value="fixed">Fixed Amount Off</option>
                    <option value="none">No Discount (Standard Price)</option>
                  </select>
                </div>

                {discountType !== "none" && (
                  <div>
                    <label className="block font-semibold text-[#111111] mb-1">Discount Value</label>
                    <input
                      type="number"
                      min="1"
                      value={discountValue}
                      onChange={(e) => setDiscountValue(Number(e.target.value))}
                      className="w-full rounded-lg border border-[#d8d8cc] px-3 py-2 text-xs focus:border-neutral-900 outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#e2e2d9] pt-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-lg border border-[#d8d8cc] bg-white px-3 py-1.5 text-xs font-semibold text-[#111111] hover:bg-[#f1f1eb]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-lg bg-neutral-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
                >
                  {loading ? "Creating..." : "Save Offer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
