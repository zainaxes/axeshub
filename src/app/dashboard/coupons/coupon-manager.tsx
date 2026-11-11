"use client";

import { useState } from "react";
import { Plus, Tag, X } from "lucide-react";
import { CURRENCY_SYMBOL } from "@/lib/constants";
import { createCoupon, toggleCouponActive, deleteCoupon } from "./actions";
import { useRouter } from "next/navigation";
import type { Coupon, CouponDiscountType } from "@/lib/types";

interface CouponManagerProps {
  coupons: Coupon[];
}

export function CouponManager({ coupons }: CouponManagerProps) {
  const router = useRouter();
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<CouponDiscountType>("percentage");
  const [discountValue, setDiscountValue] = useState<number>(10);
  const [minOrderAmount, setMinOrderAmount] = useState<number>(0);
  const [usageLimit, setUsageLimit] = useState<string>("");

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) {
      setError("Please enter a coupon code");
      return;
    }
    setLoading(true);
    setError(null);

    const res = await createCoupon({
      code,
      discountType,
      discountValue: Number(discountValue),
      minOrderAmount: Number(minOrderAmount) || 0,
      usageLimit: usageLimit ? parseInt(usageLimit, 10) : null,
    });

    setLoading(false);
    if (res.success) {
      setShowModal(false);
      setCode("");
      setUsageLimit("");
      router.refresh();
    } else {
      setError(res.error || "Failed to create coupon");
    }
  }

  async function handleToggle(coupon: Coupon) {
    await toggleCouponActive(coupon.id, coupon.is_active);
    router.refresh();
  }

  async function handleDelete(id: string) {
    if (!confirm("Are you sure you want to delete this coupon?")) return;
    await deleteCoupon(id);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#1a1917]">Discount codes &amp; coupons</h1>
          <p className="text-xs text-[#5c5952] mt-0.5">
            Create promotional codes, flash sales, and customer percentage discounts.
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="h-9 inline-flex items-center gap-1.5 rounded-lg bg-[#1a1917] px-4 text-xs font-medium text-[#fdfcf9] hover:bg-[#2c2a27] transition-colors"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
          <span>Create coupon</span>
        </button>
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
              <h3 className="text-sm font-semibold text-[#1a1917]">Create new discount code</h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close modal"
                className="p-1 rounded-md text-[#5c5952] hover:text-[#1a1917] hover:bg-[#efeee8] transition-colors"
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
                <label className="font-medium text-[#1a1917] block mb-1.5">Coupon code</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. WELCOME10, FLAT500"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  className="w-full h-9 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] px-3 text-xs font-mono text-[#1a1917] placeholder:text-[#68645b] focus:outline-none focus:border-[#1a1917] focus:ring-2 focus:ring-[#1a1917]/15"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-[#1a1917] block mb-1.5">Discount type</label>
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as CouponDiscountType)}
                    className="w-full h-9 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] px-3 text-xs text-[#1a1917] focus:outline-none focus:border-[#1a1917]"
                  >
                    <option value="percentage">Percentage (% off)</option>
                    <option value="fixed">Fixed amount (PKR off)</option>
                  </select>
                </div>
                <div>
                  <label className="font-medium text-[#1a1917] block mb-1.5">
                    {discountType === "percentage" ? "Percentage value (%)" : "Fixed discount (PKR)"}
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={discountValue}
                    onChange={(e) => setDiscountValue(Number(e.target.value))}
                    className="w-full h-9 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] px-3 text-xs font-mono tabular-nums text-[#1a1917] focus:outline-none focus:border-[#1a1917]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-[#1a1917] block mb-1.5">Min order amount (PKR)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0 = No minimum"
                    value={minOrderAmount}
                    onChange={(e) => setMinOrderAmount(Number(e.target.value))}
                    className="w-full h-9 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] px-3 text-xs font-mono tabular-nums text-[#1a1917] focus:outline-none focus:border-[#1a1917]"
                  />
                </div>
                <div>
                  <label className="font-medium text-[#1a1917] block mb-1.5">Total usage limit</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="Blank = Unlimited"
                    value={usageLimit}
                    onChange={(e) => setUsageLimit(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] px-3 text-xs font-mono tabular-nums text-[#1a1917] focus:outline-none focus:border-[#1a1917]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#e4e2da]">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="h-8 px-3 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] font-medium hover:bg-[#efeee8] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="h-8 rounded-lg bg-[#1a1917] px-4 font-medium text-[#fdfcf9] hover:bg-[#2c2a27] disabled:opacity-50 transition-colors"
                >
                  {loading ? "Saving..." : "Save coupon"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Coupons table */}
      <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] overflow-hidden">
        {coupons.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto w-11 h-11 rounded-lg bg-[#efeee8] border border-[#e4e2da] flex items-center justify-center text-[#5c5952] mb-3">
              <Tag className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h2 className="text-sm font-semibold text-[#1a1917]">No coupons created yet</h2>
            <p className="text-xs text-[#5c5952] max-w-sm mx-auto mt-1.5 leading-relaxed">
              Create your first promotional code like WELCOME10 to offer discounts to your store customers.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#e4e2da] bg-[#f7f6f2] text-[#5c5952] font-medium">
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Discount</th>
                  <th className="py-3 px-4">Min order</th>
                  <th className="py-3 px-4">Usage</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e4e2da]">
                {coupons.map((c) => (
                  <tr key={c.id} className="hover:bg-[#f7f6f2]/70 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-medium text-[#1a1917]">
                      <span className="rounded-md bg-[#efeee8] border border-[#e4e2da] px-2 py-0.5">{c.code}</span>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[#1a1917] tabular-nums">
                      {c.discount_type === "percentage"
                        ? `${c.discount_value}% off`
                        : `${CURRENCY_SYMBOL} ${Number(c.discount_value).toLocaleString("en-US")} off`}
                    </td>
                    <td className="py-3.5 px-4 text-[#5c5952] tabular-nums">
                      {c.min_order_amount > 0 ? `${CURRENCY_SYMBOL} ${Number(c.min_order_amount).toLocaleString("en-US")}` : "No minimum"}
                    </td>
                    <td className="py-3.5 px-4 text-[#5c5952] font-mono tabular-nums">
                      {c.times_used} {c.usage_limit ? `/ ${c.usage_limit}` : "used"}
                    </td>
                    <td className="py-3.5 px-4">
                      {c.is_active ? (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-[#f0f7f2] border border-[#cfe5d5] px-2 py-0.5 text-[11px] font-medium text-[#166534]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#15803d]" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-[#efeee8] border border-[#e4e2da] px-2 py-0.5 text-[11px] font-medium text-[#5c5952]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#68645b]" />
                          Disabled
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-3 whitespace-nowrap">
                      <button
                        onClick={() => handleToggle(c)}
                        className="text-xs font-medium text-[#5c5952] hover:text-[#1a1917] transition-colors"
                      >
                        {c.is_active ? "Disable" : "Enable"}
                      </button>
                      <button
                        onClick={() => handleDelete(c.id)}
                        className="text-xs font-medium text-[#991b1b] hover:underline"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
