"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import {
  PerkService,
  EarningRuleType,
  RewardType,
  VIPTier,
  RewardDefinition,
  EarningRule,
} from "@/lib/apps/perk/service";

async function verifyInstallation(storeId?: string) {
  const { storeId: ctxStoreId, client, ctx } = await getStoreAndClient();
  const targetStoreId = storeId || ctxStoreId;
  const appService = new AppMarketService(client);
  const installed = await appService.isAppInstalled(targetStoreId, "perk");
  if (!installed) {
    throw new Error("Perk application is not installed on this store");
  }
  return { supabase: client, appService, storeId: targetStoreId, userId: ctx.userId };
}

export async function getPerkOverviewAction(storeId?: string) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new PerkService(supabase);
    const [tiers, rules, rewards, ledger, analytics] = await Promise.all([
      service.getVIPTiers(targetStoreId),
      service.getEarningRules(targetStoreId),
      service.getRewardDefinitions(targetStoreId),
      service.getPointsLedger(targetStoreId, { limit: 25 }),
      service.getPerkAnalytics(targetStoreId),
    ]);

    return {
      success: true as const,
      tiers,
      rules,
      rewards,
      ledger,
      analytics,
    };
  } catch (error: any) {
    return { success: false as const, error: error.message };
  }
}

export async function awardPointsAction(
  storeId: string,
  params: {
    customerId: string;
    points: number;
    reason: string;
    note?: string | null;
  }
) {
  try {
    const { supabase, storeId: targetStoreId, userId } = await verifyInstallation(storeId);
    const service = new PerkService(supabase);
    const result = await service.awardPoints(targetStoreId, {
      ...params,
      actorId: userId,
    });
    return { success: true as const, result };
  } catch (error: any) {
    return { success: false as const, error: error.message };
  }
}

export async function createRewardDefinitionAction(
  storeId: string,
  params: {
    title: string;
    pointsCost: number;
    rewardType: RewardType;
    discountValueCents?: number;
    discountPercent?: number;
    minOrderCents?: number;
  }
) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const { data, error } = await supabase
      .from("reward_definitions")
      .insert({
        store_id: targetStoreId,
        title: params.title.trim(),
        points_cost: params.pointsCost,
        reward_type: params.rewardType,
        discount_value_cents: params.discountValueCents || 0,
        discount_percent: params.discountPercent || 0,
        min_order_cents: params.minOrderCents || 0,
        is_active: true,
      })
      .select()
      .single();

    if (error) throw error;
    return { success: true as const, reward: data as RewardDefinition };
  } catch (error: any) {
    return { success: false as const, error: error.message };
  }
}

export async function createVIPTierAction(
  storeId: string,
  params: {
    name: string;
    tierLevel: number;
    entryPointsThreshold: number;
    perksSummary?: string | null;
    pointsMultiplier?: number;
  }
) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const { data, error } = await supabase
      .from("vip_tiers")
      .insert({
        store_id: targetStoreId,
        name: params.name.trim(),
        tier_level: params.tierLevel,
        entry_points_threshold: params.entryPointsThreshold,
        perks_summary: params.perksSummary?.trim() || null,
        points_multiplier: params.pointsMultiplier || 1.0,
      })
      .select()
      .single();

    if (error) throw error;
    return { success: true as const, tier: data as VIPTier };
  } catch (error: any) {
    return { success: false as const, error: error.message };
  }
}

export async function createEarningRuleAction(
  storeId: string,
  params: {
    name: string;
    ruleType: EarningRuleType;
    pointsAmount: number;
    minSpendCents?: number;
    maxPointsPerOrder?: number;
  }
) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const { data, error } = await supabase
      .from("earning_rules")
      .insert({
        store_id: targetStoreId,
        name: params.name.trim(),
        rule_type: params.ruleType,
        points_amount: params.pointsAmount,
        min_spend_cents: params.minSpendCents || 0,
        max_points_per_order: params.maxPointsPerOrder || null,
        is_active: true,
      })
      .select()
      .single();

    if (error) throw error;
    return { success: true as const, rule: data as EarningRule };
  } catch (error: any) {
    return { success: false as const, error: error.message };
  }
}
