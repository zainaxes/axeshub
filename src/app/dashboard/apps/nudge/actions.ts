"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import {
  NudgeService,
  ConversionWidget,
  WidgetType,
  TargetDevice,
  TargetPages,
} from "@/lib/apps/nudge/service";

async function verifyInstallation(storeId?: string) {
  const { storeId: ctxStoreId, client } = await getStoreAndClient();
  const targetStoreId = storeId || ctxStoreId;
  const appService = new AppMarketService(client);
  const installed = await appService.isAppInstalled(targetStoreId, "nudge");
  if (!installed) {
    throw new Error("Nudge application is not installed on this store");
  }
  return { supabase: client, appService, storeId: targetStoreId };
}

export async function getNudgeOverviewAction(storeId?: string) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new NudgeService(supabase);
    const [widgets, sizeGuides, analytics] = await Promise.all([
      service.getWidgets(targetStoreId),
      service.getSizeGuides(targetStoreId),
      service.getNudgeAnalytics(targetStoreId),
    ]);

    return {
      success: true,
      widgets,
      sizeGuides,
      analytics,
    };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function createWidgetAction(
  storeId: string,
  params: {
    widget_type: WidgetType;
    title: string;
    settings?: Record<string, any>;
    is_enabled?: boolean;
    target_device?: TargetDevice;
    target_pages?: TargetPages;
  }
) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new NudgeService(supabase);
    const created = await service.createWidget(targetStoreId, params);
    return { success: true, widget: created };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function updateWidgetAction(
  storeId: string,
  widgetId: string,
  updates: Partial<ConversionWidget>
) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new NudgeService(supabase);
    const updated = await service.updateWidget(targetStoreId, widgetId, updates);
    return { success: true, widget: updated };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function deleteWidgetAction(storeId: string, widgetId: string) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new NudgeService(supabase);
    await service.deleteWidget(targetStoreId, widgetId);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function createSizeGuideAction(
  storeId: string,
  params: {
    title: string;
    columns: string[];
    rows: Array<Record<string, string>>;
  }
) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new NudgeService(supabase);
    const guide = await service.createSizeGuide(targetStoreId, params);
    return { success: true, guide };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function calculateShippingThresholdAction(
  storeId: string,
  cartTotalCents: number
) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new NudgeService(supabase);
    const result = await service.calculateShippingThreshold(targetStoreId, cartTotalCents);
    return { success: true, ...result };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
