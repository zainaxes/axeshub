"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Layers, Plus, Trash2, X } from "lucide-react";
import { createQuantityBreak, toggleQuantityBreak, deleteQuantityBreak } from "./actions";
import type { QuantityBreak } from "@/lib/types";
import { confirmDialog } from "@/components/ui/feedback";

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
    const ok = await confirmDialog({
      title: "Delete volume discount",
      message: "Are you sure you want to delete this volume discount?",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    await deleteQuantityBreak(id);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#000000]">Quantity breaks &amp; volume discounts</h1>
          <p className="text-xs text-[#1f1c24] mt-0.5">
            Incentivize multi-item purchases (e.g. Buy 2 save 10%, Buy 3 save 20%) applied automatically to customer carts.
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="h-9 inline-flex items-center gap-1.5 rounded-lg bg-[#1e3f20] px-4 text-xs font-medium text-[#e1dde7] hover:bg-[#142c16] transition-colors"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
          <span>Add volume tier</span>
        </button>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] overflow-hidden">
        {breaks.length === 0 ? (
          <div className="p-10 text-center">
            <div className="w-11 h-11 mx-auto rounded-lg bg-[#bbb4c4] border border-[#a59cb0] flex items-center justify-center text-[#1f1c24] mb-3">
              <Layers className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h2 className="text-sm font-semibold text-[#000000]">No quantity breaks configured</h2>
            <p className="text-xs text-[#1f1c24] mt-1.5 max-w-sm mx-auto leading-relaxed">
              Configure volume breaks to apply automatic discounts when customers purchase multiple quantities.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#a59cb0] bg-[#c8c2cf] text-[#1f1c24] font-medium">
                  <th className="py-3 px-4">Min quantity</th>
                  <th className="py-3 px-4">Discount</th>
                  <th className="py-3 px-4">Badge / Promo tag</th>
                  <th className="py-3 px-4">Target product</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#a59cb0]">
                {breaks.map((qb) => (
                  <tr key={qb.id} className="hover:bg-[#c8c2cf]/70 transition-colors">
                    <td className="py-3.5 px-4 font-medium text-[#000000] tabular-nums">
                      Buy {qb.min_quantity}+ items
                    </td>
                    <td className="py-3.5 px-4 font-mono font-medium text-[#000000] tabular-nums">
                      {qb.discount_percentage}% off
                    </td>
                    <td className="py-3.5 px-4">
                      {qb.badge_label ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#bbb4c4] text-[#000000] border border-[#a59cb0]">
                          {qb.badge_label}
                        </span>
                      ) : (
                        <span className="text-[#3d3745]">None</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-[#1f1c24]">
                      {qb.product?.name || "All catalog products (Global)"}
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        onClick={() => handleToggle(qb)}
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors ${
                          qb.is_active
                            ? "bg-[#c1d3c1] text-[#1e3f20] border-[#87a987]"
                            : "bg-[#bbb4c4] text-[#1f1c24] border-[#a59cb0]"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            qb.is_active ? "bg-[#1e3f20]" : "bg-[#3d3745]"
                          }`}
                        />
                        {qb.is_active ? "Active" : "Paused"}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleDelete(qb.id)}
                        className="text-[#3d3745] hover:text-[#7f1d1d] hover:bg-[#dfc5cc] transition-colors p-1.5 rounded-md"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/50 p-4"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#a59cb0] pb-3">
              <h3 className="text-sm font-semibold text-[#000000]">Create volume tier</h3>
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
                <label className="block font-medium text-[#000000] mb-1.5">Target product</label>
                <select
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[#968da3] px-3 text-xs text-[#000000] focus:border-[#000000] outline-none bg-[#d6d1dc]"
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
                  <label className="block font-medium text-[#000000] mb-1.5">Min quantity</label>
                  <input
                    type="number"
                    min="2"
                    required
                    value={minQuantity}
                    onChange={(e) => setMinQuantity(Number(e.target.value))}
                    className="w-full h-9 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3 text-xs text-[#000000] focus:border-[#000000] outline-none font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label className="block font-medium text-[#000000] mb-1.5">Discount %</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    required
                    value={discountPercentage}
                    onChange={(e) => setDiscountPercentage(Number(e.target.value))}
                    className="w-full h-9 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3 text-xs text-[#000000] focus:border-[#000000] outline-none font-mono tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#000000] mb-1.5">Callout badge (optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Most popular or Best value"
                  value={badgeLabel}
                  onChange={(e) => setBadgeLabel(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3 text-xs text-[#000000] placeholder:text-[#3d3745] focus:border-[#000000] outline-none"
                />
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
