"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createDiscount } from "../actions";
import type { 
  DiscountType, 
  DiscountMethod, 
  DiscountValueType, 
  DiscountAppliesTo, 
  DiscountEligibility, 
  DiscountMinimumRequirement 
} from "@/lib/types";

interface DiscountFormProps {
  discountType: DiscountType;
  currencySymbol?: string;
}

export function DiscountForm({
  discountType,
  currencySymbol = "Rs",
}: DiscountFormProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form State
  const [method, setMethod] = useState<DiscountMethod>("code");
  const [title, setTitle] = useState("");
  const [code, setCode] = useState("");
  const [valueType, setValueType] = useState<DiscountValueType>(
    discountType === "free_shipping" ? "free" : "percentage"
  );
  const [discountValue, setDiscountValue] = useState<number>(10);
  const [appliesTo, setAppliesTo] = useState<DiscountAppliesTo>(
    discountType === "amount_off_order" ? "all" : "specific_collections"
  );
  const [searchTarget, setSearchTarget] = useState("");

  // Buy X Get Y State
  const [bxyBuyQuantity, setBxyBuyQuantity] = useState<number>(1);
  const [bxyBuyType, setBxyBuyType] = useState<"quantity" | "amount">("quantity");
  const [bxyGetQuantity, setBxyGetQuantity] = useState<number>(1);
  const [bxyDiscountType, setBxyDiscountType] = useState<"percentage" | "amount" | "free">("percentage");
  const [bxyDiscountValue, setBxyDiscountValue] = useState<number>(50);
  const [bxyMaxUses, setBxyMaxUses] = useState<number | "">("");

  // Eligibility
  const [eligibility, setEligibility] = useState<DiscountEligibility>("all");

  // Minimum Requirements
  const [minReqType, setMinReqType] = useState<DiscountMinimumRequirement>("none");
  const [minReqValue, setMinReqValue] = useState<number>(0);

  // Usage Limits
  const [limitTotalUses, setLimitTotalUses] = useState(false);
  const [totalUsageLimit, setTotalUsageLimit] = useState<number>(100);
  const [limitPerCustomer, setLimitPerCustomer] = useState(false);

  // Combinations
  const [combineProduct, setCombineProduct] = useState(false);
  const [combineOrder, setCombineOrder] = useState(false);
  const [combineShipping, setCombineShipping] = useState(false);

  // Schedule
  const todayStr = new Date().toISOString().split("T")[0];
  const [startDate, setStartDate] = useState(todayStr);
  const [startTime, setStartTime] = useState("09:00");
  const [hasEndDate, setHasEndDate] = useState(false);
  const [endDate, setEndDate] = useState(todayStr);
  const [endTime, setEndTime] = useState("23:59");

  // Channels & Tags
  const [featureOnChannels, setFeatureOnChannels] = useState(true);
  const [tags, setTags] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState("");

  // Code generator
  const generateRandomCode = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let result = "";
    for (let i = 0; i < 8; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setCode(result);
  };

  const getTypeName = () => {
    switch (discountType) {
      case "amount_off_product":
        return "Amount off products";
      case "buy_x_get_y":
        return "Buy X get Y";
      case "amount_off_order":
        return "Amount off order";
      case "free_shipping":
        return "Free shipping";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const startsAtIso = new Date(`${startDate}T${startTime}`).toISOString();
      const endsAtIso = hasEndDate ? new Date(`${endDate}T${endTime}`).toISOString() : null;

      const res = await createDiscount({
        title: title || (method === "code" ? code : getTypeName()),
        code: method === "code" ? code : null,
        discountType,
        method,
        valueType,
        value: discountType === "free_shipping" ? 0 : discountValue,
        appliesTo,
        eligibility,
        minimumRequirementType: minReqType,
        minimumRequirementValue: minReqType === "none" ? 0 : minReqValue,
        usageLimitTotal: limitTotalUses ? totalUsageLimit : null,
        usageLimitPerCustomer: limitPerCustomer,
        combinations: {
          product_discounts: combineProduct,
          order_discounts: combineOrder,
          shipping_discounts: combineShipping,
        },
        startsAt: startsAtIso,
        endsAt: endsAtIso,
        salesChannelAccess: featureOnChannels ? ["online_store", "point_of_sale"] : ["online_store"],
        tags,
        buyXGetYConfig: discountType === "buy_x_get_y" ? {
          buysQuantity: bxyBuyQuantity,
          buysType: bxyBuyType,
          getsQuantity: bxyGetQuantity,
          discountValueType: bxyDiscountType === "amount" ? "fixed_amount" : (bxyDiscountType === "free" ? "free" : "percentage"),
          discountValue: bxyDiscountValue,
          maxUsesPerOrder: typeof bxyMaxUses === "number" ? bxyMaxUses : null,
        } : undefined,
      });

      if (!res.success) {
        setErrorMsg(res.error || "Failed to create discount");
        setIsSubmitting(false);
        return;
      }

      router.push("/dashboard/discounts");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "An unexpected error occurred");
      setIsSubmitting(false);
    }
  };

  const handleAddTag = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && newTagInput.trim()) {
      e.preventDefault();
      if (!tags.includes(newTagInput.trim())) {
        setTags([...tags, newTagInput.trim()]);
      }
      setNewTagInput("");
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((t) => t !== tagToRemove));
  };

  return (
    <form onSubmit={handleSubmit} className="relative pb-16">
      {/* Top Sticky Action Bar matching Screenshot (149, 150, 151, 152) */}
      <div className="sticky top-0 z-30 -mt-4 sm:-mt-6 md:-mt-8 -mx-4 sm:-mx-6 md:-mx-8 px-6 py-3 bg-[#1a1a1a] text-white flex items-center justify-between border-b border-black shadow-md mb-6">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          <span className="text-xs font-medium text-neutral-200">Unsaved discount</span>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/discounts"
            className="px-3.5 py-1.5 text-xs font-medium text-neutral-300 hover:text-white bg-neutral-800 hover:bg-neutral-700 rounded-lg transition-colors"
          >
            Discard
          </Link>
          <button
            type="submit"
            disabled={isSubmitting || (method === "code" && !code.trim())}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:pointer-events-none rounded-lg transition-colors shadow-xs"
          >
            {isSubmitting ? "Saving..." : "Save"}
          </button>
        </div>
      </div>

      {/* Breadcrumb Header */}
      <div className="flex items-center gap-2 text-xs text-neutral-500 mb-4">
        <Link href="/dashboard/discounts" className="hover:text-neutral-900 transition-colors flex items-center gap-1">
          <svg className="w-4 h-4 text-neutral-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
          </svg>
          Discounts
        </Link>
        <span>›</span>
        <h1 className="text-sm font-semibold text-neutral-900">Create discount</h1>
      </div>

      {errorMsg && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
          <svg className="w-4 h-4 text-red-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <circle cx="12" cy="12" r="10" strokeWidth="2" />
            <line x1="12" y1="8" x2="12" y2="12" strokeWidth="2" />
            <line x1="12" y1="16" x2="12.01" y2="16" strokeWidth="2" />
          </svg>
          {errorMsg}
        </div>
      )}

      {/* Main 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* LEFT COLUMN: Main Form Cards (8 cols) */}
        <div className="lg:col-span-8 flex flex-col gap-5">
          
          {/* Card 1: Method & Code / Title */}
          <div className="bg-white rounded-xl border border-neutral-200/90 p-5 shadow-2xs">
            <h2 className="text-sm font-semibold text-neutral-900 mb-3">{getTypeName()}</h2>
            
            <label className="block text-xs font-medium text-neutral-700 mb-1.5">Method</label>
            <div className="inline-flex rounded-lg bg-neutral-100 p-1 mb-4 border border-neutral-200/60">
              <button
                type="button"
                onClick={() => setMethod("code")}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                  method === "code" 
                    ? "bg-white text-neutral-900 shadow-2xs" 
                    : "text-neutral-600 hover:text-neutral-900"
                }`}
              >
                Discount code
              </button>
              <button
                type="button"
                onClick={() => setMethod("automatic")}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                  method === "automatic" 
                    ? "bg-white text-neutral-900 shadow-2xs" 
                    : "text-neutral-600 hover:text-neutral-900"
                }`}
              >
                Automatic discount
              </button>
            </div>

            {method === "code" ? (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-neutral-700">Discount code</label>
                  <button
                    type="button"
                    onClick={generateRandomCode}
                    className="text-xs font-medium text-blue-600 hover:text-blue-700 transition-colors"
                  >
                    Generate random code
                  </button>
                </div>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="e.g. SUMMER20"
                  required
                  className="w-full h-9 px-3 text-sm text-neutral-900 bg-white border border-neutral-300 rounded-lg focus:border-neutral-900 focus:ring-1 focus:ring-neutral-900 outline-none uppercase font-mono tracking-wider transition-all"
                />
                <p className="text-[11px] text-neutral-500 mt-1.5">
                  Customers must enter this code at checkout.
                </p>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Buy 2 Get 1 Free Promo"
                  required
                  className="w-full h-9 px-3 text-sm text-neutral-900 bg-white border border-neutral-300 rounded-lg focus:border-neutral-900 focus:ring-1 focus:ring-neutral-900 outline-none transition-all"
                />
                <p className="text-[11px] text-neutral-500 mt-1.5">
                  Customers will see this in their cart and at checkout.
                </p>
              </div>
            )}
          </div>

          {/* Card 2: Discount Value & Specific Rules */}
          {discountType === "buy_x_get_y" ? (
            <div className="bg-white rounded-xl border border-neutral-200/90 p-5 shadow-2xs space-y-5">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-3">Customer buys</h3>
                <div className="space-y-3">
                  <div className="flex gap-4 text-xs">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        checked={bxyBuyType === "quantity"}
                        onChange={() => setBxyBuyType("quantity")}
                        className="text-neutral-900 focus:ring-neutral-900"
                      />
                      <span>Minimum quantity of items</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        checked={bxyBuyType === "amount"}
                        onChange={() => setBxyBuyType("amount")}
                        className="text-neutral-900 focus:ring-neutral-900"
                      />
                      <span>Minimum purchase amount</span>
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1">
                        {bxyBuyType === "quantity" ? "Quantity" : `Amount (${currencySymbol})`}
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={bxyBuyQuantity}
                        onChange={(e) => setBxyBuyQuantity(Number(e.target.value))}
                        className="w-full h-9 px-3 text-sm border border-neutral-300 rounded-lg outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1">Any items from</label>
                      <select 
                        value={appliesTo}
                        onChange={(e) => setAppliesTo(e.target.value as DiscountAppliesTo)}
                        className="w-full h-9 px-3 text-sm border border-neutral-300 rounded-lg outline-none bg-white"
                      >
                        <option value="specific_products">Specific products</option>
                        <option value="specific_collections">Specific collections</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-neutral-100">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-1">Customer gets</h3>
                <p className="text-xs text-neutral-500 mb-3">Customers must add the quantity of items specified below to their cart.</p>
                
                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">Quantity</label>
                    <input
                      type="number"
                      min="1"
                      value={bxyGetQuantity}
                      onChange={(e) => setBxyGetQuantity(Number(e.target.value))}
                      className="w-full h-9 px-3 text-sm border border-neutral-300 rounded-lg outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">Any items from</label>
                    <select 
                      value={appliesTo}
                      onChange={(e) => setAppliesTo(e.target.value as DiscountAppliesTo)}
                      className="w-full h-9 px-3 text-sm border border-neutral-300 rounded-lg outline-none bg-white"
                    >
                      <option value="specific_products">Specific products</option>
                      <option value="specific_collections">Specific collections</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-medium text-neutral-700">At a discounted value</label>
                  <div className="space-y-2 text-xs">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        checked={bxyDiscountType === "percentage"}
                        onChange={() => setBxyDiscountType("percentage")}
                        className="text-neutral-900"
                      />
                      <span>Percentage %</span>
                    </label>
                    {bxyDiscountType === "percentage" && (
                      <div className="pl-6 w-32">
                        <input
                          type="number"
                          min="1"
                          max="100"
                          value={bxyDiscountValue}
                          onChange={(e) => setBxyDiscountValue(Number(e.target.value))}
                          className="w-full h-8 px-2 text-sm border border-neutral-300 rounded-lg outline-none"
                        />
                      </div>
                    )}
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        checked={bxyDiscountType === "amount"}
                        onChange={() => setBxyDiscountType("amount")}
                        className="text-neutral-900"
                      />
                      <span>Amount off each ({currencySymbol})</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        checked={bxyDiscountType === "free"}
                        onChange={() => setBxyDiscountType("free")}
                        className="text-neutral-900"
                      />
                      <span>Free</span>
                    </label>
                  </div>
                </div>

                <div className="pt-3">
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={typeof bxyMaxUses === "number"}
                      onChange={(e) => setBxyMaxUses(e.target.checked ? 1 : "")}
                      className="rounded text-neutral-900"
                    />
                    <span>Set a maximum number of uses per order</span>
                  </label>
                  {typeof bxyMaxUses === "number" && (
                    <div className="pl-6 pt-2 w-32">
                      <input
                        type="number"
                        min="1"
                        value={bxyMaxUses}
                        onChange={(e) => setBxyMaxUses(Number(e.target.value))}
                        className="w-full h-8 px-2 text-sm border border-neutral-300 rounded-lg outline-none"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : discountType === "free_shipping" ? (
            <div className="bg-white rounded-xl border border-neutral-200/90 p-5 shadow-2xs">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2">Countries</h3>
              <p className="text-xs text-neutral-600 mb-3">Applies to standard shipping rates for all customer destinations.</p>
              <div className="p-3 bg-neutral-50 rounded-lg border border-neutral-200/80 text-xs text-neutral-700 flex items-center gap-2">
                <svg className="w-4 h-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
                All countries and shipping zones enabled by default
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-neutral-200/90 p-5 shadow-2xs">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-3">Discount value</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">Value type</label>
                  <select
                    value={valueType}
                    onChange={(e) => setValueType(e.target.value as DiscountValueType)}
                    className="w-full h-9 px-3 text-sm border border-neutral-300 rounded-lg outline-none bg-white"
                  >
                    <option value="percentage">Percentage</option>
                    <option value="fixed_amount">Fixed amount ({currencySymbol})</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Value {valueType === "percentage" ? "(%)" : `(${currencySymbol})`}
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="1"
                      max={valueType === "percentage" ? "100" : undefined}
                      value={discountValue}
                      onChange={(e) => setDiscountValue(Number(e.target.value))}
                      className="w-full h-9 pl-3 pr-8 text-sm border border-neutral-300 rounded-lg outline-none"
                    />
                    <span className="absolute right-3 top-2 text-xs text-neutral-400">
                      {valueType === "percentage" ? "%" : currencySymbol}
                    </span>
                  </div>
                </div>
              </div>

              {discountType === "amount_off_product" && (
                <div className="pt-3 border-t border-neutral-100">
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">Applies to</label>
                  <select
                    value={appliesTo}
                    onChange={(e) => setAppliesTo(e.target.value as DiscountAppliesTo)}
                    className="w-full h-9 px-3 text-sm border border-neutral-300 rounded-lg outline-none bg-white mb-3"
                  >
                    <option value="specific_collections">Specific collections</option>
                    <option value="specific_products">Specific products</option>
                  </select>

                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <span className="absolute left-3 top-2.5 text-neutral-400">🔍</span>
                      <input
                        type="text"
                        value={searchTarget}
                        onChange={(e) => setSearchTarget(e.target.value)}
                        placeholder={appliesTo === "specific_collections" ? "Search collections" : "Search products"}
                        className="w-full h-9 pl-8 pr-3 text-xs border border-neutral-300 rounded-lg outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      className="px-3.5 h-9 bg-neutral-100 hover:bg-neutral-200/80 border border-neutral-300 rounded-lg text-xs font-medium text-neutral-700 transition-colors"
                    >
                      Browse
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Card 3: Eligibility */}
          <div className="bg-white rounded-xl border border-neutral-200/90 p-5 shadow-2xs">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-3">Eligibility</h3>
            <select
              value={eligibility}
              onChange={(e) => setEligibility(e.target.value as DiscountEligibility)}
              className="w-full h-9 px-3 text-sm border border-neutral-300 rounded-lg outline-none bg-white"
            >
              <option value="all">All customers</option>
              <option value="customer_segments">Specific customer segments</option>
              <option value="specific_customers">Specific customers</option>
            </select>
          </div>

          {/* Card 4: Minimum Purchase Requirements */}
          <div className="bg-white rounded-xl border border-neutral-200/90 p-5 shadow-2xs">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-3">Minimum purchase requirements</h3>
            <div className="space-y-3 text-xs">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="radio"
                  name="minReq"
                  checked={minReqType === "none"}
                  onChange={() => setMinReqType("none")}
                  className="text-neutral-900 focus:ring-neutral-900"
                />
                <span className="text-neutral-800">No minimum requirements</span>
              </label>

              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="radio"
                  name="minReq"
                  checked={minReqType === "min_amount"}
                  onChange={() => setMinReqType("min_amount")}
                  className="text-neutral-900 focus:ring-neutral-900"
                />
                <span className="text-neutral-800">Minimum purchase amount ({currencySymbol})</span>
              </label>
              {minReqType === "min_amount" && (
                <div className="pl-6 w-48">
                  <input
                    type="number"
                    min="1"
                    value={minReqValue}
                    onChange={(e) => setMinReqValue(Number(e.target.value))}
                    className="w-full h-8 px-2 text-xs border border-neutral-300 rounded-lg outline-none"
                  />
                </div>
              )}

              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="radio"
                  name="minReq"
                  checked={minReqType === "min_quantity"}
                  onChange={() => setMinReqType("min_quantity")}
                  className="text-neutral-900 focus:ring-neutral-900"
                />
                <span className="text-neutral-800">Minimum quantity of items</span>
              </label>
              {minReqType === "min_quantity" && (
                <div className="pl-6 w-48">
                  <input
                    type="number"
                    min="1"
                    value={minReqValue}
                    onChange={(e) => setMinReqValue(Number(e.target.value))}
                    className="w-full h-8 px-2 text-xs border border-neutral-300 rounded-lg outline-none"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Card 5: Maximum Discount Uses */}
          <div className="bg-white rounded-xl border border-neutral-200/90 p-5 shadow-2xs">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-3">Maximum discount uses</h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={limitTotalUses}
                    onChange={(e) => setLimitTotalUses(e.target.checked)}
                    className="rounded text-neutral-900"
                  />
                  <span className="text-neutral-800">Limit number of times this discount can be used in total</span>
                </label>
                {limitTotalUses && (
                  <div className="pl-6 pt-2 w-48">
                    <input
                      type="number"
                      min="1"
                      value={totalUsageLimit}
                      onChange={(e) => setTotalUsageLimit(Number(e.target.value))}
                      className="w-full h-8 px-2 text-xs border border-neutral-300 rounded-lg outline-none"
                    />
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={limitPerCustomer}
                  onChange={(e) => setLimitPerCustomer(e.target.checked)}
                  className="rounded text-neutral-900"
                />
                <span className="text-neutral-800">Limit to one use per customer</span>
              </label>
            </div>
          </div>

          {/* Card 6: Combinations */}
          <div className="bg-white rounded-xl border border-neutral-200/90 p-5 shadow-2xs">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Combinations</h3>
              <span className="text-neutral-400 text-xs">⊕</span>
            </div>
            <p className="text-xs text-neutral-500 mb-3">
              This discount won&apos;t combine with other product, order, or shipping discounts unless selected below.
            </p>
            <div className="space-y-2 text-xs">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={combineProduct}
                  onChange={(e) => setCombineProduct(e.target.checked)}
                  className="rounded text-neutral-900"
                />
                <span className="text-neutral-800">Product discounts</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={combineOrder}
                  onChange={(e) => setCombineOrder(e.target.checked)}
                  className="rounded text-neutral-900"
                />
                <span className="text-neutral-800">Order discounts</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={combineShipping}
                  onChange={(e) => setCombineShipping(e.target.checked)}
                  className="rounded text-neutral-900"
                />
                <span className="text-neutral-800">Shipping discounts</span>
              </label>
            </div>
          </div>

          {/* Card 7: Schedule */}
          <div className="bg-white rounded-xl border border-neutral-200/90 p-5 shadow-2xs">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-3">Schedule</h3>
            <div className="flex flex-wrap items-center gap-3 text-xs mb-3">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-8 px-2 border border-neutral-300 rounded-lg outline-none"
              />
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="h-8 px-2 border border-neutral-300 rounded-lg outline-none"
              />
              <span className="px-2 py-1 rounded bg-neutral-100 text-neutral-500 font-mono text-[10px]">
                GMT+5
              </span>
              {!hasEndDate && (
                <button
                  type="button"
                  onClick={() => setHasEndDate(true)}
                  className="text-xs font-medium text-blue-600 hover:text-blue-700 transition-colors"
                >
                  + Set end date
                </button>
              )}
            </div>

            {hasEndDate && (
              <div className="flex flex-wrap items-center gap-3 text-xs pt-3 border-t border-neutral-100">
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-8 px-2 border border-neutral-300 rounded-lg outline-none"
                />
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="h-8 px-2 border border-neutral-300 rounded-lg outline-none"
                />
                <button
                  type="button"
                  onClick={() => setHasEndDate(false)}
                  className="text-xs text-red-500 hover:text-red-600"
                >
                  Remove end date
                </button>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Summary & Metadata (4 cols) */}
        <div className="lg:col-span-4 flex flex-col gap-5 sticky top-20">
          
          {/* Summary Card */}
          <div className="bg-white rounded-xl border border-neutral-200/90 p-5 shadow-2xs">
            <div className="text-xs font-bold text-neutral-900 tracking-tight">
              {method === "code" ? (code.trim() ? code : "No discount code yet") : (title.trim() ? title : "Automatic discount")}
            </div>
            <div className="text-[11px] text-neutral-400 mt-0.5">
              {method === "code" ? "Code" : "Automatic"}
            </div>
          </div>

          {/* Type Card */}
          <div className="bg-white rounded-xl border border-neutral-200/90 p-5 shadow-2xs">
            <div className="text-xs text-neutral-500 font-medium mb-1">Type</div>
            <div className="text-sm font-semibold text-neutral-900 mb-1">{getTypeName()}</div>
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-700 text-[11px] font-medium">
              🏷️ Product discount
            </div>
          </div>

          {/* Details Card */}
          <div className="bg-white rounded-xl border border-neutral-200/90 p-5 shadow-2xs">
            <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-3">Details</div>
            <ul className="space-y-2 text-xs text-neutral-700">
              <li className="flex items-start gap-2">
                <span className="text-neutral-400">•</span>
                <span>{eligibility === "all" ? "All customers" : "Selected customer groups"}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-neutral-400">•</span>
                <span>For Online Store &amp; Point of Sale</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-neutral-400">•</span>
                <span>
                  {minReqType === "none" 
                    ? "No minimum purchase requirement" 
                    : minReqType === "min_amount" 
                    ? `${currencySymbol} ${minReqValue} minimum purchase` 
                    : `${minReqValue} items minimum purchase`}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-neutral-400">•</span>
                <span>
                  {limitTotalUses ? `Limit of ${totalUsageLimit} total uses` : "No usage limits"}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-neutral-400">•</span>
                <span>
                  {combineProduct || combineOrder || combineShipping 
                    ? "Can combine with selected discounts" 
                    : "Can't combine with other discounts"}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-neutral-400">•</span>
                <span>Active from today ({startDate})</span>
              </li>
            </ul>
          </div>

          {/* Sales Channel Access */}
          <div className="bg-white rounded-xl border border-neutral-200/90 p-5 shadow-2xs">
            <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-3">Sales channel access</div>
            <label className="flex items-center gap-2.5 text-xs text-neutral-700 cursor-pointer">
              <input
                type="checkbox"
                checked={featureOnChannels}
                onChange={(e) => setFeatureOnChannels(e.target.checked)}
                className="rounded text-neutral-900"
              />
              <span>Allow discount to be featured on selected channels</span>
            </label>
          </div>

          {/* Tags */}
          <div className="bg-white rounded-xl border border-neutral-200/90 p-5 shadow-2xs">
            <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2">Tags</div>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {tags.map((t) => (
                <span key={t} className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-neutral-100 text-neutral-800 text-[11px]">
                  {t}
                  <button type="button" onClick={() => handleRemoveTag(t)} className="text-neutral-400 hover:text-neutral-700">×</button>
                </span>
              ))}
            </div>
            <input
              type="text"
              value={newTagInput}
              onChange={(e) => setNewTagInput(e.target.value)}
              onKeyDown={handleAddTag}
              placeholder="+ Add tags (Press Enter)"
              className="w-full h-8 px-2.5 text-xs border border-neutral-300 rounded-lg outline-none"
            />
          </div>

        </div>

      </div>
    </form>
  );
}
