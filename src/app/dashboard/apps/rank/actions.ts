"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { RankAppService, SeoAuditIssue, SeoRedirectRecord, SeoSettingsRecord } from "@/lib/apps/rank/service";
import { revalidatePath } from "next/cache";

export interface RankAppState {
  settings: SeoSettingsRecord | null;
  redirects: SeoRedirectRecord[];
  metadataCount: number;
  audit: {
    scannedItems: number;
    issues: SeoAuditIssue[];
    summary: { criticalCount: number; warningCount: number; passedCount: number };
  };
  sitemapXmlPreview: string;
}

export async function getRankDataAction(): Promise<RankAppState> {
  const { storeId, client, ctx } = await getStoreAndClient();
  const service = new RankAppService(client);

  const [overview, audit, sitemap] = await Promise.all([
    service.getSeoOverview(storeId),
    service.runTechnicalAudit(storeId),
    service.generateXmlSitemap(storeId, `https://${ctx.storeSlug || "store"}.zainaxes.com`),
  ]);

  return {
    settings: overview.settings,
    redirects: overview.redirects,
    metadataCount: overview.metadataCount,
    audit,
    sitemapXmlPreview: sitemap,
  };
}

export async function saveRedirectAction(params: {
  sourcePath: string;
  targetPath: string;
  statusCode?: number;
}): Promise<{ success: boolean; message: string }> {
  try {
    const { storeId, client } = await getStoreAndClient();
    const service = new RankAppService(client);

    await service.saveRedirect(storeId, params);
    revalidatePath("/dashboard/apps/rank");
    return { success: true, message: `Redirect from "${params.sourcePath}" to "${params.targetPath}" created.` };
  } catch (error: any) {
    return { success: false, message: error?.message || "Failed to save redirect rule." };
  }
}

export async function deleteRedirectAction(redirectId: string): Promise<{ success: boolean; message: string }> {
  try {
    const { storeId, client } = await getStoreAndClient();
    const service = new RankAppService(client);

    await service.deleteRedirect(storeId, redirectId);
    revalidatePath("/dashboard/apps/rank");
    return { success: true, message: "Redirect deleted successfully." };
  } catch (error: any) {
    return { success: false, message: error?.message || "Failed to delete redirect." };
  }
}

export async function saveSeoSettingsAction(params: {
  robotsTxtCustom?: string;
  enableSitemap?: boolean;
  enableJsonLd?: boolean;
  organizationLegalName?: string;
}): Promise<{ success: boolean; message: string }> {
  try {
    const { storeId, client } = await getStoreAndClient();
    const service = new RankAppService(client);

    await service.saveSettings(storeId, params);
    revalidatePath("/dashboard/apps/rank");
    return { success: true, message: "SEO settings saved successfully." };
  } catch (error: any) {
    return { success: false, message: error?.message || "Failed to save SEO settings." };
  }
}

export async function saveMetadataAction(params: {
  resourceType: "product" | "collection" | "page" | "store_default";
  resourceId: string;
  title?: string;
  description?: string;
  canonicalUrl?: string;
  noIndex?: boolean;
  noFollow?: boolean;
  ogImageUrl?: string;
}): Promise<{ success: boolean; message: string }> {
  try {
    const { storeId, client } = await getStoreAndClient();
    const service = new RankAppService(client);

    await service.saveMetadata(storeId, params);
    revalidatePath("/dashboard/apps/rank");
    return { success: true, message: "Metadata updated successfully." };
  } catch (error: any) {
    return { success: false, message: error?.message || "Failed to update metadata." };
  }
}
