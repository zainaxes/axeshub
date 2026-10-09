"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { revalidatePath } from "next/cache";
import { 
  getStoreThemeDocument, 
  saveThemeDraft, 
  publishTheme, 
  applyPresetToDraft,
  activateAndPublishTheme,
  rollbackThemeRevision
} from "@/lib/theme-engine/storage";
import { loadStoreCommerceContext, CommerceContext } from "@/lib/theme-engine/bindings";
import { StoreThemeDocument, PublishedThemeState } from "@/lib/theme-engine/types";
import { AVAILABLE_THEMES } from "@/lib/theme-engine/themes";

export interface ThemeStudioData {
  themeDoc: StoreThemeDocument;
  commerce: CommerceContext;
  availableThemes: typeof AVAILABLE_THEMES;
  storeName: string;
  storeSlug: string;
  error?: string;
}

/**
 * Loads the complete Theme Studio data payload
 */
export async function getThemeStudioData(): Promise<ThemeStudioData> {
  try {
    const { storeId, client } = await getStoreAndClient();

    const [docResult, commerce] = await Promise.all([
      getStoreThemeDocument(storeId, client),
      loadStoreCommerceContext(storeId, client),
    ]);

    return {
      themeDoc: docResult.doc,
      commerce,
      availableThemes: AVAILABLE_THEMES,
      storeName: commerce.store.name,
      storeSlug: commerce.store.slug,
      error: docResult.error,
    };
  } catch (err: any) {
    console.error("getThemeStudioData error:", err);
    throw new Error(err.message || "Failed to load theme studio data.");
  }
}

/**
 * Saves draft configuration without affecting live storefront
 */
export async function saveThemeDraftAction(
  draft: PublishedThemeState
): Promise<{ success: boolean; error?: string }> {
  try {
    const { storeId, client } = await getStoreAndClient();
    return await saveThemeDraft(storeId, draft, client);
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Publishes draft atomically to the live storefront
 */
export async function publishThemeAction(
  stateToPublish: PublishedThemeState,
  note?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { storeId, client, ctx } = await getStoreAndClient();
    const res = await publishTheme(storeId, stateToPublish, client, note);
    if (res.success) {
      if (ctx?.storeSlug) {
        revalidatePath(`/s/${ctx.storeSlug}`);
        revalidatePath(`/s/${ctx.storeSlug}/new-drops`);
      }
      revalidatePath("/dashboard/theme");
    }
    return res;
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Applies a theme preset to the draft
 */
export async function applyPresetAction(
  presetId: string
): Promise<{ success: boolean; draft?: PublishedThemeState; error?: string }> {
  try {
    const { storeId, client } = await getStoreAndClient();
    const res = await applyPresetToDraft(storeId, presetId, client);
    revalidatePath("/dashboard/theme");
    return res;
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * 1-Click Activates and publishes any of the 5 flagship themes live to storefront
 */
export async function activateThemeAction(
  themeId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { storeId, client, ctx } = await getStoreAndClient();
    const res = await activateAndPublishTheme(storeId, themeId, client);
    if (res.success && ctx?.storeSlug) {
      revalidatePath(`/s/${ctx.storeSlug}`);
      revalidatePath(`/s/${ctx.storeSlug}/products`);
      revalidatePath(`/s/${ctx.storeSlug}/shop`);
      revalidatePath(`/s/${ctx.storeSlug}/new-drops`);
      revalidatePath("/dashboard/theme");
    }
    return res;
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Reverts to a previous revision
 */
export async function rollbackRevisionAction(
  revisionId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { storeId, client, ctx } = await getStoreAndClient();
    const res = await rollbackThemeRevision(storeId, revisionId, client);
    if (res.success && ctx?.storeSlug) {
      revalidatePath(`/s/${ctx.storeSlug}`);
      revalidatePath("/dashboard/theme");
    }
    return res;
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Backwards compatibility helper for legacy theme config
 */
export async function saveThemeData(config: any): Promise<{ success: boolean; error?: string }> {
  try {
    const { storeId, client, ctx } = await getStoreAndClient();
    const { error } = await client
      .from("stores")
      .update({ theme_config: config })
      .eq("id", storeId);
    if (error) throw error;
    if (ctx?.storeSlug) revalidatePath(`/s/${ctx.storeSlug}`);
    revalidatePath("/dashboard/theme");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}
