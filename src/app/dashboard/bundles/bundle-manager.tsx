"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Layers, Plus, Trash2, X } from "lucide-react";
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
          <h1 className="text-xl font-semibold tracking-tight text-[#1a1917]">Quantity breaks &amp; volume discounts</h1>
          <p className="text-xs text-[#5c5952] mt-0.5">
            Incentivize multi-item purchases (e.g. Buy 2 save 10%, Buy 3 save 20%) applied automatically to customer carts.
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="h-9 inline-flex items-center gap-1.5 rounded-lg bg-[#1a1917] px-4 text-xs font-medium text-[#fdfcf9] hover:bg-[#2c2a27] transition-colors"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
          <span>Add volume tier</span>
        </button>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] overflow-hidden">
        {breaks.length === 0 ? (
          <div className="p-10 text-center">
            <div className="w-11 h-11 mx-auto rounded-lg bg-[#efeee8] border border-[#e4e2da] flex items-center justify-center text-[#5c5952] mb-3">
              <Layers className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h2 className="text-sm font-semibold text-[#1a1917]">No quantity breaks configured</h2>
            <p className="text-xs text-[#5c5952] mt-1.5 max-w-sm mx-auto leading-relaxed">
              Configure volume breaks to apply automatic discounts when customers purchase multiple quantities.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#e4e2da] bg-[#f7f6f2] text-[#5c5952] font-medium">
                  <th className="py-3 px-4">Min quantity</th>
                  <th className="py-3 px-4">Discount</th>
                  <th className="py-3 px-4">Badge / Promo tag</th>
                  <th className="py-3 px-4">Target product</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e4e2da]">
                {breaks.map((qb) => (
                  <tr key={qb.id} className="hover:bg-[#f7f6f2]/70 transition-colors">
                    <td className="py-3.5 px-4 font-medium text-[#1a1917] tabular-nums">
                      Buy {qb.min_quantity}+ items
                    </td>
                    <td className="py-3.5 px-4 font-mono font-medium text-[#1a1917] tabular-nums">
                      {qb.discount_percentage}% off
                    </td>
                    <td className="py-3.5 px-4">
                      {qb.badge_label ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#efeee8] text-[#1a1917] border border-[#e4e2da]">
                          {qb.badge_label}
                        </span>
                      ) : (
                        <span className="text-[#68645b]">None</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-[#5c5952]">
                      {qb.product?.name || "All catalog products (Global)"}
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        onClick={() => handleToggle(qb)}
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors ${
                          qb.is_active
                            ? "bg-[#f0f7f2] text-[#166534] border-[#cfe5d5]"
                            : "bg-[#efeee8] text-[#5c5952] border-[#e4e2da]"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            qb.is_active ? "bg-[#15803d]" : "bg-[#68645b]"
                          }`}
                        />
                        {qb.is_active ? "Active" : "Paused"}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleDelete(qb.id)}
                        className="text-[#68645b] hover:text-[#991b1b] hover:bg-[#fef2f2] transition-colors p-1.5 rounded-md"
                        title="Delete volume tier"
                        aria-label="Delete volume tier"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#161513]/50 p-4"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#e4e2da] pb-3">
              <h3 className="text-sm font-semibold text-[#1a1917]">Create volume tier</h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close modal"
                className="text-[#5c5952] hover:text-[#1a1917] p-1 rounded-md hover:bg-[#efeee8] transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4 text-xs">
              {error && (
                <div className="rounded-lg bg-[#fef2f2] border border-[#fecaca] p-2.5 text-[#991b1b]">
                  {error}
                </div>
              )}

              <div>
                <label className="block font-medium text-[#1a1917] mb-1.5">Target product</label>
                <select
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[#dcd9cf] px-3 text-xs text-[#1a1917] focus:border-[#1a1917] outline-none bg-[#fdfcf9]"
                >
                  <option value="">All catalog products (Global)</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#1a1917] mb-1.5">Min quantity</label>
                  <input
                    type="number"
                    min="2"
                    required
                    value={minQuantity}
                    onChange={(e) => setMinQuantity(Number(e.target.value))}
                    className="w-full h-9 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] px-3 text-xs text-[#1a1917] focus:border-[#1a1917] outline-none font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label className="block font-medium text-[#1a1917] mb-1.5">Discount %</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    required
                    value={discountPercentage}
                    onChange={(e) => setDiscountPercentage(Number(e.target.value))}
                    className="w-full h-9 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] px-3 text-xs text-[#1a1917] focus:border-[#1a1917] outline-none font-mono tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#1a1917] mb-1.5">Callout badge (optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Most popular or Best value"
                  value={badgeLabel}
                  onChange={(e) => setBadgeLabel(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] px-3 text-xs text-[#1a1917] placeholder:text-[#68645b] focus:border-[#1a1917] outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#e4e2da] pt-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="h-8 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] px-3 text-xs font-medium text-[#1a1917] hover:bg-[#efeee8] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="h-8 rounded-lg bg-[#1a1917] px-4 text-xs font-medium text-[#fdfcf9] hover:bg-[#2c2a27] disabled:opacity-50 transition-colors"
                >
                  {loading ? "Saving..." : "Save tier"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
