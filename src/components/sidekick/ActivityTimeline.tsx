"use client";

import React, { useState } from "react";
import { CheckCircle2, ChevronDown, ChevronRight, Clock, Loader2, XCircle } from "lucide-react";

export interface ActivityStep {
  id: string;
  label: string;
  toolName: string;
  status: "pending" | "running" | "waiting_approval" | "complete" | "error";
  detail?: string;
}

const FRIENDLY_LABELS: Record<string, string> = {
  searchProducts: "Searching product catalog",
  getProductDetails: "Inspecting product details",
  createProduct: "Creating product",
  updateProduct: "Updating product",
  setProductStatus: "Updating product status",
  adjustInventoryStock: "Adjusting inventory levels",
  listCategories: "Loading categories",
  createCategory: "Creating category",
  updateCategory: "Updating category",
  searchOrders: "Searching orders",
  getOrderDetails: "Inspecting order details",
  updateOrderFulfillment: "Updating fulfillment",
  updateOrderPaymentStatus: "Updating payment status",
  updateOrderAdminNotes: "Saving order notes",
  listReturns: "Checking return requests",
  updateReturnStatus: "Updating return status",
  listReviews: "Loading customer reviews",
  moderateReview: "Moderating review",
  searchCustomers: "Searching customers",
  getCustomerHistory: "Loading customer history",
  listDiscounts: "Loading discounts",
  createDiscount: "Creating discount",
  toggleDiscountActive: "Toggling discount",
  listCoupons: "Loading coupons",
  createCoupon: "Creating coupon",
  toggleCouponActive: "Toggling coupon",
  getStoreAnalytics: "Analyzing store metrics",
  getStoreSettings: "Reading store settings",
  updateStoreSettings: "Updating store settings",
  requestToolApproval: "Waiting for your approval",
  refreshDashboardView: "Syncing dashboard view",
};

export function formatToolLabel(toolName: string): string {
  return FRIENDLY_LABELS[toolName] || toolName;
}

export function ActivityTimeline({ steps }: { steps: ActivityStep[] }) {
  const [expanded, setExpanded] = useState(false);

  if (steps.length === 0) return null;

  return (
    <div className="my-2 border border-[#E5E5E5] bg-[#FAFAFA] rounded-md px-3 py-2 text-xs">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="text-[11px] font-medium text-[#525252] uppercase tracking-wider">
          Execution Activity
        </span>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="text-[11px] text-[#737373] hover:text-black inline-flex items-center gap-0.5 cursor-pointer"
        >
          {expanded ? (
            <>
              <ChevronDown className="w-3 h-3" />
              <span>Hide details</span>
            </>
          ) : (
            <>
              <ChevronRight className="w-3 h-3" />
              <span>Details ({steps.length})</span>
            </>
          )}
        </button>
      </div>

      <div className="space-y-1.5">
        {steps.map((step) => (
          <div key={step.id} className="space-y-0.5">
            <div className="flex items-center gap-2 text-[11px]">
              {step.status === "complete" && (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              )}
              {step.status === "running" && (
                <Loader2 className="w-3.5 h-3.5 text-black animate-spin shrink-0" />
              )}
              {step.status === "waiting_approval" && (
                <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              )}
              {step.status === "pending" && (
                <Clock className="w-3.5 h-3.5 text-[#A3A3A3] shrink-0" />
              )}
              {step.status === "error" && (
                <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
              )}
              <span
                className={
                  step.status === "running"
                    ? "text-black font-medium"
                    : step.status === "error"
                    ? "text-red-700"
                    : "text-[#525252]"
                }
              >
                {step.label}
              </span>
            </div>
            {expanded && (
              <div className="pl-5 text-[10px] font-mono text-[#737373] break-all">
                tool: {step.toolName}
                {step.detail ? ` · ${step.detail}` : ""}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
