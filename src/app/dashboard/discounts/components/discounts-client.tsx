"use client";

import React, { useState } from "react";
import { Check, Download, Pause, Play, Plus, Scissors, Search, Tag, Trash2 } from "lucide-react";
import { DiscountTypeModal } from "./discount-type-modal";
import { toggleDiscountActive, deleteDiscount } from "../actions";
import type { Discount } from "@/lib/types";
import { confirmDialog } from "@/components/ui/feedback";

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
    const ok = await confirmDialog({
      title: "Delete discount",
      message: "Are you sure you want to delete this discount?",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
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

  const handleExportCsv = () => {
    const headers = ["Title", "Code", "Type", "Active", "Usage", "Starts At", "Ends At"];
    const rows = filteredDiscounts.map((d) => [
      `"${(d.title || "").replace(/"/g, '""')}"`,
      `"${(d.code || "").replace(/"/g, '""')}"`,
      `"${getFormatType(d.discount_type)}"`,
      d.is_active ? "Yes" : "No",
      String(d.total_usage_count ?? 0),
      d.starts_at || "",
      d.ends_at || "",
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `axeshub-discounts-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Discount type modal */}
      <DiscountTypeModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />

      {/* Top header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#bbb4c4] border border-[#a59cb0] text-[#000000] flex items-center justify-center shrink-0">
            <Tag className="w-4 h-4" strokeWidth={1.5} />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-[#000000] tracking-tight">Discounts</h1>
            <p className="text-xs text-[#1f1c24] mt-0.5">
              Manage automatic discounts and promotional coupon codes
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredDiscounts.length === 0}
            className="h-9 px-3 text-xs font-medium text-[#000000] bg-[#d6d1dc] border border-[#968da3] hover:bg-[#bbb4c4] disabled:opacity-40 rounded-lg transition-colors inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-[#1f1c24]" strokeWidth={1.5} />
            Export
          </button>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="h-9 px-4 text-xs font-medium text-[#e1dde7] bg-[#1e3f20] hover:bg-[#142c16] rounded-lg transition-colors inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
            Create discount
          </button>
        </div>
      </div>

      {/* Main content area */}
      {discounts.length === 0 ? (
        <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-12 text-center flex flex-col items-center justify-center">
          <div className="w-16 h-12 mb-4 rounded-lg bg-[#bbb4c4] border border-dashed border-[#968da3] flex items-center justify-center relative">
            <span className="text-[11px] font-mono font-medium text-[#000000]">% OFF</span>
            <div className="w-6 h-6 rounded-md bg-[#1e3f20] text-[#e1dde7] flex items-center justify-center absolute -top-2 -right-2">
              <Scissors className="w-3.5 h-3.5" strokeWidth={1.5} />
            </div>
          </div>
          <h2 className="text-sm font-semibold text-[#000000] mb-1.5">
            Manage discounts and promotions
          </h2>
          <p className="text-xs text-[#1f1c24] max-w-sm mb-5 leading-relaxed">
            Create discount codes and automatic discounts that apply at checkout or pair with customer loyalty tiers.
          </p>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="h-9 px-4 text-xs font-medium text-[#e1dde7] bg-[#1e3f20] hover:bg-[#142c16] rounded-lg transition-colors inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
            Create discount
          </button>
        </div>
      ) : (
        /* Populated table view */
        <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] overflow-hidden">
          {/* Search & tabs */}
          <div className="p-4 border-b border-[#a59cb0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setStatusFilter("ALL")}
                className={`h-8 px-3 rounded-lg text-xs font-medium transition-colors tabular-nums ${
                  statusFilter === "ALL"
                    ? "bg-[#1e3f20] text-[#e1dde7]"
                    : "text-[#1f1c24] hover:text-[#000000] hover:bg-[#bbb4c4]"
                }`}
              >
                All ({discounts.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("ACTIVE")}
                className={`h-8 px-3 rounded-lg text-xs font-medium transition-colors ${
                  statusFilter === "ACTIVE"
                    ? "bg-[#1e3f20] text-[#e1dde7]"
                    : "text-[#1f1c24] hover:text-[#000000] hover:bg-[#bbb4c4]"
                }`}
              >
                Active
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("EXPIRED")}
                className={`h-8 px-3 rounded-lg text-xs font-medium transition-colors ${
                  statusFilter === "EXPIRED"
                    ? "bg-[#1e3f20] text-[#e1dde7]"
                    : "text-[#1f1c24] hover:text-[#000000] hover:bg-[#bbb4c4]"
                }`}
              >
                Expired
              </button>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#3d3745] absolute left-3 top-2.5 pointer-events-none" strokeWidth={1.5} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter discounts..."
                className="w-full h-8 pl-8 pr-3 text-xs bg-[#d6d1dc] text-[#000000] placeholder:text-[#3d3745] border border-[#968da3] rounded-lg outline-none focus:border-[#000000] focus:ring-2 focus:ring-[#000000]/15 transition-colors"
              />
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#c8c2cf] text-[#1f1c24] font-medium border-b border-[#a59cb0]">
                <tr>
                  <th className="py-3 px-4">Title / Code</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4 text-right">Used</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#a59cb0]">
                {filteredDiscounts.map((discount) => {
                  const isExpired = discount.ends_at && new Date(discount.ends_at) < new Date();
                  return (
                    <tr key={discount.id} className="hover:bg-[#c8c2cf]/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-[#000000] flex items-center gap-2">
                          <span>{discount.title}</span>
                          {discount.code && (
                            <button
                              type="button"
                              onClick={() => handleCopy(discount.code!)}
                              title="Copy code"
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#bbb4c4] border border-[#a59cb0] hover:bg-[#bbb4c4] font-mono text-[11px] text-[#000000] transition-colors"
                            >
                              {copiedCode === discount.code ? (
                                <>
                                  <Check className="w-3 h-3 text-[#1e3f20]" strokeWidth={1.5} />
                                  Copied
                                </>
                              ) : (
                                discount.code
                              )}
                            </button>
                          )}
                        </div>
                        <div className="text-[11px] text-[#1f1c24] mt-0.5 tabular-nums">
                          {discount.value_type === "percentage"
                            ? `${discount.value}% off`
                            : discount.value_type === "fixed_amount"
                            ? `PKR ${Number(discount.value).toLocaleString("en-US")} off`
                            : "Free shipping"}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        {isExpired ? (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#bbb4c4] border border-[#a59cb0] text-[#1f1c24]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#3d3745]" />
                            Expired
                          </span>
                        ) : discount.is_active ? (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#c1d3c1] text-[#1e3f20] border border-[#87a987]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#1e3f20]" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#c1d3c1] text-[#1e3f20] border border-[#87a987]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#87a987]" />
                            Disabled
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-[#1f1c24]">
                        {getFormatType(discount.discount_type)}
                      </td>
                      <td className="py-3.5 px-4 capitalize text-[#1f1c24]">
                        {discount.method}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-[#000000] tabular-nums">
                        {discount.total_usage_count}
                        {discount.usage_limit_total ? ` / ${discount.usage_limit_total}` : ""}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleToggle(discount.id, discount.is_active)}
                            title={discount.is_active ? "Disable" : "Enable"}
                            aria-label={discount.is_active ? "Disable discount" : "Enable discount"}
                            className="p-1.5 rounded-md text-[#1f1c24] hover:text-[#000000] hover:bg-[#bbb4c4] transition-colors"
                          >
                            {discount.is_active ? (
                              <Pause className="w-3.5 h-3.5" strokeWidth={1.5} />
                            ) : (
                              <Play className="w-3.5 h-3.5" strokeWidth={1.5} />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(discount.id)}
                            title="Delete"
                            aria-label="Delete discount"
                            className="p-1.5 rounded-md text-[#1f1c24] hover:text-[#000000] hover:bg-[#bbb4c4] transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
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
