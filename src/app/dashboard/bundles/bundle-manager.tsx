"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createQuantityBreak, toggleQuantityBreak, deleteQuantityBreak } from "./actions";
import type { QuantityBreak } from "@/lib/types";

interface BundleManagerProps {
  breaks: QuantityBreak[];
  products: { id: string; name: string; price: number }[];
}

export function BundleManager({ breaks, products }: BundleManagerProps) {
  const router = useRouter();
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [productId, setProductId] = useState<string>("");
  const [minQuantity, setMinQuantity] = useState<number>(2);
  const [discountPercentage, setDiscountPercentage] = useState<number>(10);
  const [badgeLabel, setBadgeLabel] = useState<string>("Buy 2 Get 10% Off");

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await createQuantityBreak({
      productId: productId || null,
      minQuantity: Number(minQuantity),
      discountPercentage: Number(discountPercentage),
      badgeLabel: badgeLabel || undefined,
    });

    setLoading(false);
    if (res.success) {
      setShowModal(false);
      setProductId("");
      setMinQuantity(2);
      setDiscountPercentage(10);
      setBadgeLabel("Buy 2 Get 10% Off");
      router.refresh();
    } else {
      setError(res.error || "Failed to create volume discount.");
    }
  }

  async function handleToggle(qb: QuantityBreak) {
    await toggleQuantityBreak(qb.id, qb.is_active);
    router.refresh();
  }

  async function handleDelete(id: string) {
    if (!confirm("Are you sure you want to delete this volume discount?")) return;
    await deleteQuantityBreak(id);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#111111]">Quantity Breaks &amp; Volume Discounts</h1>
          <p className="text-xs text-[#55554e]">
            Incentivize multi-item purchases (e.g. Buy 2 save 10%, Buy 3 save 20%) applied automatically to customer carts.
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
          <span>Add Volume Tier</span>
        </button>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-[#e2e2d9] bg-white overflow-hidden shadow-2xs">
        {breaks.length === 0 ? (
          <div className="p-8 text-center">
            <div className="w-10 h-10 mx-auto rounded-lg bg-[#f1f1eb] flex items-center justify-center text-[#55554e] mb-3">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
              </svg>
            </div>
            <h3 className="text-sm font-semibold text-[#111111]">No quantity breaks configured</h3>
            <p className="text-xs text-[#55554e] mt-1 max-w-sm mx-auto">
              Configure volume breaks to automatically apply discounts when customers purchase multiple quantities of your pieces.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#e2e2d9] bg-[#f8f8f6] text-[#55554e] font-semibold">
                  <th className="py-2.5 px-4">Min Quantity</th>
                  <th className="py-2.5 px-4">Discount</th>
                  <th className="py-2.5 px-4">Badge / Promo Tag</th>
                  <th className="py-2.5 px-4">Target Product</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e2d9]">
                {breaks.map((qb) => (
                  <tr key={qb.id} className="hover:bg-[#fafaf7] transition-colors">
                    <td className="py-3 px-4 font-bold text-[#111111]">
                      Buy {qb.min_quantity}+ items
                    </td>
                    <td className="py-3 px-4 font-semibold text-neutral-900">
                      {qb.discount_percentage}% off
                    </td>
                    <td className="py-3 px-4">
                      {qb.badge_label ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-[#e9e9e0] text-neutral-900 border border-[#d6d6cb]">
                          {qb.badge_label}
                        </span>
                      ) : (
                        <span className="text-[#888880] italic">None</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[#333330]">
                      {qb.product?.name || "All Catalog Products (Global)"}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        onClick={() => handleToggle(qb)}
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold transition-colors ${
                          qb.is_active
                            ? "bg-[#e9e9e0] text-neutral-900 border border-[#d6d6cb]"
                            : "bg-gray-100 text-gray-600 border border-gray-200"
                        }`}
                      >
                        {qb.is_active ? "Active" : "Paused"}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleDelete(qb.id)}
                        className="text-[#888880] hover:text-red-700 transition-colors p-1"
                        title="Delete volume tier"
                      >
                        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#d8d8cc] bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#e2e2d9] pb-3">
              <h3 className="text-sm font-bold text-[#111111]">Create Volume Tier</h3>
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
                <label className="block font-semibold text-[#111111] mb-1">Target Product</label>
                <select
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  className="w-full rounded-lg border border-[#d8d8cc] px-3 py-2 text-xs focus:border-neutral-900 outline-none bg-white"
                >
                  <option value="">All Catalog Products (Global)</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#111111] mb-1">Min Quantity</label>
                  <input
                    type="number"
                    min="2"
                    required
                    value={minQuantity}
                    onChange={(e) => setMinQuantity(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#d8d8cc] px-3 py-2 text-xs focus:border-neutral-900 outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#111111] mb-1">Discount %</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    required
                    value={discountPercentage}
                    onChange={(e) => setDiscountPercentage(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#d8d8cc] px-3 py-2 text-xs focus:border-neutral-900 outline-none font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#111111] mb-1">Callout Badge (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Most Popular or Best Value"
                  value={badgeLabel}
                  onChange={(e) => setBadgeLabel(e.target.value)}
                  className="w-full rounded-lg border border-[#d8d8cc] px-3 py-2 text-xs focus:border-neutral-900 outline-none"
                />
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
                  {loading ? "Saving..." : "Save Tier"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
