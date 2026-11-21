"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import {
  MatchService,
  RecommendationRule,
  PlacementType,
  RecommendationStrategy,
} from "@/lib/apps/match/service";

async function verifyInstallation(storeId?: string) {
  const { storeId: ctxStoreId, client } = await getStoreAndClient();
  const targetStoreId = storeId || ctxStoreId;
  const appService = new AppMarketService(client);
  const installed = await appService.isAppInstalled(targetStoreId, "match");
  if (!installed) {
    throw new Error("Match application is not installed on this store");
  }
  return { supabase: client, appService, storeId: targetStoreId };
}

export async function getMatchOverviewAction(storeId?: string) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new MatchService(supabase);
    const [rules, analytics] = await Promise.all([
      service.getRules(targetStoreId),
      service.getMatchAnalytics(targetStoreId),
    ]);

    return {
      success: true,
      rules,
      analytics,
    };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function createRuleAction(
  storeId: string,
  params: {
    title: string;
    placement_type: PlacementType;
    strategy: RecommendationStrategy;
    pinned_product_ids?: string[];
    excluded_product_ids?: string[];
    fallback_category_id?: string | null;
    limit_count?: number;
    is_active?: boolean;
  }
) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new MatchService(supabase);
    const created = await service.createRule(targetStoreId, params);
    return { success: true, rule: created };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function updateRuleAction(
  storeId: string,
  ruleId: string,
  updates: Partial<RecommendationRule>
) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new MatchService(supabase);
    const updated = await service.updateRule(targetStoreId, ruleId, updates);
    return { success: true, rule: updated };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function deleteRuleAction(storeId: string, ruleId: string) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new MatchService(supabase);
    await service.deleteRule(targetStoreId, ruleId);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function rebuildCoPurchaseIndexAction(storeId: string): Promise<{ success: boolean; pairsIndexed: number; error?: string }> {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new MatchService(supabase);
    const result = await service.rebuildCoPurchaseMatrix(targetStoreId);
    return { success: true, pairsIndexed: result.pairsIndexed };
  } catch (error: any) {
    return { success: false, pairsIndexed: 0, error: error.message };
  }
}

export async function getStorefrontRecommendationsAction(
  storeId: string,
  options: {
    currentProductId?: string;
    categoryId?: string;
    placementType: PlacementType;
    limit?: number;
  }
) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new MatchService(supabase);
    const recommendations = await service.getRecommendations(targetStoreId, options);
    return { success: true, recommendations };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
