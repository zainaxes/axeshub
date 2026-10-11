"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { createAdminClient } from "@/lib/supabase/admin";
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
 * Resolves store ID and Supabase client with optional override for CLI / testing
 */
async function resolveStoreAndClient(overrideStoreId?: string) {
  if (overrideStoreId) {
    const adminClient = createAdminClient();
    const { data: store, error } = await adminClient
      .from("stores")
      .select("id, name, slug")
      .eq("id", overrideStoreId)
      .single();
    if (error || !store) throw new Error("Store not found for theme operations.");
    return {
      storeId: store.id,
      client: adminClient,
      ctx: {
        userId: "system",
        userEmail: "system@zedot.com",
        isSuperAdmin: true,
        isManagingStore: true,
        storeId: store.id,
        storeName: store.name,
        storeSlug: store.slug,
      },
    };
  }

  try {
    return await getStoreAndClient();
  } catch (err: any) {
    // Safe fallback for scripts or background tasks
    const adminClient = createAdminClient();
    const { data: store } = await adminClient
      .from("stores")
      .select("id, name, slug")
      .limit(1)
      .single();
    if (store) {
      return {
        storeId: store.id,
        client: adminClient,
        ctx: {
          userId: "system",
          userEmail: "system@zedot.com",
          isSuperAdmin: true,
          isManagingStore: true,
          storeId: store.id,
          storeName: store.name,
          storeSlug: store.slug,
        },
      };
    }
    throw err;
  }
}

/**
 * Loads the complete Theme Studio data payload
 */
export async function getThemeStudioData(overrideStoreId?: string): Promise<ThemeStudioData> {
  try {
    const { storeId, client } = await resolveStoreAndClient(overrideStoreId);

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
  draft: PublishedThemeState,
  overrideStoreId?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { storeId, client } = await resolveStoreAndClient(overrideStoreId);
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
  note?: string,
  overrideStoreId?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { storeId, client, ctx } = await resolveStoreAndClient(overrideStoreId);
    const res = await publishTheme(storeId, stateToPublish, client, note);
    if (res.success) {
      if (ctx?.storeSlug) {
        try {
          revalidatePath(`/s/${ctx.storeSlug}`);
          revalidatePath(`/s/${ctx.storeSlug}/new-drops`);
        } catch {
          // ignore cache revalidation outside Next.js request context
        }
      }
      try {
        revalidatePath("/dashboard/theme");
      } catch {
        // ignore
      }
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
  presetId: string,
  overrideStoreId?: string
): Promise<{ success: boolean; draft?: PublishedThemeState; error?: string }> {
  try {
    const { storeId, client } = await resolveStoreAndClient(overrideStoreId);
    const res = await applyPresetToDraft(storeId, presetId, client);
    try {
      revalidatePath("/dashboard/theme");
    } catch {
      // ignore
    }
    return res;
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * 1-Click Activates and publishes any of the 5 flagship themes live to storefront
 */
export async function activateThemeAction(
  themeId: string,
  overrideStoreId?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { storeId, client, ctx } = await resolveStoreAndClient(overrideStoreId);
    const res = await activateAndPublishTheme(storeId, themeId, client);
    if (res.success && ctx?.storeSlug) {
      try {
        revalidatePath(`/s/${ctx.storeSlug}`);
        revalidatePath(`/s/${ctx.storeSlug}/products`);
        revalidatePath(`/s/${ctx.storeSlug}/shop`);
        revalidatePath(`/s/${ctx.storeSlug}/new-drops`);
        revalidatePath("/dashboard/theme");
      } catch {
        // ignore
      }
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
  revisionId: string,
  overrideStoreId?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { storeId, client, ctx } = await resolveStoreAndClient(overrideStoreId);
    const res = await rollbackThemeRevision(storeId, revisionId, client);
    if (res.success && ctx?.storeSlug) {
      try {
        revalidatePath(`/s/${ctx.storeSlug}`);
        revalidatePath("/dashboard/theme");
      } catch {
        // ignore
      }
    }
    return res;
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Backwards compatibility helper for legacy theme config
 */
export async function saveThemeData(
  config: any,
  overrideStoreId?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { storeId, client, ctx } = await resolveStoreAndClient(overrideStoreId);
    const { error } = await client
      .from("stores")
      .update({ theme_config: config })
      .eq("id", storeId);
    if (error) throw error;
    if (ctx?.storeSlug) {
      try {
        revalidatePath(`/s/${ctx.storeSlug}`);
      } catch {
        // ignore
      }
    }
    try {
      revalidatePath("/dashboard/theme");
    } catch {
      // ignore
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}
