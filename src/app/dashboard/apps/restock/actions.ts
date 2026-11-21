"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { RestockService } from "@/lib/apps/restock/service";

async function verifyInstallation(storeId?: string) {
  const { storeId: ctxStoreId, client } = await getStoreAndClient();
  const targetStoreId = storeId || ctxStoreId;
  const appService = new AppMarketService(client);
  const installed = await appService.isAppInstalled(targetStoreId, "restock");
  if (!installed) {
    throw new Error("Restock application is not installed on this store");
  }
  return { supabase: client, appService, storeId: targetStoreId };
}

export async function getRestockOverviewAction(
  storeId?: string,
  statusFilter?: string
) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new RestockService(supabase);
    const [waitlist, analytics] = await Promise.all([
      service.getWaitlist(targetStoreId, { status: statusFilter }),
      service.getRestockAnalytics(targetStoreId),
    ]);

    return {
      success: true,
      waitlist,
      analytics,
    };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function triggerManualRestockAction(
  storeId: string,
  productId: string,
  variantId: string | null,
  inventoryCount: number
): Promise<{ success: boolean; cycleId: string | null; notifiedCount: number; error?: string }> {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new RestockService(supabase);
    const result = await service.triggerRestockCycle(
      targetStoreId,
      productId,
      variantId,
      inventoryCount
    );
    return { success: true, cycleId: result.cycleId, notifiedCount: result.notifiedCount };
  } catch (error: any) {
    return { success: false, cycleId: null, notifiedCount: 0, error: error.message };
  }
}

export async function submitWaitlistSubscriptionAction(
  storeId: string,
  params: {
    productId: string;
    variantId?: string | null;
    customerId?: string | null;
    email: string;
    channel?: "email" | "sms";
  }
) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new RestockService(supabase);
    const subscription = await service.subscribe(targetStoreId, params);
    return { success: true, subscription };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function unsubscribeRestockAction(token: string) {
  try {
    const { client } = await getStoreAndClient();
    const service = new RestockService(client);
    const ok = await service.unsubscribe(token);
    return { success: ok };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
