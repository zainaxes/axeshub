"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { PocketService, PwaConfig } from "@/lib/apps/pocket/service";

async function verifyInstallation(storeId?: string) {
  const { storeId: ctxStoreId, client } = await getStoreAndClient();
  const targetStoreId = storeId || ctxStoreId;
  const appService = new AppMarketService(client);
  const installed = await appService.isAppInstalled(targetStoreId, "pocket");
  if (!installed) {
    throw new Error("Pocket application is not installed on this store");
  }
  return { supabase: client, appService, storeId: targetStoreId };
}

export async function getPwaOverviewAction(storeId: string) {
  try {
    const { supabase } = await verifyInstallation(storeId);
    const service = new PocketService(supabase);
    const [config, diagnostics, analytics, manifest] = await Promise.all([
      service.getConfig(storeId),
      service.runDiagnostics(storeId),
      service.getPwaAnalytics(storeId),
      service.generateWebManifest(storeId),
    ]);

    return {
      success: true,
      config,
      diagnostics,
      analytics,
      manifest,
    };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function updatePwaConfigAction(
  storeId: string,
  updates: Partial<PwaConfig>
) {
  try {
    const { supabase } = await verifyInstallation(storeId);
    const service = new PocketService(supabase);
    const updated = await service.updateConfig(storeId, updates);
    const diagnostics = await service.runDiagnostics(storeId);
    const manifest = await service.generateWebManifest(storeId);

    return {
      success: true,
      config: updated,
      diagnostics,
      manifest,
    };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function bumpCacheVersionAction(storeId: string) {
  try {
    const { supabase } = await verifyInstallation(storeId);
    const service = new PocketService(supabase);
    const newVersion = await service.bumpCacheVersion(storeId);
    return { success: true, cacheVersion: newVersion };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function runPwaAuditAction(storeId: string) {
  try {
    const { supabase } = await verifyInstallation(storeId);
    const service = new PocketService(supabase);
    const diagnostics = await service.runDiagnostics(storeId);
    return { success: true, diagnostics };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
