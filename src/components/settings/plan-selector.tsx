"use client";

import React, { useState } from "react";
import Link from "next/link";
import { updateStorePlan, cancelStoreTrial } from "@/app/dashboard/settings/actions";
import { PLAN_CATALOG } from "@/lib/settings/entitlements";
import { PlanTier, TrialStatus } from "@/lib/settings/types";
import {
  CreditCard,
  CheckCircle2,
  Sparkles,
  Zap,
  Users,
  Shield,
  AlertCircle,
  Clock,
  ArrowRight,
} from "lucide-react";

interface PlanSelectorProps {
  currentTier: PlanTier;
  trialStatus: TrialStatus;
  trialEndsAt: string;
}

const PKR_RATE = 280;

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

  // Compute days left in trial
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
      setSuccess(`Your store plan was updated to ${PLAN_CATALOG[tier].name}.`);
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
      setSuccess("Your store trial has been cancelled.");
      setTimeout(() => setSuccess(null), 4000);
    } else {
      setError(result.error ?? "Failed to cancel trial.");
    }
    setCancelling(false);
  }

  const currentPlan = PLAN_CATALOG[currentTier] || PLAN_CATALOG.basic;

  return (
    <div className="space-y-8 max-w-5xl pb-16">
      {/* Notifications */}
      {error && (
        <div className="flex items-center gap-2 p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 p-3 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* CURRENT PLAN STATE */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-secondary text-foreground flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-neutral-800" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-semibold text-foreground">
                  Current plan: {currentPlan.name}
                </h2>
                <span
                  className={`text-xs px-2.5 py-0.5 rounded-full font-semibold uppercase tracking-wider ${
                    trialStatus === "active"
                      ? "bg-amber-50 text-amber-800 border border-amber-200"
                      : trialStatus === "converted"
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      : "bg-muted text-muted-foreground border border-border"
                  }`}
                >
                  {trialStatus === "active" ? "Free Trial" : trialStatus}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {currentPlan.tagline} &bull; Rs. {(currentPlan.priceMonthly * PKR_RATE).toLocaleString()} / mo (${currentPlan.priceMonthly} USD)
              </p>
            </div>
          </div>

          {trialStatus === "active" && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCancelModal(true)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-border hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              >
                Cancel trial
              </button>
            </div>
          )}
        </div>

        {/* Free trial warning banner */}
        {trialStatus === "active" && (
          <div className="flex items-center gap-3 p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg text-xs">
            <Clock className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              You have <strong>{daysRemaining} day{daysRemaining !== 1 ? "s" : ""}</strong> left in your free trial.
              Select a plan below to keep your online store live after trial ends.
            </span>
          </div>
        )}
      </div>

      {/* PLAN CATALOG TIERS */}
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-foreground">Choose a plan for your business</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Prices displayed in Pakistani Rupee (PKR) with USD benchmark. Cancel or upgrade anytime.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {(Object.keys(PLAN_CATALOG) as PlanTier[]).map((tierKey) => {
            const plan = PLAN_CATALOG[tierKey];
            const isCurrent = currentTier === tierKey;
            const isGrow = tierKey === "grow";

            return (
              <div
                key={tierKey}
                className={`rounded-xl border p-5 flex flex-col justify-between transition-all relative ${
                  isCurrent
                    ? "border-foreground ring-2 ring-foreground/10 bg-card shadow-sm"
                    : isGrow
                    ? "border-emerald-600 ring-1 ring-emerald-600/30 bg-card shadow-sm"
                    : "border-border bg-card hover:border-border/80 shadow-2xs"
                }`}
              >
                <div className="space-y-4">
                  {/* Plan Header */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="text-base font-bold text-foreground">{plan.name}</h3>
                      {isCurrent ? (
                        <span className="text-[10px] font-bold text-foreground bg-secondary px-2 py-0.5 rounded border border-border uppercase">
                          Current
                        </span>
                      ) : isGrow ? (
                        <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300 uppercase">
                          Most Popular
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted-foreground min-h-[32px]">{plan.tagline}</p>
                  </div>

                  {/* Pricing Display */}
                  <div className="pt-2 border-t border-border/70">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xl font-extrabold text-foreground">
                        Rs. {(plan.priceMonthly * PKR_RATE).toLocaleString()}
                      </span>
                      <span className="text-xs text-muted-foreground">/ mo</span>
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      ${plan.priceMonthly} USD &bull; <span className="line-through">Rs. {(plan.originalPriceMonthly * PKR_RATE).toLocaleString()}</span>
                    </div>
                  </div>

                  {/* Feature Checklist */}
                  <div className="pt-3 border-t border-border/70 space-y-2 text-xs">
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-foreground shrink-0 mt-0.5" />
                      <span>
                        <strong>
                          {plan.staffAccountsLimit >= 999
                            ? "Unlimited staff accounts"
                            : `${plan.staffAccountsLimit} staff account${plan.staffAccountsLimit > 1 ? "s" : ""}`}
                        </strong>
                      </span>
                    </div>

                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-foreground shrink-0 mt-0.5" />
                      <span>
                        AI Assistant ({(plan.aiTokensPerMonth / 1000).toLocaleString()}k tokens/mo)
                      </span>
                    </div>

                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-foreground shrink-0 mt-0.5" />
                      <span>Support tier: <strong>{plan.supportTier}</strong></span>
                    </div>

                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-foreground shrink-0 mt-0.5" />
                      <span>Marketing: {plan.marketingChannels}</span>
                    </div>

                    {plan.thirdPartyShippingRates && (
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-foreground shrink-0 mt-0.5" />
                        <span>Live third-party shipping rates</span>
                      </div>
                    )}

                    {plan.regionTailoring && (
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-foreground shrink-0 mt-0.5" />
                        <span>Region-specific store tailoring</span>
                      </div>
                    )}

                    {plan.scheduledLaunchesAndDiscounts && (
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-foreground shrink-0 mt-0.5" />
                        <span>Schedule launches and discounts</span>
                      </div>
                    )}

                    {plan.b2bCatalogsLimit > 0 && (
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-foreground shrink-0 mt-0.5" />
                        <span>
                          {plan.b2bCatalogsLimit >= 999
                            ? "Unlimited B2B catalogs"
                            : `${plan.b2bCatalogsLimit} B2B catalogs`}
                        </span>
                      </div>
                    )}

                    {plan.customizableCheckout && (
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-foreground shrink-0 mt-0.5" />
                        <span>Fully customizable checkout</span>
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
                    className={`w-full py-2 px-3 text-xs font-semibold rounded-lg transition-colors shadow-xs ${
                      isCurrent
                        ? "bg-muted text-muted-foreground cursor-default"
                        : isGrow
                        ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                        : "bg-neutral-900 hover:bg-neutral-800 text-white"
                    }`}
                  >
                    {isCurrent ? "Current Plan" : isGrow ? "Choose Grow (Recommended)" : `Choose ${plan.name}`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Cancel Trial Modal */}
      {showCancelModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-xl p-6 max-w-md w-full shadow-lg space-y-4">
            <h3 className="text-base font-bold text-foreground">Cancel store trial?</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Are you sure you want to cancel your free trial? Your storefront and checkout will be suspended until a paid plan is selected.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={cancelling}
                onClick={() => setShowCancelModal(false)}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-border hover:bg-muted"
              >
                Keep trial
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={handleCancelTrial}
                className="px-3 py-2 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white"
              >
                {cancelling ? "Cancelling..." : "Confirm cancel"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
