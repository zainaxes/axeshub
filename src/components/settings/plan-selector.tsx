"use client";

import React, { useState } from "react";
import Link from "next/link";
import { updateStorePlan, cancelStoreTrial } from "@/app/dashboard/settings/actions";
import { PLAN_CATALOG } from "@/lib/settings/entitlements";
import { PlanTier, TrialStatus } from "@/lib/settings/types";
import {
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Clock,
} from "lucide-react";

interface PlanSelectorProps {
  currentTier: PlanTier;
  trialStatus: TrialStatus;
  trialEndsAt: string;
}

export function PlanSelector({
  currentTier,
  trialStatus,
  trialEndsAt,
}: PlanSelectorProps) {
  const [selectedTier, setSelectedTier] = useState<PlanTier>(currentTier);
  const [updating, setUpdating] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showCancelModal, setShowCancelModal] = useState(false);

  // Compute days left in early access window if tracked
  const daysRemaining = Math.max(
    0,
    Math.ceil(
      (new Date(trialEndsAt).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
    )
  );

  async function handleSelectPlan(tier: PlanTier) {
    if (tier === currentTier) return;
    setError(null);
    setSuccess(null);
    setUpdating(true);

    const result = await updateStorePlan(tier);
    if (result.success) {
      setSelectedTier(tier);
      setSuccess(`Early Access plan activated: ${PLAN_CATALOG[tier].name} ($0 / Free).`);
      setTimeout(() => setSuccess(null), 4000);
    } else {
      setError(result.error ?? "Failed to update plan.");
    }

    setUpdating(false);
  }

  async function handleCancelTrial() {
    setCancelling(true);
    setError(null);
    const result = await cancelStoreTrial();
    if (result.success) {
      setShowCancelModal(false);
      setSuccess("Your store plan status was updated.");
      setTimeout(() => setSuccess(null), 4000);
    } else {
      setError(result.error ?? "Failed to update plan status.");
    }
    setCancelling(false);
  }

  const currentPlan = PLAN_CATALOG[selectedTier] || PLAN_CATALOG[currentTier] || PLAN_CATALOG.basic;

  return (
    <div className="space-y-8 max-w-5xl pb-16">
      {/* Notifications */}
      {error && (
        <div className="flex items-center gap-2 p-3 text-xs font-medium text-[#7f1d1d] bg-[#dfc5cc] border border-[#b98390] rounded-xl">
          <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 p-3 text-xs font-medium text-[#1e3f20] bg-[#c1d3c1] border border-[#87a987] rounded-xl">
          <CheckCircle2 className="w-4 h-4 text-[#1e3f20] shrink-0" strokeWidth={1.5} />
          <span>{success}</span>
        </div>
      )}

      {/* CURRENT PLAN STATE */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-[#bbb4c4] border border-[#a59cb0] text-[#000000] flex items-center justify-center shrink-0">
              <CreditCard className="w-4 h-4" strokeWidth={1.5} />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-base font-semibold text-[#000000]">
                  Current plan: {currentPlan.name}
                </h2>
                <span className="inline-flex items-center gap-1.5 text-[11px] px-2 py-0.5 rounded-md font-medium border bg-[#c1d3c1] text-[#1e3f20] border-[#87a987]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#1e3f20]" />
                  Early Access Free
                </span>
              </div>
              <p className="text-xs text-[#1f1c24] mt-1 font-mono tabular-nums">
                {currentPlan.tagline} · $0 / mo (Standard ${currentPlan.originalPriceMonthly} USD waived during Early Access)
              </p>
            </div>
          </div>

          {trialStatus === "active" && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCancelModal(true)}
                className="h-8 px-3 text-xs font-medium rounded-lg border border-[#968da3] bg-[#d6d1dc] hover:bg-[#bbb4c4] text-[#1f1c24] hover:text-[#000000] transition-colors"
              >
                Pause Early Access
              </button>
            </div>
          )}
        </div>

        {/* Early Access Banner */}
        <div className="flex items-center gap-3 p-3.5 bg-[#c1d3c1] border border-[#87a987] text-[#1e3f20] rounded-lg text-xs">
          <Clock className="w-4 h-4 text-[#1e3f20] shrink-0" strokeWidth={1.5} />
          <span className="tabular-nums">
            <strong className="font-semibold">All plans are Free ($0/mo) with Early Access.</strong>{" "}
            Select any tier below to unlock its full capabilities on your storefront at no charge{daysRemaining > 0 ? ` (${daysRemaining} days tracking in current cycle)` : ""}.
          </span>
        </div>
      </div>

      {/* PLAN CATALOG TIERS */}
      <div className="space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#000000]">Early Access plans — All tiers free</h2>
          <p className="text-xs text-[#1f1c24] mt-0.5">
            Zero subscription cost and zero platform commission during Early Access. Switch tiers anytime.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {(Object.keys(PLAN_CATALOG) as PlanTier[]).map((tierKey) => {
            const plan = PLAN_CATALOG[tierKey];
            const isCurrent = selectedTier === tierKey;
            const isGrow = tierKey === "grow";

            return (
              <div
                key={tierKey}
                className={`rounded-xl border p-5 flex flex-col justify-between transition-colors relative bg-[#d6d1dc] ${
                  isCurrent
                    ? "border-[#000000] ring-1 ring-[#000000]"
                    : isGrow
                    ? "border-[#15803d] ring-1 ring-[#15803d]/30"
                    : "border-[#a59cb0] hover:border-[#968da3]"
                }`}
              >
                <div className="space-y-4">
                  {/* Plan Header */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <h3 className="text-sm font-semibold text-[#000000]">{plan.name}</h3>
                      {isCurrent ? (
                        <span className="text-[11px] font-medium text-[#000000] bg-[#bbb4c4] px-2 py-0.5 rounded-md border border-[#968da3]">
                          Active
                        </span>
                      ) : isGrow ? (
                        <span className="text-[11px] font-medium text-[#1e3f20] bg-[#c1d3c1] px-2 py-0.5 rounded-md border border-[#87a987]">
                          Recommended
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-[#1f1c24] min-h-[32px] leading-relaxed">{plan.tagline}</p>
                  </div>

                  {/* Pricing Display */}
                  <div className="pt-3 border-t border-[#a59cb0]">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xl font-semibold font-mono text-[#1e3f20] tabular-nums">
                        $0 Free
                      </span>
                      <span className="text-xs text-[#1f1c24]">/ mo</span>
                    </div>
                    <div className="text-[11px] text-[#3d3745] mt-0.5 font-mono tabular-nums">
                      Early Access · <span className="line-through">${plan.originalPriceMonthly} USD/mo</span>
                    </div>
                  </div>

                  {/* Feature Checklist */}
                  <div className="pt-3 border-t border-[#a59cb0] space-y-2 text-xs text-[#000000]">
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#1e3f20] shrink-0 mt-0.5" strokeWidth={1.5} />
                      <span>
                        <strong className="font-medium">
                          {plan.staffAccountsLimit >= 999
                            ? "Unlimited staff accounts"
                            : `${plan.staffAccountsLimit} staff account${plan.staffAccountsLimit > 1 ? "s" : ""}`}
                        </strong>
                      </span>
                    </div>

                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#1e3f20] shrink-0 mt-0.5" strokeWidth={1.5} />
                      <span className="tabular-nums">
                        AI assistant ({(plan.aiTokensPerMonth / 1000).toLocaleString("en-US")}k tokens/mo)
                      </span>
                    </div>

                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#1e3f20] shrink-0 mt-0.5" strokeWidth={1.5} />
                      <span>Support tier: <strong className="font-medium">{plan.supportTier}</strong></span>
                    </div>

                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#1e3f20] shrink-0 mt-0.5" strokeWidth={1.5} />
                      <span>Marketing: {plan.marketingChannels}</span>
                    </div>

                    {plan.thirdPartyShippingRates && (
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#1e3f20] shrink-0 mt-0.5" strokeWidth={1.5} />
                        <span>Live third-party shipping rates</span>
                      </div>
                    )}

                    {plan.regionTailoring && (
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#1e3f20] shrink-0 mt-0.5" strokeWidth={1.5} />
                        <span>Region-specific store tailoring</span>
                      </div>
                    )}

                    {plan.scheduledLaunchesAndDiscounts && (
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#1e3f20] shrink-0 mt-0.5" strokeWidth={1.5} />
                        <span>Schedule launches and discounts</span>
                      </div>
                    )}

                    {plan.b2bCatalogsLimit > 0 && (
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#1e3f20] shrink-0 mt-0.5" strokeWidth={1.5} />
                        <span>
                          {plan.b2bCatalogsLimit >= 999
                            ? "Unlimited B2B catalogs"
                            : `${plan.b2bCatalogsLimit} B2B catalogs`}
                        </span>
                      </div>
                    )}

                    {plan.customizableCheckout && (
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#1e3f20] shrink-0 mt-0.5" strokeWidth={1.5} />
                        <span>Customizable checkout</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Plan Selection Action */}
                <div className="pt-6">
                  <button
                    type="button"
                    disabled={isCurrent || updating}
                    onClick={() => handleSelectPlan(tierKey)}
                    className={`w-full h-9 px-3 text-xs font-medium rounded-lg transition-colors ${
                      isCurrent
                        ? "bg-[#bbb4c4] text-[#1f1c24] border border-[#a59cb0] cursor-default"
                        : isGrow
                        ? "bg-[#1e3f20] hover:bg-[#1e3f20] text-[#e1dde7]"
                        : "bg-[#1e3f20] hover:bg-[#142c16] text-[#e1dde7]"
                    }`}
                  >
                    {isCurrent ? "Active plan" : `Activate ${plan.name.replace(" — Early Access", "")} ($0 Free)`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Pause Early Access Modal */}
      {showCancelModal && (
        <div
          className="fixed inset-0 z-50 bg-[#000000]/50 flex items-center justify-center p-4"
          onClick={() => setShowCancelModal(false)}
        >
          <div
            className="bg-[#d6d1dc] border border-[#a59cb0] rounded-xl p-6 max-w-md w-full shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold text-[#000000]">Pause store Early Access?</h3>
            <p className="text-xs text-[#1f1c24] leading-relaxed">
              Pausing your Early Access plan suspends storefront billing preferences until you reactivate an Early Access tier ($0 Free).
            </p>
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#a59cb0]">
              <button
                type="button"
                disabled={cancelling}
                onClick={() => setShowCancelModal(false)}
                className="h-8 px-3 text-xs font-medium rounded-lg border border-[#968da3] bg-[#d6d1dc] text-[#000000] hover:bg-[#bbb4c4] transition-colors"
              >
                Keep active
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={handleCancelTrial}
                className="h-8 px-4 text-xs font-medium rounded-lg bg-[#7f1d1d] hover:bg-[#641515] text-[#e1dde7] transition-colors"
              >
                {cancelling ? "Updating..." : "Confirm pause"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
