"use client";

import React, { useState } from "react";
import Link from "next/link";
import { DiscountTypeModal } from "./discount-type-modal";
import { toggleDiscountActive, deleteDiscount } from "../actions";
import type { Discount } from "@/lib/types";

interface DiscountsClientProps {
  discounts: Discount[];
}

export function DiscountsClient({ discounts: initialDiscounts }: DiscountsClientProps) {
  const [discounts, setDiscounts] = useState<Discount[]>(initialDiscounts);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "EXPIRED">("ALL");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleToggle = async (id: string, currentStatus: boolean) => {
    setDiscounts((prev) =>
      prev.map((d) => (d.id === id ? { ...d, is_active: !currentStatus } : d))
    );
    await toggleDiscountActive(id, currentStatus);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this discount?")) return;
    setDiscounts((prev) => prev.filter((d) => d.id !== id));
    await deleteDiscount(id);
  };

  const filteredDiscounts = discounts.filter((d) => {
    const matchesSearch =
      (d.code?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false) ||
      d.title.toLowerCase().includes(searchQuery.toLowerCase());

    const isExpired = d.ends_at && new Date(d.ends_at) < new Date();
    if (statusFilter === "ACTIVE") return matchesSearch && d.is_active && !isExpired;
    if (statusFilter === "EXPIRED") return matchesSearch && isExpired;
    return matchesSearch;
  });

  const getFormatType = (type: string) => {
    switch (type) {
      case "amount_off_product":
        return "Amount off product";
      case "buy_x_get_y":
        return "Buy X get Y";
      case "amount_off_order":
        return "Amount off order";
      case "free_shipping":
        return "Free shipping";
      default:
        return type;
    }
  };

  return (
    <div>
      {/* Discount Type Modal */}
      <DiscountTypeModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />

      {/* Top Header matching Screenshot (148) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-neutral-100 text-neutral-800">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
              <circle cx="7.5" cy="7.5" r="1.5" />
            </svg>
          </div>
          <div>
            <h1 className="text-xl font-bold text-neutral-900 tracking-tight">Discounts</h1>
            <p className="text-xs text-neutral-500 mt-0.5">
              Manage automatic discounts and promotional coupon codes
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            className="px-3 py-2 text-xs font-semibold text-neutral-700 bg-white border border-neutral-200 hover:bg-neutral-50 rounded-lg transition-colors shadow-2xs inline-flex items-center gap-1.5"
          >
            <svg className="w-3.5 h-3.5 text-neutral-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            Export
          </button>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="px-4 py-2 text-xs font-semibold text-white bg-neutral-900 hover:bg-neutral-800 rounded-lg transition-colors shadow-xs inline-flex items-center gap-1.5"
          >
            <span>+</span>
            Create discount
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {discounts.length === 0 ? (
        /* Empty State Matching Screenshot (148) */
        <div className="rounded-2xl border border-neutral-200/90 bg-[#fafaf8] p-12 text-center flex flex-col items-center justify-center my-6">
          <div className="w-24 h-24 mb-5 relative flex items-center justify-center">
            {/* Scissors cutting discount card illustration */}
            <div className="w-20 h-14 bg-amber-200/80 rounded-lg border-2 border-dashed border-amber-600 flex items-center justify-center shadow-xs">
              <span className="text-xs font-black text-amber-900 tracking-wider">% OFF</span>
            </div>
            <div className="absolute -top-1 -right-1 text-2xl filter drop-shadow">
              ✂️
            </div>
          </div>
          <h2 className="text-base font-bold text-neutral-900 mb-1.5">
            Manage discounts and promotions
          </h2>
          <p className="text-xs text-neutral-500 max-w-sm mb-6 leading-relaxed">
            Create discount codes and automatic discounts that apply at checkout. You can also use discounts with customer loyalty programs.
          </p>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="px-5 py-2.5 text-xs font-bold text-white bg-neutral-900 hover:bg-neutral-800 rounded-xl transition-all shadow-md inline-flex items-center gap-2"
          >
            Create discount
          </button>
        </div>
      ) : (
        /* Populated Table View */
        <div className="rounded-2xl border border-neutral-200/90 bg-white shadow-2xs overflow-hidden">
          {/* Search & Tabs */}
          <div className="p-4 border-b border-neutral-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStatusFilter("ALL")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  statusFilter === "ALL"
                    ? "bg-neutral-900 text-white shadow-2xs"
                    : "text-neutral-600 hover:bg-neutral-100"
                }`}
              >
                All ({discounts.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("ACTIVE")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  statusFilter === "ACTIVE"
                    ? "bg-neutral-900 text-white shadow-2xs"
                    : "text-neutral-600 hover:bg-neutral-100"
                }`}
              >
                Active
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("EXPIRED")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  statusFilter === "EXPIRED"
                    ? "bg-neutral-900 text-white shadow-2xs"
                    : "text-neutral-600 hover:bg-neutral-100"
                }`}
              >
                Expired
              </button>
            </div>

            <div className="relative w-full sm:w-64">
              <span className="absolute left-3 top-2.5 text-neutral-400 text-xs">🔍</span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter discounts..."
                className="w-full h-8 pl-8 pr-3 text-xs bg-neutral-50 border border-neutral-300 rounded-lg outline-none focus:bg-white focus:border-neutral-900 transition-all"
              />
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-neutral-50/80 text-neutral-500 font-medium border-b border-neutral-200/70">
                <tr>
                  <th className="py-3 px-4">Title / Code</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Used</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredDiscounts.map((discount) => {
                  const isExpired = discount.ends_at && new Date(discount.ends_at) < new Date();
                  return (
                    <tr key={discount.id} className="hover:bg-neutral-50/80 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-neutral-900 flex items-center gap-2">
                          <span>{discount.title}</span>
                          {discount.code && (
                            <button
                              type="button"
                              onClick={() => handleCopy(discount.code!)}
                              title="Copy code"
                              className="px-1.5 py-0.5 rounded bg-neutral-100 hover:bg-neutral-200 font-mono text-[11px] text-neutral-700 transition-colors"
                            >
                              {copiedCode === discount.code ? "✓ Copied" : discount.code}
                            </button>
                          )}
                        </div>
                        <div className="text-[11px] text-neutral-500 mt-0.5">
                          {discount.value_type === "percentage" 
                            ? `${discount.value}% off` 
                            : discount.value_type === "fixed_amount" 
                            ? `Rs ${discount.value} off` 
                            : "Free shipping"}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        {isExpired ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-neutral-100 text-neutral-600">
                            Expired
                          </span>
                        ) : discount.is_active ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                            Disabled
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-neutral-600">
                        {getFormatType(discount.discount_type)}
                      </td>
                      <td className="py-3.5 px-4 capitalize text-neutral-600">
                        {discount.method}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-neutral-900">
                        {discount.total_usage_count}
                        {discount.usage_limit_total ? ` / ${discount.usage_limit_total}` : ""}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggle(discount.id, discount.is_active)}
                            title={discount.is_active ? "Disable" : "Enable"}
                            className="p-1 rounded text-neutral-500 hover:text-neutral-900"
                          >
                            {discount.is_active ? "⏸" : "▶"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(discount.id)}
                            title="Delete"
                            className="p-1 rounded text-red-500 hover:text-red-700"
                          >
                            🗑
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
