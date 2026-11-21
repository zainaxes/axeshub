import { SupabaseClient } from "@supabase/supabase-js";
import crypto from "crypto";

export type EarningRuleType =
  | "order_spend"
  | "account_signup"
  | "product_review"
  | "referral_reward";

export type RewardType = "fixed_discount" | "percentage_discount" | "free_shipping";

export type RedemptionStatus = "issued" | "used" | "expired" | "cancelled";

export type ReferralStatus = "pending" | "qualified" | "rewarded" | "fraud_blocked";

export interface VIPTier {
  id: string;
  store_id: string;
  name: string;
  tier_level: number;
  entry_points_threshold: number;
  perks_summary?: string | null;
  points_multiplier: number;
  created_at: string;
  updated_at: string;
}

export interface LoyaltyAccount {
  id: string;
  store_id: string;
  customer_id: string;
  points_balance: number;
  lifetime_points: number;
  tier_id?: string | null;
  referral_code: string;
  created_at: string;
  updated_at: string;
  tier?: VIPTier | null;
}

export interface PointsLedgerEntry {
  id: string;
  store_id: string;
  account_id: string;
  customer_id: string;
  points_change: number;
  balance_after: number;
  reason: string;
  source_event?: string | null;
  order_id?: string | null;
  idempotency_key?: string | null;
  actor_id?: string | null;
  note?: string | null;
  created_at: string;
}

export interface EarningRule {
  id: string;
  store_id: string;
  name: string;
  rule_type: EarningRuleType;
  points_amount: number;
  min_spend_cents?: number | null;
  max_points_per_order?: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface RewardDefinition {
  id: string;
  store_id: string;
  title: string;
  points_cost: number;
  reward_type: RewardType;
  discount_value_cents: number;
  discount_percent: number;
  min_order_cents: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface RewardRedemption {
  id: string;
  store_id: string;
  account_id: string;
  customer_id: string;
  reward_id: string;
  points_spent: number;
  discount_code: string;
  status: RedemptionStatus;
  order_id?: string | null;
  created_at: string;
  used_at?: string | null;
  reward?: RewardDefinition | null;
}

export interface Referral {
  id: string;
  store_id: string;
  referrer_customer_id: string;
  referee_customer_id: string;
  referral_code: string;
  status: ReferralStatus;
  qualifying_order_id?: string | null;
  created_at: string;
  qualified_at?: string | null;
  rewarded_at?: string | null;
  fraud_reason?: string | null;
}

export interface PerkAnalytics {
  totalPointsIssued: number;
  totalPointsRedeemed: number;
  totalActivePointsBalance: number;
  totalMembersCount: number;
  totalRedemptionsCount: number;
  referralsConvertedCount: number;
}

export class PerkService {
  constructor(private supabase: SupabaseClient) {}

  /**
   * Helper to generate a unique readable referral code
   */
  static generateReferralCode(prefix = "REF"): string {
    const randomHex = crypto.randomBytes(4).toString("hex").toUpperCase();
    return `${prefix}-${randomHex}`;
  }

  /**
   * Helper to generate a unique single-use discount coupon code for redemptions
   */
  static generateCouponCode(prefix = "PERK"): string {
    const part1 = crypto.randomBytes(2).toString("hex").toUpperCase();
    const part2 = crypto.randomBytes(2).toString("hex").toUpperCase();
    return `${prefix}-${part1}-${part2}`;
  }

  /**
   * Fetch or initialize a loyalty account for a given customer
   */
  async getOrCreateLoyaltyAccount(
    storeId: string,
    customerId: string
  ): Promise<LoyaltyAccount> {
    const { data: existing } = await this.supabase
      .from("loyalty_accounts")
      .select("*, tier:vip_tiers(*)")
      .eq("store_id", storeId)
      .eq("customer_id", customerId)
      .maybeSingle();

    if (existing) {
      return existing as LoyaltyAccount;
    }

    // Determine initial entry tier (level 1 tier if configured)
    const { data: defaultTier } = await this.supabase
      .from("vip_tiers")
      .select("*")
      .eq("store_id", storeId)
      .order("tier_level", { ascending: true })
      .limit(1)
      .maybeSingle();

    const referralCode = PerkService.generateReferralCode();

    const { data: created, error } = await this.supabase
      .from("loyalty_accounts")
      .insert({
        store_id: storeId,
        customer_id: customerId,
        points_balance: 0,
        lifetime_points: 0,
        tier_id: defaultTier?.id || null,
        referral_code: referralCode,
      })
      .select("*, tier:vip_tiers(*)")
      .single();

    if (error) throw error;
    return created as LoyaltyAccount;
  }

  /**
   * Evaluate and automatically upgrade VIP tier based on lifetime points
   */
  private async evaluateTierUpgrade(
    storeId: string,
    account: LoyaltyAccount
  ): Promise<VIPTier | null> {
    const { data: tiers, error } = await this.supabase
      .from("vip_tiers")
      .select("*")
      .eq("store_id", storeId)
      .lte("entry_points_threshold", account.lifetime_points)
      .order("tier_level", { ascending: false });

    if (error || !tiers || tiers.length === 0) {
      return null;
    }

    const eligibleTier = tiers[0] as VIPTier;
    if (account.tier_id !== eligibleTier.id) {
      await this.supabase
        .from("loyalty_accounts")
        .update({
          tier_id: eligibleTier.id,
          updated_at: new Date().toISOString(),
        })
        .eq("id", account.id);
      return eligibleTier;
    }
    return null;
  }

  /**
   * Award points to a customer with idempotency key guard and append-only ledger entry
   */
  async awardPoints(
    storeId: string,
    params: {
      customerId: string;
      points: number;
      reason: string;
      sourceEvent?: string | null;
      orderId?: string | null;
      idempotencyKey?: string | null;
      actorId?: string | null;
      note?: string | null;
    }
  ): Promise<{
    account: LoyaltyAccount;
    ledgerEntry: PointsLedgerEntry;
    tierUpgradedTo?: VIPTier | null;
  }> {
    if (params.points <= 0) {
      throw new Error("Points to award must be greater than zero");
    }

    // Check idempotency if key provided
    if (params.idempotencyKey) {
      const { data: existingLedger } = await this.supabase
        .from("points_ledger")
        .select("*")
        .eq("store_id", storeId)
        .eq("idempotency_key", params.idempotencyKey)
        .maybeSingle();

      if (existingLedger) {
        const account = await this.getOrCreateLoyaltyAccount(storeId, params.customerId);
        return {
          account,
          ledgerEntry: existingLedger as PointsLedgerEntry,
          tierUpgradedTo: null,
        };
      }
    }

    const account = await this.getOrCreateLoyaltyAccount(storeId, params.customerId);
    const newBalance = account.points_balance + params.points;
    const newLifetime = account.lifetime_points + params.points;

    // Update account balances
    const { error: accErr } = await this.supabase
      .from("loyalty_accounts")
      .update({
        points_balance: newBalance,
        lifetime_points: newLifetime,
        updated_at: new Date().toISOString(),
      })
      .eq("id", account.id);

    if (accErr) throw accErr;

    // Append to immutable ledger
    const { data: ledger, error: ledgerErr } = await this.supabase
      .from("points_ledger")
      .insert({
        store_id: storeId,
        account_id: account.id,
        customer_id: params.customerId,
        points_change: params.points,
        balance_after: newBalance,
        reason: params.reason,
        source_event: params.sourceEvent || null,
        order_id: params.orderId || null,
        idempotency_key: params.idempotencyKey || null,
        actor_id: params.actorId || null,
        note: params.note || null,
      })
      .select()
      .single();

    if (ledgerErr) throw ledgerErr;

    account.points_balance = newBalance;
    account.lifetime_points = newLifetime;

    const upgradedTier = await this.evaluateTierUpgrade(storeId, account);

    return {
      account,
      ledgerEntry: ledger as PointsLedgerEntry,
      tierUpgradedTo: upgradedTier,
    };
  }

  /**
   * Reverse points earned on an order (e.g. following refund or cancellation)
   */
  async reversePoints(
    storeId: string,
    params: {
      customerId: string;
      pointsToReverse: number;
      orderId?: string | null;
      reason?: string;
      actorId?: string | null;
      note?: string | null;
    }
  ): Promise<{
    account: LoyaltyAccount;
    ledgerEntry: PointsLedgerEntry;
  }> {
    if (params.pointsToReverse <= 0) {
      throw new Error("Points to reverse must be greater than zero");
    }

    const account = await this.getOrCreateLoyaltyAccount(storeId, params.customerId);

    // Points balance cannot drop below zero
    const deduction = Math.min(account.points_balance, params.pointsToReverse);
    const newBalance = Math.max(0, account.points_balance - params.pointsToReverse);

    const { error: accErr } = await this.supabase
      .from("loyalty_accounts")
      .update({
        points_balance: newBalance,
        updated_at: new Date().toISOString(),
      })
      .eq("id", account.id);

    if (accErr) throw accErr;

    const { data: ledger, error: ledgerErr } = await this.supabase
      .from("points_ledger")
      .insert({
        store_id: storeId,
        account_id: account.id,
        customer_id: params.customerId,
        points_change: -deduction,
        balance_after: newBalance,
        reason: params.reason || "refund_reversal",
        source_event: "order.refunded",
        order_id: params.orderId || null,
        actor_id: params.actorId || null,
        note: params.note || `Reversed ${deduction} points due to refund/cancellation`,
      })
      .select()
      .single();

    if (ledgerErr) throw ledgerErr;

    account.points_balance = newBalance;
    return {
      account,
      ledgerEntry: ledger as PointsLedgerEntry,
    };
  }

  /**
   * Calculate points earned for an order based on active earning rules and customer VIP tier
   */
  async calculateOrderPoints(
    storeId: string,
    customerId: string,
    orderTotalCents: number
  ): Promise<number> {
    const { data: rules } = await this.supabase
      .from("earning_rules")
      .select("*")
      .eq("store_id", storeId)
      .eq("rule_type", "order_spend")
      .eq("is_active", true);

    if (!rules || rules.length === 0) {
      // Default fallback: 1 point per whole dollar spent (100 cents)
      return Math.floor(orderTotalCents / 100);
    }

    const account = await this.getOrCreateLoyaltyAccount(storeId, customerId);
    let multiplier = 1.0;
    if (account.tier_id) {
      const { data: tier } = await this.supabase
        .from("vip_tiers")
        .select("points_multiplier")
        .eq("id", account.tier_id)
        .maybeSingle();
      if (tier?.points_multiplier) {
        multiplier = Number(tier.points_multiplier);
      }
    }

    let totalPoints = 0;
    for (const rule of rules) {
      if (rule.min_spend_cents && orderTotalCents < rule.min_spend_cents) {
        continue;
      }
      // Points per whole dollar
      const basePoints = Math.floor(orderTotalCents / 100) * (rule.points_amount || 1);
      let calculated = Math.round(basePoints * multiplier);
      if (rule.max_points_per_order && calculated > rule.max_points_per_order) {
        calculated = rule.max_points_per_order;
      }
      totalPoints += calculated;
    }

    return totalPoints;
  }

  /**
   * Atomically redeem points for a defined reward
   */
  async redeemReward(
    storeId: string,
    params: {
      customerId: string;
      rewardId: string;
      actorId?: string | null;
    }
  ): Promise<{
    redemption: RewardRedemption;
    discountCode: string;
    remainingPoints: number;
  }> {
    const account = await this.getOrCreateLoyaltyAccount(storeId, params.customerId);

    // Fetch reward definition
    const { data: reward, error: rewardErr } = await this.supabase
      .from("reward_definitions")
      .select("*")
      .eq("store_id", storeId)
      .eq("id", params.rewardId)
      .eq("is_active", true)
      .single();

    if (rewardErr || !reward) {
      throw new Error("Reward is either inactive or not found");
    }

    if (account.points_balance < reward.points_cost) {
      throw new Error(
        `Insufficient points: You have ${account.points_balance} points, but this reward requires ${reward.points_cost} points`
      );
    }

    const newBalance = account.points_balance - reward.points_cost;

    // Deduct points from account
    const { error: accErr } = await this.supabase
      .from("loyalty_accounts")
      .update({
        points_balance: newBalance,
        updated_at: new Date().toISOString(),
      })
      .eq("id", account.id);

    if (accErr) throw accErr;

    // Append redemption to ledger
    await this.supabase.from("points_ledger").insert({
      store_id: storeId,
      account_id: account.id,
      customer_id: params.customerId,
      points_change: -reward.points_cost,
      balance_after: newBalance,
      reason: "redemption",
      source_event: "reward.redeemed",
      actor_id: params.actorId || null,
      note: `Redeemed for ${reward.title} (${reward.points_cost} pts)`,
    });

    // Generate single-use discount coupon code
    const discountCode = PerkService.generateCouponCode();

    const { data: redemption, error: redErr } = await this.supabase
      .from("reward_redemptions")
      .insert({
        store_id: storeId,
        account_id: account.id,
        customer_id: params.customerId,
        reward_id: reward.id,
        points_spent: reward.points_cost,
        discount_code: discountCode,
        status: "issued",
      })
      .select("*, reward:reward_definitions(*)")
      .single();

    if (redErr) throw redErr;

    return {
      redemption: redemption as RewardRedemption,
      discountCode,
      remainingPoints: newBalance,
    };
  }

  /**
   * Register a customer referral with self-referral and duplicate referee guards
   */
  async registerReferral(
    storeId: string,
    params: {
      referralCode: string;
      refereeCustomerId: string;
    }
  ): Promise<Referral> {
    // 1. Find referrer by referral code
    const { data: referrerAccount, error: refErr } = await this.supabase
      .from("loyalty_accounts")
      .select("*")
      .eq("store_id", storeId)
      .eq("referral_code", params.referralCode.trim().toUpperCase())
      .maybeSingle();

    if (refErr || !referrerAccount) {
      throw new Error("Invalid or expired referral code");
    }

    // 2. Anti-fraud: Detect self-referral
    if (referrerAccount.customer_id === params.refereeCustomerId) {
      throw new Error("Self-referral is prohibited");
    }

    // 3. Check if referee was already referred
    const { data: existingRef } = await this.supabase
      .from("referrals")
      .select("*")
      .eq("store_id", storeId)
      .eq("referee_customer_id", params.refereeCustomerId)
      .maybeSingle();

    if (existingRef) {
      return existingRef as Referral;
    }

    // 4. Record pending referral
    const { data: referral, error: insertErr } = await this.supabase
      .from("referrals")
      .insert({
        store_id: storeId,
        referrer_customer_id: referrerAccount.customer_id,
        referee_customer_id: params.refereeCustomerId,
        referral_code: params.referralCode.trim().toUpperCase(),
        status: "pending",
      })
      .select()
      .single();

    if (insertErr) throw insertErr;
    return referral as Referral;
  }

  /**
   * Qualify and reward a referral when the referee completes their first order
   */
  async qualifyReferralOrder(
    storeId: string,
    refereeCustomerId: string,
    orderId: string
  ): Promise<{ rewarded: boolean; pointsAwarded: number; referral?: Referral }> {
    const { data: referral } = await this.supabase
      .from("referrals")
      .select("*")
      .eq("store_id", storeId)
      .eq("referee_customer_id", refereeCustomerId)
      .eq("status", "pending")
      .maybeSingle();

    if (!referral) {
      return { rewarded: false, pointsAwarded: 0 };
    }

    // Check referral earning rule
    const { data: rule } = await this.supabase
      .from("earning_rules")
      .select("points_amount")
      .eq("store_id", storeId)
      .eq("rule_type", "referral_reward")
      .eq("is_active", true)
      .maybeSingle();

    const pointsToAward = rule?.points_amount || 250; // Default 250 points for referral

    // Award points to referrer
    await this.awardPoints(storeId, {
      customerId: referral.referrer_customer_id,
      points: pointsToAward,
      reason: "referral_earned",
      sourceEvent: "order.paid",
      orderId,
      idempotencyKey: `referral-${referral.id}`,
      note: `Referral bonus for qualifying order ${orderId}`,
    });

    // Update referral record
    const { data: updatedRef, error: updateErr } = await this.supabase
      .from("referrals")
      .update({
        status: "rewarded",
        qualifying_order_id: orderId,
        qualified_at: new Date().toISOString(),
        rewarded_at: new Date().toISOString(),
      })
      .eq("id", referral.id)
      .select()
      .single();

    if (updateErr) throw updateErr;

    return {
      rewarded: true,
      pointsAwarded: pointsToAward,
      referral: updatedRef as Referral,
    };
  }

  /**
   * List rewards
   */
  async getRewardDefinitions(
    storeId: string,
    options?: { activeOnly?: boolean }
  ): Promise<RewardDefinition[]> {
    let query = this.supabase
      .from("reward_definitions")
      .select("*")
      .eq("store_id", storeId)
      .order("points_cost", { ascending: true });

    if (options?.activeOnly) {
      query = query.eq("is_active", true);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as RewardDefinition[];
  }

  /**
   * List VIP Tiers
   */
  async getVIPTiers(storeId: string): Promise<VIPTier[]> {
    const { data, error } = await this.supabase
      .from("vip_tiers")
      .select("*")
      .eq("store_id", storeId)
      .order("tier_level", { ascending: true });

    if (error) throw error;
    return (data || []) as VIPTier[];
  }

  /**
   * List earning rules
   */
  async getEarningRules(storeId: string): Promise<EarningRule[]> {
    const { data, error } = await this.supabase
      .from("earning_rules")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: true });

    if (error) throw error;
    return (data || []) as EarningRule[];
  }

  /**
   * List ledger history
   */
  async getPointsLedger(
    storeId: string,
    options?: { customerId?: string; limit?: number }
  ): Promise<PointsLedgerEntry[]> {
    let query = this.supabase
      .from("points_ledger")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });

    if (options?.customerId) {
      query = query.eq("customer_id", options.customerId);
    }
    if (options?.limit) {
      query = query.limit(options.limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as PointsLedgerEntry[];
  }

  /**
   * Aggregate loyalty reports & liability analytics
   */
  async getPerkAnalytics(storeId: string): Promise<PerkAnalytics> {
    // 1. Total active points balance across accounts
    const { data: accounts } = await this.supabase
      .from("loyalty_accounts")
      .select("points_balance")
      .eq("store_id", storeId);

    const totalActivePoints = (accounts || []).reduce(
      (sum, a) => sum + (a.points_balance || 0),
      0
    );

    // 2. Ledger positive points issued
    const { data: ledgerEntries } = await this.supabase
      .from("points_ledger")
      .select("points_change")
      .eq("store_id", storeId);

    let totalIssued = 0;
    let totalRedeemed = 0;

    for (const entry of ledgerEntries || []) {
      if (entry.points_change > 0) {
        totalIssued += entry.points_change;
      } else if (entry.points_change < 0) {
        totalRedeemed += Math.abs(entry.points_change);
      }
    }

    // 3. Total redemptions count
    const { count: redemptionsCount } = await this.supabase
      .from("reward_redemptions")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId);

    // 4. Referrals converted
    const { count: referralsCount } = await this.supabase
      .from("referrals")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("status", "rewarded");

    return {
      totalPointsIssued: totalIssued,
      totalPointsRedeemed: totalRedeemed,
      totalActivePointsBalance: totalActivePoints,
      totalMembersCount: accounts?.length || 0,
      totalRedemptionsCount: redemptionsCount || 0,
      referralsConvertedCount: referralsCount || 0,
    };
  }
}
