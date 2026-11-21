"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import {
  CaptureService,
  FormType,
  FormStatus,
  PlacementType,
  TriggerType,
  CaptureForm,
} from "@/lib/apps/capture/service";

async function verifyInstallation(storeId?: string) {
  const { storeId: ctxStoreId, client, ctx } = await getStoreAndClient();
  const targetStoreId = storeId || ctxStoreId;
  const appService = new AppMarketService(client);
  const installed = await appService.isAppInstalled(targetStoreId, "capture");
  if (!installed) {
    throw new Error("Capture application is not installed on this store");
  }
  return { supabase: client, appService, storeId: targetStoreId, userId: ctx.userId };
}

export async function getCaptureOverviewAction(storeId?: string) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new CaptureService(supabase);
    const [forms, analytics] = await Promise.all([
      service.getForms(targetStoreId),
      service.getCaptureAnalytics(targetStoreId),
    ]);

    return {
      success: true as const,
      forms,
      analytics,
    };
  } catch (error: any) {
    return { success: false as const, error: error.message };
  }
}

export async function createFormAction(
  storeId: string,
  params: {
    name: string;
    formType: FormType;
    headline: string;
    subheadline?: string | null;
    buttonText?: string;
    successMessage?: string;
    discountCode?: string | null;
    placementType?: PlacementType;
    triggerType?: TriggerType;
    triggerValue?: number;
  }
): Promise<
  | { success: true; form: CaptureForm }
  | { success: false; error: string; form?: undefined }
> {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new CaptureService(supabase);
    const form = await service.createForm(targetStoreId, params);
    return { success: true, form };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function updateFormAction(
  storeId: string,
  formId: string,
  params: Partial<{
    name: string;
    status: FormStatus;
    headline: string;
    subheadline: string | null;
    button_text: string;
    success_message: string;
    discount_code: string | null;
  }>
): Promise<
  | { success: true; form: CaptureForm }
  | { success: false; error: string; form?: undefined }
> {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new CaptureService(supabase);
    const form = await service.updateForm(targetStoreId, formId, params);
    return { success: true, form };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function exportSubmissionsCSVAction(
  storeId: string,
  formId?: string
): Promise<
  | { success: true; csv: string }
  | { success: false; error: string; csv?: undefined }
> {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new CaptureService(supabase);
    const csv = await service.exportSubmissionsCSV(targetStoreId, formId);
    return { success: true, csv };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
