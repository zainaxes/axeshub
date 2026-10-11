"use client";

import { useState } from "react";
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
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Discount Codes & Coupons</h1>
          <p className="text-sm text-muted-foreground">
            Create promotional codes, flash sales, and customer percentage discounts.
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors shadow-sm"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          <span>Create Coupon</span>
        </button>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-base font-bold text-foreground">Create New Discount Code</h3>
              <button onClick={() => setShowModal(false)} className="text-muted-foreground hover:text-foreground">
                ✕
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4 text-xs">
              {error && (
                <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-2.5 text-destructive">
                  {error}
                </div>
              )}

              <div>
                <label className="font-semibold block mb-1">Coupon Code *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. WELCOME10, FLAT500"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs font-mono uppercase focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Discount Type</label>
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as CouponDiscountType)}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs focus:outline-none"
                  >
                    <option value="percentage">Percentage (% Off)</option>
                    <option value="fixed">Fixed Amount (Rs. Off)</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">
                    {discountType === "percentage" ? "Percentage Value (%)" : "Fixed Discount (PKR)"}
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={discountValue}
                    onChange={(e) => setDiscountValue(Number(e.target.value))}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Min Order Amount (PKR)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0 = No minimum"
                    value={minOrderAmount}
                    onChange={(e) => setMinOrderAmount(Number(e.target.value))}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Total Usage Limit</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="Blank = Unlimited"
                    value={usageLimit}
                    onChange={(e) => setUsageLimit(e.target.value)}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-3 py-1.5 rounded-md text-muted-foreground hover:text-foreground"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-md bg-primary px-4 py-1.5 font-bold text-primary-foreground hover:bg-primary/90 transition-colors"
                >
                  {loading ? "Saving..." : "Save Coupon"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Coupons Table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        {coupons.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto w-12 h-12 rounded-lg bg-muted flex items-center justify-center text-muted-foreground mb-3">
              <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                <circle cx="7.5" cy="7.5" r="1.5" />
              </svg>
            </div>
            <h3 className="text-base font-semibold text-foreground">No coupons created yet</h3>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1">
              Create your first promotional code like WELCOME10 to offer discounts to your store customers.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold uppercase tracking-wider">
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Discount</th>
                  <th className="py-3 px-4">Min Order</th>
                  <th className="py-3 px-4">Usage</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {coupons.map((c) => (
                  <tr key={c.id} className="hover:bg-muted/30 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-foreground">
                      <span className="rounded bg-muted px-2 py-1">{c.code}</span>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-foreground">
                      {c.discount_type === "percentage"
                        ? `${c.discount_value}% OFF`
                        : `${CURRENCY_SYMBOL} ${Number(c.discount_value).toLocaleString()} OFF`}
                    </td>
                    <td className="py-3.5 px-4 text-muted-foreground">
                      {c.min_order_amount > 0 ? `${CURRENCY_SYMBOL} ${Number(c.min_order_amount).toLocaleString()}` : "No Min"}
                    </td>
                    <td className="py-3.5 px-4 text-muted-foreground">
                      {c.times_used} {c.usage_limit ? `/ ${c.usage_limit}` : "used"}
                    </td>
                    <td className="py-3.5 px-4">
                      {c.is_active ? (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-[#e9e9e0] border border-[#d6d6cb] px-2 py-0.5 text-[11px] font-semibold text-neutral-900">
                          <span className="w-1.5 h-1.5 rounded-full bg-neutral-900" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-zinc-500/10 px-2 py-0.5 text-[11px] font-semibold text-zinc-400">
                          <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
                          Disabled
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        onClick={() => handleToggle(c)}
                        className="text-[11px] text-muted-foreground hover:text-foreground hover:underline"
                      >
                        {c.is_active ? "Disable" : "Enable"}
                      </button>
                      <button
                        onClick={() => handleDelete(c.id)}
                        className="text-[11px] text-destructive hover:underline"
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
