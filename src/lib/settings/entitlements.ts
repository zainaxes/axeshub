import { PlanEntitlements, PlanTier } from "./types";

export const PLAN_CATALOG: Record<PlanTier, PlanEntitlements> = {
  basic: {
    tier: "basic",
    name: "Basic — Early Access",
    tagline: "Free during Early Access · Solo entrepreneurs",
    priceMonthly: 0,
    originalPriceMonthly: 39,
    staffAccountsLimit: 1,
    aiTokensPerMonth: 50_000,
    supportTier: "Standard",
    marketingChannels: "Standard",
    seoFeatures: true,
    bundlesAndRecommendations: true,
    thirdPartyShippingRates: false,
    regionTailoring: false,
    scheduledLaunchesAndDiscounts: false,
    b2bCatalogsLimit: 0,
    customizableCheckout: false,
  },
  grow: {
    tier: "grow",
    name: "Grow — Early Access",
    tagline: "Free during Early Access · Small teams",
    priceMonthly: 0,
    originalPriceMonthly: 79,
    staffAccountsLimit: 5,
    aiTokensPerMonth: 250_000,
    supportTier: "Standard",
    marketingChannels: "Cross-channel",
    seoFeatures: true,
    bundlesAndRecommendations: true,
    thirdPartyShippingRates: true,
    regionTailoring: false,
    scheduledLaunchesAndDiscounts: true,
    b2bCatalogsLimit: 0,
    customizableCheckout: false,
  },
  advanced: {
    tier: "advanced",
    name: "Advanced — Early Access",
    tagline: "Free during Early Access · Global reach",
    priceMonthly: 0,
    originalPriceMonthly: 399,
    staffAccountsLimit: 15,
    aiTokensPerMonth: 1_000_000,
    supportTier: "Priority",
    marketingChannels: "Advanced & Attribution",
    seoFeatures: true,
    bundlesAndRecommendations: true,
    thirdPartyShippingRates: true,
    regionTailoring: true,
    scheduledLaunchesAndDiscounts: true,
    b2bCatalogsLimit: 5,
    customizableCheckout: false,
  },
  plus: {
    tier: "plus",
    name: "Plus — Early Access",
    tagline: "Free during Early Access · Complex businesses",
    priceMonthly: 0,
    originalPriceMonthly: 2500,
    staffAccountsLimit: 999, // Unlimited
    aiTokensPerMonth: 10_000_000,
    supportTier: "24/7 Dedicated Priority",
    marketingChannels: "Advanced & Attribution",
    seoFeatures: true,
    bundlesAndRecommendations: true,
    thirdPartyShippingRates: true,
    regionTailoring: true,
    scheduledLaunchesAndDiscounts: true,
    b2bCatalogsLimit: 999, // Unlimited
    customizableCheckout: true,
  },
};

/**
 * Checks whether a given store plan is entitled to a specific capability.
 */
export function getPlanEntitlements(tier: PlanTier = "basic"): PlanEntitlements {
  return PLAN_CATALOG[tier] || PLAN_CATALOG.basic;
}

/**
 * Evaluates whether a new staff member can be added under the current plan.
 */
export function canAddStaffAccount(
  currentStaffCount: number,
  tier: PlanTier = "basic"
): { allowed: boolean; limit: number; remaining: number } {
  const plan = getPlanEntitlements(tier);
  const limit = plan.staffAccountsLimit;
  const remaining = Math.max(0, limit - currentStaffCount);
  return {
    allowed: currentStaffCount < limit,
    limit,
    remaining,
  };
}
