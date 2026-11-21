"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { APP_LIST, getAppBySlug } from "@/lib/apps/registry";
import type { AppDefinition, StoreAppInstallationRecord, AppAuditEventRecord } from "@/lib/apps/types";
import { revalidatePath } from "next/cache";

export interface AppMarketState {
  apps: AppDefinition[];
  installedMap: Record<string, StoreAppInstallationRecord>;
}

export async function getAppMarketStateAction(): Promise<AppMarketState> {
  const { storeId, client } = await getStoreAndClient();
  const service = new AppMarketService(client);
  const installedMap = await service.getInstalledAppsMap(storeId);

  return {
    apps: APP_LIST,
    installedMap,
  };
}

export async function getAppDetailAction(slug: string): Promise<{
  app: AppDefinition | null;
  installation: StoreAppInstallationRecord | null;
  auditEvents: AppAuditEventRecord[];
}> {
  const { storeId, client } = await getStoreAndClient();
  const service = new AppMarketService(client);

  const app = getAppBySlug(slug) || null;
  const installation = await service.getInstallation(storeId, slug);
  const auditEvents = await service.getAuditEvents(storeId, slug);

  return {
    app,
    installation,
    auditEvents,
  };
}

export async function installAppAction(slug: string): Promise<{ success: boolean; message: string }> {
  try {
    const { storeId, client, userId } = await getStoreAndClient();
    const service = new AppMarketService(client);

    const result = await service.installApp(storeId, slug, userId);
    revalidatePath("/dashboard/apps");
    revalidatePath(`/dashboard/apps/${slug}`);
    return result;
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || "Failed to install app.",
    };
  }
}

export async function uninstallAppAction(slug: string): Promise<{ success: boolean; message: string }> {
  try {
    const { storeId, client, userId } = await getStoreAndClient();
    const service = new AppMarketService(client);

    const result = await service.uninstallApp(storeId, slug, userId);
    revalidatePath("/dashboard/apps");
    revalidatePath(`/dashboard/apps/${slug}`);
    return result;
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || "Failed to uninstall app.",
    };
  }
}

export async function updateAppSettingsAction(
  slug: string,
  settings: Record<string, any>
): Promise<{ success: boolean; message: string }> {
  try {
    const { storeId, client, userId } = await getStoreAndClient();
    const service = new AppMarketService(client);

    const result = await service.updateAppSettings(storeId, slug, settings, userId);
    revalidatePath(`/dashboard/apps/${slug}`);
    return result;
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || "Failed to update settings.",
    };
  }
}
