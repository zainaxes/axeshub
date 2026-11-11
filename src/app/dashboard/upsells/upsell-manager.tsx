"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Layers, Plus, Trash2, X } from "lucide-react";
import { CURRENCY_SYMBOL } from "@/lib/constants";
import { createUpsellOffer, toggleUpsellActive, deleteUpsellOffer } from "./actions";
import type { UpsellOffer, UpsellOfferType, UpsellDiscountType } from "@/lib/types";
import { confirmDialog } from "@/components/ui/feedback";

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
    const ok = await confirmDialog({
      title: "Delete upsell offer",
      message: "Are you sure you want to delete this offer?",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    await deleteUpsellOffer(id);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#000000]">Upsells &amp; cross-sells</h1>
          <p className="text-xs text-[#1f1c24] mt-0.5">
            Increase average order value with automated add-ons, checkout bumps, and complementary bundles.
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="h-9 inline-flex items-center gap-1.5 rounded-lg bg-[#1e3f20] px-4 text-xs font-medium text-[#e1dde7] hover:bg-[#142c16] transition-colors"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
          <span>Create offer</span>
        </button>
      </div>

      {/* Metrics summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-4">
          <div className="text-xs font-medium text-[#1f1c24]">Active offers</div>
          <div className="text-xl font-semibold font-mono text-[#000000] mt-1 tabular-nums">
            {offers.filter((o) => o.is_active).length}
          </div>
        </div>
        <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-4">
          <div className="text-xs font-medium text-[#1f1c24]">Total impressions</div>
          <div className="text-xl font-semibold font-mono text-[#000000] mt-1 tabular-nums">
            {offers.reduce((acc, o) => acc + (o.impressions_count || 0), 0).toLocaleString("en-US")}
          </div>
        </div>
        <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-4">
          <div className="text-xs font-medium text-[#1f1c24]">Conversions</div>
          <div className="text-xl font-semibold font-mono text-[#000000] mt-1 tabular-nums">
            {offers.reduce((acc, o) => acc + (o.conversions_count || 0), 0).toLocaleString("en-US")}
          </div>
        </div>
      </div>

      {/* Offers table */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] overflow-hidden">
        {offers.length === 0 ? (
          <div className="p-10 text-center">
            <div className="w-11 h-11 mx-auto rounded-lg bg-[#bbb4c4] border border-[#a59cb0] flex items-center justify-center text-[#1f1c24] mb-3">
              <Layers className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h2 className="text-sm font-semibold text-[#000000]">No upsell offers configured</h2>
            <p className="text-xs text-[#1f1c24] mt-1.5 max-w-sm mx-auto leading-relaxed">
              Create product add-ons and checkout bumps to suggest accessories and bundles at checkout.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#a59cb0] bg-[#c8c2cf] text-[#1f1c24] font-medium">
                  <th className="py-3 px-4">Offer</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Trigger</th>
                  <th className="py-3 px-4">Offered item</th>
                  <th className="py-3 px-4">Discount</th>
                  <th className="py-3 px-4">Performance</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#a59cb0]">
                {offers.map((offer) => {
                  const convRate =
                    offer.impressions_count > 0
                      ? Math.round((offer.conversions_count / offer.impressions_count) * 100)
                      : 0;

                  return (
                    <tr key={offer.id} className="hover:bg-[#c8c2cf]/70 transition-colors">
                      <td className="py-3.5 px-4 font-medium text-[#000000]">
                        {offer.title}
                        {offer.description && (
                          <div className="text-[11px] font-normal text-[#1f1c24] truncate max-w-[200px] mt-0.5">
                            {offer.description}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#bbb4c4] text-[#000000] border border-[#a59cb0]">
                          {offer.offer_type === "product_addon" && "Product add-on"}
                          {offer.offer_type === "checkout_bump" && "Checkout bump"}
                          {offer.offer_type === "frequently_bought_together" && "Bought together"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-[#1f1c24]">
                        {offer.trigger_product?.name || "All products"}
                      </td>
                      <td className="py-3.5 px-4 text-[#000000] font-medium">
                        {offer.offer_product?.name || "Product"}
                      </td>
                      <td className="py-3.5 px-4 text-[#1f1c24] tabular-nums">
                        {offer.discount_type === "none" && "No discount"}
                        {offer.discount_type === "percentage" && `${offer.discount_value}% off`}
                        {offer.discount_type === "fixed" && `${CURRENCY_SYMBOL} ${offer.discount_value} off`}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums">
                        <span className="font-medium text-[#000000]">{offer.conversions_count}</span>
                        <span className="text-[#3d3745] ml-1">({convRate}%)</span>
                      </td>
                      <td className="py-3.5 px-4">
                        <button
                          onClick={() => handleToggle(offer)}
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors ${
                            offer.is_active
                              ? "bg-[#c1d3c1] text-[#1e3f20] border-[#87a987]"
                              : "bg-[#bbb4c4] text-[#1f1c24] border-[#a59cb0]"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              offer.is_active ? "bg-[#1e3f20]" : "bg-[#3d3745]"
                            }`}
                          />
                          {offer.is_active ? "Active" : "Paused"}
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => handleDelete(offer.id)}
                          className="text-[#3d3745] hover:text-[#7f1d1d] hover:bg-[#dfc5cc] transition-colors p-1.5 rounded-md"
                          title="Delete offer"
                          aria-label="Delete offer"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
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

      {/* Create offer modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/50 p-4"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#a59cb0] pb-3">
              <h3 className="text-sm font-semibold text-[#000000]">Create upsell offer</h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close modal"
                className="text-[#1f1c24] hover:text-[#000000] p-1 rounded-md hover:bg-[#bbb4c4] transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4 text-xs">
              {error && (
                <div className="rounded-lg bg-[#dfc5cc] border border-[#b98390] p-2.5 text-[#7f1d1d]">
                  {error}
                </div>
              )}

              <div>
                <label className="block font-medium text-[#000000] mb-1.5">Offer title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Add matching belt for 20% off"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3 text-xs text-[#000000] placeholder:text-[#3d3745] focus:border-[#000000] outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-[#000000] mb-1.5">Subtitle / callout (optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Frequently bought together with this product"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3 text-xs text-[#000000] placeholder:text-[#3d3745] focus:border-[#000000] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#000000] mb-1.5">Offer placement type</label>
                  <select
                    value={offerType}
                    onChange={(e) => setOfferType(e.target.value as UpsellOfferType)}
                    className="w-full h-9 rounded-lg border border-[#968da3] px-3 text-xs text-[#000000] focus:border-[#000000] outline-none bg-[#d6d1dc]"
                  >
                    <option value="product_addon">Product page add-on</option>
                    <option value="checkout_bump">Checkout bump</option>
                    <option value="frequently_bought_together">Frequently bought together</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-[#000000] mb-1.5">Trigger condition</label>
                  <select
                    value={triggerProductId}
                    onChange={(e) => setTriggerProductId(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[#968da3] px-3 text-xs text-[#000000] focus:border-[#000000] outline-none bg-[#d6d1dc]"
                  >
                    <option value="">Any product (Global)</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        When viewing: {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#000000] mb-1.5">Product to offer</label>
                <select
                  required
                  value={offerProductId}
                  onChange={(e) => setOfferProductId(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[#968da3] px-3 text-xs text-[#000000] focus:border-[#000000] outline-none bg-[#d6d1dc]"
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
                  <label className="block font-medium text-[#000000] mb-1.5">Discount incentive</label>
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as UpsellDiscountType)}
                    className="w-full h-9 rounded-lg border border-[#968da3] px-3 text-xs text-[#000000] focus:border-[#000000] outline-none bg-[#d6d1dc]"
                  >
                    <option value="percentage">Percentage off (%)</option>
                    <option value="fixed">Fixed amount off</option>
                    <option value="none">No discount (standard price)</option>
                  </select>
                </div>

                {discountType !== "none" && (
                  <div>
                    <label className="block font-medium text-[#000000] mb-1.5">Discount value</label>
                    <input
                      type="number"
                      min="1"
                      value={discountValue}
                      onChange={(e) => setDiscountValue(Number(e.target.value))}
                      className="w-full h-9 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3 text-xs font-mono tabular-nums text-[#000000] focus:border-[#000000] outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#a59cb0] pt-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="h-8 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3 text-xs font-medium text-[#000000] hover:bg-[#bbb4c4] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="h-8 rounded-lg bg-[#1e3f20] px-4 text-xs font-medium text-[#e1dde7] hover:bg-[#142c16] disabled:opacity-50 transition-colors"
                >
                  {loading ? "Creating..." : "Save offer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
