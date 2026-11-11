"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, ChevronRight, Layers, Plus, Search, Tag, X } from "lucide-react";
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
      {/* Top sticky action bar */}
      <div className="sticky top-0 z-30 -mt-4 sm:-mt-6 md:-mt-8 -mx-4 sm:-mx-6 md:-mx-8 px-6 py-3 bg-[#000000] text-[#e1dde7] flex items-center justify-between border-b border-[#262421] mb-6">
        <div className="flex items-center gap-2.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#87a987]" />
          <span className="text-xs font-medium text-[#e1dde7]">Unsaved discount</span>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            href="/dashboard/discounts"
            className="h-8 inline-flex items-center px-3 text-xs font-medium text-[#e1dde7] bg-[#262421] hover:bg-[#3a3630] border border-[#3a3630] rounded-lg transition-colors"
          >
            Discard
          </Link>
          <button
            type="submit"
            disabled={isSubmitting || (method === "code" && !code.trim())}
            className="h-8 px-4 text-xs font-medium text-[#000000] bg-[#bbb4c4] hover:bg-[#c8c2cf] disabled:opacity-50 disabled:pointer-events-none rounded-lg transition-colors"
          >
            {isSubmitting ? "Saving..." : "Save"}
          </button>
        </div>
      </div>

      {/* Breadcrumb header */}
      <div className="flex items-center gap-2 text-xs text-[#1f1c24] mb-5">
        <Link href="/dashboard/discounts" className="hover:text-[#000000] transition-colors flex items-center gap-1.5">
          <Tag className="w-3.5 h-3.5 text-[#1f1c24]" strokeWidth={1.5} />
          Discounts
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#3d3745]" strokeWidth={1.5} />
        <h1 className="text-sm font-semibold text-[#000000]">Create discount</h1>
      </div>

      {errorMsg && (
        <div className="mb-6 p-3.5 rounded-xl bg-[#dfc5cc] border border-[#b98390] text-[#7f1d1d] text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
          {errorMsg}
        </div>
      )}

      {/* Main 2-column responsive layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

        {/* Left column: main form cards (8 cols) */}
        <div className="lg:col-span-8 flex flex-col gap-5">

          {/* Card 1: Method & Code / Title */}
          <div className="bg-[#d6d1dc] rounded-xl border border-[#a59cb0] p-5">
            <h2 className="text-sm font-semibold text-[#000000] mb-3">{getTypeName()}</h2>

            <label className="block text-xs font-medium text-[#1f1c24] mb-1.5">Method</label>
            <div className="inline-flex rounded-lg bg-[#bbb4c4] p-1 mb-4 border border-[#a59cb0]">
              <button
                type="button"
                onClick={() => setMethod("code")}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  method === "code"
                    ? "bg-[#d6d1dc] text-[#000000] border border-[#a59cb0]"
                    : "text-[#1f1c24] hover:text-[#000000]"
                }`}
              >
                Discount code
              </button>
              <button
                type="button"
                onClick={() => setMethod("automatic")}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  method === "automatic"
                    ? "bg-[#d6d1dc] text-[#000000] border border-[#a59cb0]"
                    : "text-[#1f1c24] hover:text-[#000000]"
                }`}
              >
                Automatic discount
              </button>
            </div>

            {method === "code" ? (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-[#000000]">Discount code</label>
                  <button
                    type="button"
                    onClick={generateRandomCode}
                    className="text-xs font-medium text-[#000000] hover:underline transition-colors"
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
                  className="w-full h-9 px-3 text-sm text-[#000000] placeholder:text-[#3d3745] bg-[#d6d1dc] border border-[#968da3] rounded-lg focus:border-[#000000] focus:ring-2 focus:ring-[#000000]/15 outline-none font-mono transition-colors"
                />
                <p className="text-[11px] text-[#1f1c24] mt-1.5">
                  Customers must enter this code at checkout.
                </p>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-[#000000] mb-1.5">Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Buy 2 get 1 free"
                  required
                  className="w-full h-9 px-3 text-sm text-[#000000] placeholder:text-[#3d3745] bg-[#d6d1dc] border border-[#968da3] rounded-lg focus:border-[#000000] focus:ring-2 focus:ring-[#000000]/15 outline-none transition-colors"
                />
                <p className="text-[11px] text-[#1f1c24] mt-1.5">
                  Customers see this title in their cart and at checkout.
                </p>
              </div>
            )}
          </div>

          {/* Card 2: Discount value & specific rules */}
          {discountType === "buy_x_get_y" ? (
            <div className="bg-[#d6d1dc] rounded-xl border border-[#a59cb0] p-5 space-y-5">
              <div>
                <h3 className="text-xs font-semibold text-[#000000] mb-3">Customer buys</h3>
                <div className="space-y-3">
                  <div className="flex gap-4 text-xs text-[#000000]">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        checked={bxyBuyType === "quantity"}
                        onChange={() => setBxyBuyType("quantity")}
                        className="accent-[#000000]"
                      />
                      <span>Minimum quantity of items</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        checked={bxyBuyType === "amount"}
                        onChange={() => setBxyBuyType("amount")}
                        className="accent-[#000000]"
                      />
                      <span>Minimum purchase amount</span>
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#000000] mb-1.5">
                        {bxyBuyType === "quantity" ? "Quantity" : `Amount (${currencySymbol})`}
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={bxyBuyQuantity}
                        onChange={(e) => setBxyBuyQuantity(Number(e.target.value))}
                        className="w-full h-9 px-3 text-xs font-mono tabular-nums bg-[#d6d1dc] text-[#000000] border border-[#968da3] rounded-lg outline-none focus:border-[#000000]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#000000] mb-1.5">Any items from</label>
                      <select
                        value={appliesTo}
                        onChange={(e) => setAppliesTo(e.target.value as DiscountAppliesTo)}
                        className="w-full h-9 px-3 text-xs text-[#000000] border border-[#968da3] rounded-lg outline-none bg-[#d6d1dc] focus:border-[#000000]"
                      >
                        <option value="specific_products">Specific products</option>
                        <option value="specific_collections">Specific collections</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[#a59cb0]">
                <h3 className="text-xs font-semibold text-[#000000] mb-1">Customer gets</h3>
                <p className="text-xs text-[#1f1c24] mb-3">Customers must add the quantity of items specified below to their cart.</p>

                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div>
                    <label className="block text-xs font-medium text-[#000000] mb-1.5">Quantity</label>
                    <input
                      type="number"
                      min="1"
                      value={bxyGetQuantity}
                      onChange={(e) => setBxyGetQuantity(Number(e.target.value))}
                        className="w-full h-9 px-3 text-xs font-mono tabular-nums bg-[#d6d1dc] text-[#000000] border border-[#968da3] rounded-lg outline-none focus:border-[#000000]"
                    />
                  </div>
                  <div>
                      <label className="block text-xs font-medium text-[#000000] mb-1.5">Any items from</label>
                    <select
                      value={appliesTo}
                      onChange={(e) => setAppliesTo(e.target.value as DiscountAppliesTo)}
                        className="w-full h-9 px-3 text-xs text-[#000000] border border-[#968da3] rounded-lg outline-none bg-[#d6d1dc] focus:border-[#000000]"
                    >
                      <option value="specific_products">Specific products</option>
                      <option value="specific_collections">Specific collections</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-medium text-[#000000]">At a discounted value</label>
                  <div className="space-y-2 text-xs text-[#000000]">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        checked={bxyDiscountType === "percentage"}
                        onChange={() => setBxyDiscountType("percentage")}
                        className="accent-[#000000]"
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
                          className="w-full h-8 px-2.5 text-xs font-mono tabular-nums bg-[#d6d1dc] text-[#000000] border border-[#968da3] rounded-lg outline-none focus:border-[#000000]"
                        />
                      </div>
                    )}
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        checked={bxyDiscountType === "amount"}
                        onChange={() => setBxyDiscountType("amount")}
                        className="accent-[#000000]"
                      />
                      <span>Amount off each ({currencySymbol})</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        checked={bxyDiscountType === "free"}
                        onChange={() => setBxyDiscountType("free")}
                        className="accent-[#000000]"
                      />
                      <span>Free</span>
                    </label>
                  </div>
                </div>

                <div className="pt-3">
                  <label className="flex items-center gap-2 text-xs text-[#000000] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={typeof bxyMaxUses === "number"}
                      onChange={(e) => setBxyMaxUses(e.target.checked ? 1 : "")}
                      className="rounded accent-[#000000]"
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
                          className="w-full h-8 px-2.5 text-xs font-mono tabular-nums bg-[#d6d1dc] text-[#000000] border border-[#968da3] rounded-lg outline-none focus:border-[#000000]"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : discountType === "free_shipping" ? (
          <div className="bg-[#d6d1dc] rounded-xl border border-[#a59cb0] p-5">
              <h3 className="text-xs font-semibold text-[#000000] mb-1.5">Countries</h3>
              <p className="text-xs text-[#1f1c24] mb-3">Applies to standard shipping rates for all customer destinations.</p>
              <div className="p-3 bg-[#c1d3c1] rounded-lg border border-[#87a987] text-xs text-[#1e3f20] flex items-center gap-2">
                <Check className="w-4 h-4 text-[#1e3f20]" strokeWidth={1.5} />
                All countries and shipping zones enabled by default
              </div>
            </div>
          ) : (
          <div className="bg-[#d6d1dc] rounded-xl border border-[#a59cb0] p-5">
              <h3 className="text-xs font-semibold text-[#000000] mb-3">Discount value</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                <div>
                  <label className="block text-xs font-medium text-[#000000] mb-1.5">Value type</label>
                  <select
                    value={valueType}
                    onChange={(e) => setValueType(e.target.value as DiscountValueType)}
                        className="w-full h-9 px-3 text-xs text-[#000000] border border-[#968da3] rounded-lg outline-none bg-[#d6d1dc] focus:border-[#000000]"
                  >
                    <option value="percentage">Percentage</option>
                    <option value="fixed_amount">Fixed amount ({currencySymbol})</option>
                  </select>
                </div>
                <div>
                      <label className="block text-xs font-medium text-[#000000] mb-1.5">
                    Value {valueType === "percentage" ? "(%)" : `(${currencySymbol})`}
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="1"
                      max={valueType === "percentage" ? "100" : undefined}
                      value={discountValue}
                      onChange={(e) => setDiscountValue(Number(e.target.value))}
                      className="w-full h-9 pl-3 pr-10 text-xs font-mono tabular-nums bg-[#d6d1dc] text-[#000000] border border-[#968da3] rounded-lg outline-none focus:border-[#000000]"
                    />
                    <span className="absolute right-3 top-2.5 text-[11px] font-mono text-[#3d3745]">
                      {valueType === "percentage" ? "%" : currencySymbol}
                    </span>
                  </div>
                </div>
              </div>

              {discountType === "amount_off_product" && (
                <div className="pt-3 border-t border-[#a59cb0]">
                  <label className="block text-xs font-medium text-[#000000] mb-1.5">Applies to</label>
                  <select
                    value={appliesTo}
                    onChange={(e) => setAppliesTo(e.target.value as DiscountAppliesTo)}
                    className="w-full h-9 px-3 text-xs text-[#000000] border border-[#968da3] rounded-lg outline-none bg-[#d6d1dc] focus:border-[#000000] mb-3"
                  >
                    <option value="specific_collections">Specific collections</option>
                    <option value="specific_products">Specific products</option>
                  </select>

                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-[#3d3745] absolute left-3 top-2.5 pointer-events-none" strokeWidth={1.5} />
                      <input
                        type="text"
                        value={searchTarget}
                        onChange={(e) => setSearchTarget(e.target.value)}
                        placeholder={appliesTo === "specific_collections" ? "Search collections" : "Search products"}
                        className="w-full h-9 pl-8 pr-3 text-xs bg-[#d6d1dc] text-[#000000] placeholder:text-[#3d3745] border border-[#968da3] rounded-lg outline-none focus:border-[#000000]"
                      />
                    </div>
                    <button
                      type="button"
                      className="px-3.5 h-9 bg-[#bbb4c4] hover:bg-[#bbb4c4] border border-[#968da3] rounded-lg text-xs font-medium text-[#000000] transition-colors"
                    >
                      Browse
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Card 3: Eligibility */}
          <div className="bg-[#d6d1dc] rounded-xl border border-[#a59cb0] p-5">
            <h3 className="text-xs font-semibold text-[#000000] mb-3">Eligibility</h3>
            <select
              value={eligibility}
              onChange={(e) => setEligibility(e.target.value as DiscountEligibility)}
                        className="w-full h-9 px-3 text-xs text-[#000000] border border-[#968da3] rounded-lg outline-none bg-[#d6d1dc] focus:border-[#000000]"
            >
              <option value="all">All customers</option>
              <option value="customer_segments">Specific customer segments</option>
              <option value="specific_customers">Specific customers</option>
            </select>
          </div>

          {/* Card 4: Minimum purchase requirements */}
          <div className="bg-[#d6d1dc] rounded-xl border border-[#a59cb0] p-5">
            <h3 className="text-xs font-semibold text-[#000000] mb-3">Minimum purchase requirements</h3>
            <div className="space-y-3 text-xs text-[#000000]">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="radio"
                  name="minReq"
                  checked={minReqType === "none"}
                  onChange={() => setMinReqType("none")}
                  className="accent-[#000000]"
                />
                <span>No minimum requirements</span>
              </label>

              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="radio"
                  name="minReq"
                  checked={minReqType === "min_amount"}
                  onChange={() => setMinReqType("min_amount")}
                  className="accent-[#000000]"
                />
                <span>Minimum purchase amount ({currencySymbol})</span>
              </label>
              {minReqType === "min_amount" && (
                <div className="pl-6 w-48">
                  <input
                    type="number"
                    min="1"
                    value={minReqValue}
                    onChange={(e) => setMinReqValue(Number(e.target.value))}
                          className="w-full h-8 px-2.5 text-xs font-mono tabular-nums bg-[#d6d1dc] text-[#000000] border border-[#968da3] rounded-lg outline-none focus:border-[#000000]"
                  />
                </div>
              )}

              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="radio"
                  name="minReq"
                  checked={minReqType === "min_quantity"}
                  onChange={() => setMinReqType("min_quantity")}
                  className="accent-[#000000]"
                />
                <span>Minimum quantity of items</span>
              </label>
              {minReqType === "min_quantity" && (
                <div className="pl-6 w-48">
                  <input
                    type="number"
                    min="1"
                    value={minReqValue}
                    onChange={(e) => setMinReqValue(Number(e.target.value))}
                          className="w-full h-8 px-2.5 text-xs font-mono tabular-nums bg-[#d6d1dc] text-[#000000] border border-[#968da3] rounded-lg outline-none focus:border-[#000000]"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Card 5: Maximum discount uses */}
          <div className="bg-[#d6d1dc] rounded-xl border border-[#a59cb0] p-5">
            <h3 className="text-xs font-semibold text-[#000000] mb-3">Maximum discount uses</h3>
            <div className="space-y-3 text-xs text-[#000000]">
              <div>
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={limitTotalUses}
                    onChange={(e) => setLimitTotalUses(e.target.checked)}
                    className="rounded accent-[#000000]"
                  />
                  <span>Limit number of times this discount can be used in total</span>
                </label>
                {limitTotalUses && (
                  <div className="pl-6 pt-2 w-48">
                    <input
                      type="number"
                      min="1"
                      value={totalUsageLimit}
                      onChange={(e) => setTotalUsageLimit(Number(e.target.value))}
                          className="w-full h-8 px-2.5 text-xs font-mono tabular-nums bg-[#d6d1dc] text-[#000000] border border-[#968da3] rounded-lg outline-none focus:border-[#000000]"
                    />
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={limitPerCustomer}
                  onChange={(e) => setLimitPerCustomer(e.target.checked)}
                  className="rounded accent-[#000000]"
                />
                <span>Limit to one use per customer</span>
              </label>
            </div>
          </div>

          {/* Card 6: Combinations */}
          <div className="bg-[#d6d1dc] rounded-xl border border-[#a59cb0] p-5">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-xs font-semibold text-[#000000]">Combinations</h3>
              <Layers className="w-3.5 h-3.5 text-[#1f1c24]" strokeWidth={1.5} />
            </div>
            <p className="text-xs text-[#1f1c24] mb-3">
              This discount applies standalone unless combined with selected discount types below.
            </p>
                  <div className="space-y-2 text-xs text-[#000000]">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={combineProduct}
                  onChange={(e) => setCombineProduct(e.target.checked)}
                  className="rounded accent-[#000000]"
                />
                <span>Product discounts</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={combineOrder}
                  onChange={(e) => setCombineOrder(e.target.checked)}
                  className="rounded accent-[#000000]"
                />
                <span>Order discounts</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={combineShipping}
                  onChange={(e) => setCombineShipping(e.target.checked)}
                  className="rounded accent-[#000000]"
                />
                <span>Shipping discounts</span>
              </label>
            </div>
          </div>

          {/* Card 7: Schedule */}
          <div className="bg-[#d6d1dc] rounded-xl border border-[#a59cb0] p-5">
            <h3 className="text-xs font-semibold text-[#000000] mb-3">Schedule</h3>
            <div className="flex flex-wrap items-center gap-3 text-xs mb-3">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-8 px-2.5 bg-[#d6d1dc] text-[#000000] border border-[#968da3] rounded-lg outline-none focus:border-[#000000] tabular-nums"
              />
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="h-8 px-2.5 bg-[#d6d1dc] text-[#000000] border border-[#968da3] rounded-lg outline-none focus:border-[#000000] tabular-nums"
              />
              <span className="px-2 py-1 rounded-md bg-[#bbb4c4] border border-[#a59cb0] text-[#1f1c24] font-mono text-[11px]">
                GMT+5
              </span>
              {!hasEndDate && (
                <button
                  type="button"
                  onClick={() => setHasEndDate(true)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#000000] hover:underline transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Set end date
                </button>
              )}
            </div>

            {hasEndDate && (
              <div className="flex flex-wrap items-center gap-3 text-xs pt-3 border-t border-[#a59cb0]">
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                className="h-8 px-2.5 bg-[#d6d1dc] text-[#000000] border border-[#968da3] rounded-lg outline-none focus:border-[#000000] tabular-nums"
                />
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                className="h-8 px-2.5 bg-[#d6d1dc] text-[#000000] border border-[#968da3] rounded-lg outline-none focus:border-[#000000] tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setHasEndDate(false)}
                  className="text-xs font-medium text-[#7f1d1d] hover:underline"
                >
                  Remove end date
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right column: summary & metadata (4 cols) */}
        <div className="lg:col-span-4 flex flex-col gap-5 sticky top-20">

          {/* Summary card */}
          <div className="bg-[#d6d1dc] rounded-xl border border-[#a59cb0] p-5">
            <div className="text-sm font-semibold text-[#000000] tracking-tight font-mono">
              {method === "code" ? (code.trim() ? code : "No discount code yet") : (title.trim() ? title : "Automatic discount")}
            </div>
            <div className="text-xs text-[#1f1c24] mt-1">
              {method === "code" ? "Code" : "Automatic"}
            </div>
          </div>

          {/* Type card */}
          <div className="bg-[#d6d1dc] rounded-xl border border-[#a59cb0] p-5">
            <div className="text-xs text-[#1f1c24] font-medium mb-1">Type</div>
            <div className="text-sm font-semibold text-[#000000] mb-2">{getTypeName()}</div>
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#bbb4c4] border border-[#a59cb0] text-[#000000] text-[11px] font-medium">
              <Tag className="w-3 h-3 text-[#1f1c24]" strokeWidth={1.5} />
              Product discount
            </div>
          </div>

          {/* Details card */}
          <div className="bg-[#d6d1dc] rounded-xl border border-[#a59cb0] p-5">
            <div className="text-xs font-semibold text-[#000000] mb-3">Details</div>
            <ul className="space-y-2 text-xs text-[#1f1c24]">
              <li className="flex items-start gap-2">
                <span className="w-1 h-1 rounded-full bg-[#3d3745] mt-1.5 shrink-0" />
                <span>{eligibility === "all" ? "All customers" : "Selected customer groups"}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1 h-1 rounded-full bg-[#3d3745] mt-1.5 shrink-0" />
                <span>For Online Store &amp; Point of Sale</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1 h-1 rounded-full bg-[#3d3745] mt-1.5 shrink-0" />
                <span className="tabular-nums">
                  {minReqType === "none"
                    ? "No minimum purchase requirement"
                    : minReqType === "min_amount"
                    ? `${currencySymbol} ${minReqValue} minimum purchase`
                    : `${minReqValue} items minimum purchase`}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1 h-1 rounded-full bg-[#3d3745] mt-1.5 shrink-0" />
                <span className="tabular-nums">
                  {limitTotalUses ? `Limit of ${totalUsageLimit} total uses` : "No usage limits"}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1 h-1 rounded-full bg-[#3d3745] mt-1.5 shrink-0" />
                <span>
                  {combineProduct || combineOrder || combineShipping
                    ? "Combines with selected discounts"
                    : "Standalone discount"}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1 h-1 rounded-full bg-[#3d3745] mt-1.5 shrink-0" />
                <span className="tabular-nums">Active from {startDate}</span>
              </li>
            </ul>
          </div>

          {/* Sales channel access */}
          <div className="bg-[#d6d1dc] rounded-xl border border-[#a59cb0] p-5">
            <div className="text-xs font-semibold text-[#000000] mb-3">Sales channel access</div>
            <label className="flex items-center gap-2.5 text-xs text-[#000000] cursor-pointer">
              <input
                type="checkbox"
                checked={featureOnChannels}
                onChange={(e) => setFeatureOnChannels(e.target.checked)}
                className="rounded accent-[#000000]"
              />
              <span>Allow discount to be featured on selected channels</span>
            </label>
          </div>

          {/* Tags */}
          <div className="bg-[#d6d1dc] rounded-xl border border-[#a59cb0] p-5">
            <div className="text-xs font-semibold text-[#000000] mb-2">Tags</div>
            <div className="flex flex-wrap gap-1.5 mb-2.5">
              {tags.map((t) => (
                <span key={t} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#bbb4c4] border border-[#a59cb0] text-[#000000] text-[11px]">
                  {t}
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(t)}
                    aria-label={`Remove ${t}`}
                    className="text-[#1f1c24] hover:text-[#000000]"
                  >
                    <X className="w-3 h-3" strokeWidth={1.5} />
                  </button>
                </span>
              ))}
            </div>
            <input
              type="text"
              value={newTagInput}
              onChange={(e) => setNewTagInput(e.target.value)}
              onKeyDown={handleAddTag}
              placeholder="Add tags (press Enter)"
              className="w-full h-8 px-2.5 text-xs bg-[#d6d1dc] text-[#000000] placeholder:text-[#3d3745] border border-[#968da3] rounded-lg outline-none focus:border-[#000000]"
            />
          </div>

        </div>

      </div>
    </form>
  );
}
