"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import {
  ReturnService,
  ReturnCase,
  ReturnStatus,
  ResolutionType,
  RestockDisposition,
  ReturnPolicy,
} from "@/lib/apps/return/service";

async function verifyInstallation(storeId?: string) {
  const { storeId: ctxStoreId, client, ctx } = await getStoreAndClient();
  const targetStoreId = storeId || ctxStoreId;
  const appService = new AppMarketService(client);
  const installed = await appService.isAppInstalled(targetStoreId, "return");
  if (!installed) {
    throw new Error("Return application is not installed on this store");
  }
  return { supabase: client, appService, storeId: targetStoreId, userId: ctx.userId };
}

export async function getReturnOverviewAction(storeId?: string) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new ReturnService(supabase);
    const [cases, policy, analytics] = await Promise.all([
      service.getReturnCases(targetStoreId, { limit: 50 }),
      service.getOrCreatePolicy(targetStoreId),
      service.getReturnAnalytics(targetStoreId),
    ]);

    return {
      success: true as const,
      cases,
      policy,
      analytics,
    };
  } catch (error: any) {
    return { success: false as const, error: error.message };
  }
}

export async function transitionReturnCaseAction(
  storeId: string,
  caseId: string,
  params: {
    nextStatus: ReturnStatus;
    resolutionType?: ResolutionType;
    restockDisposition?: RestockDisposition;
    merchantNote?: string | null;
  }
): Promise<
  | { success: true; returnCase: ReturnCase }
  | { success: false; error: string; returnCase?: undefined }
> {
  try {
    const { supabase, storeId: targetStoreId, userId } = await verifyInstallation(storeId);
    const service = new ReturnService(supabase);
    const returnCase = await service.transitionCaseStatus(targetStoreId, caseId, {
      ...params,
      actorId: userId,
    });
    return { success: true, returnCase };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function updateReturnPolicyAction(
  storeId: string,
  params: Partial<Omit<ReturnPolicy, "id" | "store_id" | "created_at" | "updated_at">>
): Promise<
  | { success: true; policy: ReturnPolicy }
  | { success: false; error: string; policy?: undefined }
> {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const { data, error } = await supabase
      .from("return_policies")
      .update({
        ...params,
        updated_at: new Date().toISOString(),
      })
      .eq("store_id", targetStoreId)
      .select()
      .single();

    if (error) throw error;
    return { success: true, policy: data as ReturnPolicy };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
