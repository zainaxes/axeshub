"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import {
  SignalService,
  PushCampaign,
  PushConfig,
} from "@/lib/apps/signal/service";

async function verifyInstallation(storeId?: string) {
  const { storeId: ctxStoreId, client, ctx } = await getStoreAndClient();
  const targetStoreId = storeId || ctxStoreId;
  const appService = new AppMarketService(client);
  const installed = await appService.isAppInstalled(targetStoreId, "signal");
  if (!installed) {
    throw new Error("Signal application is not installed on this store");
  }
  return { supabase: client, appService, storeId: targetStoreId, userId: ctx.userId };
}

export async function getSignalOverviewAction(storeId?: string) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new SignalService(supabase);
    const [config, analytics, campaigns] = await Promise.all([
      service.getOrCreatePushConfig(targetStoreId),
      service.getSignalAnalytics(targetStoreId),
      service.getCampaigns(targetStoreId),
    ]);

    return {
      success: true as const,
      config: {
        ...config,
        vapid_private_key: "REDACTED", // Never expose private key to client
      },
      analytics,
      campaigns,
    };
  } catch (error: any) {
    return { success: false as const, error: error.message };
  }
}

export async function createCampaignAction(
  storeId: string,
  params: {
    title: string;
    body: string;
    targetUrl?: string;
    iconUrl?: string | null;
    segmentId?: string | null;
  }
): Promise<
  | { success: true; campaign: PushCampaign }
  | { success: false; error: string; campaign?: undefined }
> {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new SignalService(supabase);
    const campaign = await service.createCampaign(targetStoreId, params);
    return { success: true, campaign };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function dispatchCampaignAction(
  storeId: string,
  campaignId: string
): Promise<
  | { success: true; targetedCount: number; deliveredCount: number; expiredCount: number }
  | { success: false; error: string; targetedCount?: undefined; deliveredCount?: undefined; expiredCount?: undefined }
> {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new SignalService(supabase);
    const res = await service.dispatchCampaign(targetStoreId, campaignId);
    return { success: true, ...res };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
