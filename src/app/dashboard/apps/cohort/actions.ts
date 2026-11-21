"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import {
  CohortService,
  CustomerSegment,
  SegmentRuleTree,
  SegmentType,
  RFMCategory,
  SegmentStatus,
  CustomerEvaluationData,
} from "@/lib/apps/cohort/service";

async function verifyInstallation(storeId?: string) {
  const { storeId: ctxStoreId, client, ctx } = await getStoreAndClient();
  const targetStoreId = storeId || ctxStoreId;
  const appService = new AppMarketService(client);
  const installed = await appService.isAppInstalled(targetStoreId, "cohort");
  if (!installed) {
    throw new Error("Cohort application is not installed on this store");
  }
  return { supabase: client, appService, storeId: targetStoreId, userId: ctx.userId };
}

export async function getCohortOverviewAction(storeId?: string) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new CohortService(supabase);
    const analytics = await service.getCohortAnalytics(targetStoreId);
    const templates = CohortService.getRFMTemplates();

    return {
      success: true as const,
      analytics,
      templates,
    };
  } catch (error: any) {
    return { success: false as const, error: error.message };
  }
}

export async function createSegmentAction(
  storeId: string,
  params: {
    name: string;
    description?: string | null;
    segmentType?: SegmentType;
    rfmCategory?: RFMCategory | null;
    rules: SegmentRuleTree;
  }
): Promise<
  | { success: true; segment: CustomerSegment }
  | { success: false; error: string; segment?: undefined }
> {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new CohortService(supabase);
    const segment = await service.createSegment(targetStoreId, params);
    return { success: true, segment };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function updateSegmentAction(
  storeId: string,
  segmentId: string,
  params: Partial<{
    name: string;
    description: string | null;
    rules: SegmentRuleTree;
    status: SegmentStatus;
  }>
): Promise<
  | { success: true; segment: CustomerSegment }
  | { success: false; error: string; segment?: undefined }
> {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new CohortService(supabase);
    const segment = await service.updateSegment(targetStoreId, segmentId, params);
    return { success: true, segment };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function recomputeSegmentAction(
  storeId: string,
  segmentId: string
): Promise<
  | { success: true; memberCount: number; snapshotVersion: number }
  | { success: false; error: string; memberCount?: undefined; snapshotVersion?: undefined }
> {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new CohortService(supabase);

    // Fetch customer profiles and completed orders to compute metrics
    const { data: customers } = await supabase
      .from("customer_profiles")
      .select("id, email")
      .eq("store_id", targetStoreId);

    const { data: orders } = await supabase
      .from("orders")
      .select("customer_id, total_amount_cents, created_at, status")
      .eq("store_id", targetStoreId)
      .eq("status", "paid");

    const ordersByCustomer: Record<string, { count: number; spend: number; lastOrder: string }> = {};
    for (const ord of orders || []) {
      if (!ord.customer_id) continue;
      if (!ordersByCustomer[ord.customer_id]) {
        ordersByCustomer[ord.customer_id] = { count: 0, spend: 0, lastOrder: ord.created_at };
      }
      ordersByCustomer[ord.customer_id].count += 1;
      ordersByCustomer[ord.customer_id].spend += ord.total_amount_cents || 0;
      if (new Date(ord.created_at) > new Date(ordersByCustomer[ord.customer_id].lastOrder)) {
        ordersByCustomer[ord.customer_id].lastOrder = ord.created_at;
      }
    }

    const customerDataSet: CustomerEvaluationData[] = (customers || []).map((c) => {
      const stats = ordersByCustomer[c.id] || { count: 0, spend: 0, lastOrder: "" };
      let daysAgo = 999;
      if (stats.lastOrder) {
        daysAgo = Math.floor((Date.now() - new Date(stats.lastOrder).getTime()) / (1000 * 60 * 60 * 24));
      }
      return {
        id: c.id,
        email: c.email,
        order_count: stats.count,
        total_spend_cents: stats.spend,
        last_order_days_ago: stats.lastOrder ? daysAgo : null,
        avg_order_value_cents: stats.count > 0 ? Math.round(stats.spend / stats.count) : 0,
        marketing_consent: true,
      };
    });

    const res = await service.recomputeSegmentMembers(targetStoreId, segmentId, customerDataSet);
    return {
      success: true,
      memberCount: res.memberCount,
      snapshotVersion: res.snapshotVersion,
    };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
