"use client";

import { useState } from "react";
import { Plus, Tag, X } from "lucide-react";
import { CURRENCY_SYMBOL } from "@/lib/constants";
import { createCoupon, toggleCouponActive, deleteCoupon } from "./actions";
import { useRouter } from "next/navigation";
import type { Coupon, CouponDiscountType } from "@/lib/types";
import { confirmDialog } from "@/components/ui/feedback";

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
    const ok = await confirmDialog({
      title: "Delete coupon",
      message: "Are you sure you want to delete this coupon?",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    await deleteCoupon(id);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#000000]">Discount codes &amp; coupons</h1>
          <p className="text-xs text-black mt-0.5">
            Create promotional codes, flash sales, and customer percentage discounts.
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="h-9 inline-flex items-center gap-1.5 rounded-lg bg-black text-white px-4 text-xs font-medium text-white hover:bg-neutral-800 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
          <span>Create coupon</span>
        </button>
      </div>

      {/* Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/50 p-4"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-[#E5E5E5] bg-white p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
              <h3 className="text-sm font-semibold text-[#000000]">Create new discount code</h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close modal"
                className="p-1 rounded-md text-black hover:text-[#000000] hover:bg-white transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4 text-xs">
              {error && (
                <div className="rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] p-2.5 text-[#7f1d1d]">
                  {error}
                </div>
              )}

              <div>
                <label className="font-medium text-[#000000] block mb-1.5">Coupon code</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. WELCOME10, FLAT500"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  className="w-full h-9 rounded-lg border border-[#E5E5E5] bg-white px-3 text-xs font-mono text-[#000000] placeholder:text-[#A3A3A3] focus:outline-none focus:border-black focus:ring-2 focus:ring-[#000000]/15"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-[#000000] block mb-1.5">Discount type</label>
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as CouponDiscountType)}
                    className="w-full h-9 rounded-lg border border-[#E5E5E5] bg-white px-3 text-xs text-[#000000] focus:outline-none focus:border-black"
                  >
                    <option value="percentage">Percentage (% off)</option>
                    <option value="fixed">Fixed amount (PKR off)</option>
                  </select>
                </div>
                <div>
                  <label className="font-medium text-[#000000] block mb-1.5">
                    {discountType === "percentage" ? "Percentage value (%)" : "Fixed discount (PKR)"}
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={discountValue}
                    onChange={(e) => setDiscountValue(Number(e.target.value))}
                    className="w-full h-9 rounded-lg border border-[#E5E5E5] bg-white px-3 text-xs font-mono tabular-nums text-[#000000] focus:outline-none focus:border-black"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-[#000000] block mb-1.5">Min order amount (PKR)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0 = No minimum"
                    value={minOrderAmount}
                    onChange={(e) => setMinOrderAmount(Number(e.target.value))}
                    className="w-full h-9 rounded-lg border border-[#E5E5E5] bg-white px-3 text-xs font-mono tabular-nums text-[#000000] focus:outline-none focus:border-black"
                  />
                </div>
                <div>
                  <label className="font-medium text-[#000000] block mb-1.5">Total usage limit</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="Blank = Unlimited"
                    value={usageLimit}
                    onChange={(e) => setUsageLimit(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[#E5E5E5] bg-white px-3 text-xs font-mono tabular-nums text-[#000000] focus:outline-none focus:border-black"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E5E5E5]">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="h-8 px-3 rounded-lg border border-[#E5E5E5] bg-white text-[#000000] font-medium hover:bg-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="h-8 rounded-lg bg-black text-white px-4 font-medium text-white hover:bg-neutral-800 disabled:opacity-50 transition-colors"
                >
                  {loading ? "Saving..." : "Save coupon"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Coupons table */}
      <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-hidden">
        {coupons.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto w-11 h-11 rounded-lg bg-white border border-[#E5E5E5] flex items-center justify-center text-black mb-3">
              <Tag className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h2 className="text-sm font-semibold text-[#000000]">No coupons created yet</h2>
            <p className="text-xs text-black max-w-sm mx-auto mt-1.5 leading-relaxed">
              Create your first promotional code like WELCOME10 to offer discounts to your store customers.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA] text-black font-medium">
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Discount</th>
                  <th className="py-3 px-4">Min order</th>
                  <th className="py-3 px-4">Usage</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E5]">
                {coupons.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FAFAFA]/70 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-medium text-[#000000]">
                      <span className="rounded-md bg-white border border-[#E5E5E5] px-2 py-0.5">{c.code}</span>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[#000000] tabular-nums">
                      {c.discount_type === "percentage"
                        ? `${c.discount_value}% off`
                        : `${CURRENCY_SYMBOL} ${Number(c.discount_value).toLocaleString("en-US")} off`}
                    </td>
                    <td className="py-3.5 px-4 text-black tabular-nums">
                      {c.min_order_amount > 0 ? `${CURRENCY_SYMBOL} ${Number(c.min_order_amount).toLocaleString("en-US")}` : "No minimum"}
                    </td>
                    <td className="py-3.5 px-4 text-black font-mono tabular-nums">
                      {c.times_used} {c.usage_limit ? `/ ${c.usage_limit}` : "used"}
                    </td>
                    <td className="py-3.5 px-4">
                      {c.is_active ? (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-[#F5F5F5] border border-[#E5E5E5] px-2 py-0.5 text-[11px] font-medium text-black">
                          <span className="w-1.5 h-1.5 rounded-full bg-black text-white" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-[#F5F5F5] border border-[#E5E5E5] px-2 py-0.5 text-[11px] font-medium text-black">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#737373]" />
                          Disabled
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-3 whitespace-nowrap">
                      <button
                        onClick={() => handleToggle(c)}
                        className="text-xs font-medium text-black hover:text-[#000000] transition-colors"
                      >
                        {c.is_active ? "Disable" : "Enable"}
                      </button>
                      <button
                        onClick={() => handleDelete(c.id)}
                        className="text-xs font-medium text-[#7f1d1d] hover:underline"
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
