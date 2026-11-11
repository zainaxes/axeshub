/**
 * Axes Hub THEME STORAGE & PERSISTENCE ENGINE
 * 
 * Manages active drafts, atomic publishing, revisions history, theme switching,
 * and safe backward-compatible migration from legacy theme_config objects.
 */

import { SupabaseClient } from "@supabase/supabase-js";
import { 
  StoreThemeDocument, 
  PublishedThemeState, 
  ThemeRevision 
} from "./types";
import { findThemeAndPreset, AVAILABLE_THEMES, THEME_HORIZON } from "./themes";

/**
 * Creates initial default state from theme or preset
 */
export function createInitialThemeState(themeOrPresetId: string = "theme_horizon"): PublishedThemeState {
  const { theme, preset } = findThemeAndPreset(themeOrPresetId);

  return {
    themeId: theme.id,
    presetId: preset.id,
    version: 1,
    publishedAt: new Date().toISOString(),
    globalSettings: JSON.parse(JSON.stringify(preset.globalSettings)),
    templates: JSON.parse(JSON.stringify(preset.templates)),
    templateAssignments: {
      products: {},
      collections: {},
    },
  };
}

/**
 * Upgrades legacy theme_config to modern StoreThemeDocument without losing merchant content
 */
export function migrateLegacyThemeConfig(legacyConfig: any, storeName: string): StoreThemeDocument {
  const baseState = createInitialThemeState("theme_horizon");

  if (legacyConfig && typeof legacyConfig === "object") {
    // 1. Preserve brand name & accent color
    if (legacyConfig.branding?.accentColor) {
      baseState.globalSettings.colors.accent = legacyConfig.branding.accentColor;
      baseState.globalSettings.colors.primary = legacyConfig.branding.accentColor;
    }
    baseState.globalSettings.brand.name = storeName || "Axes Hub";

    // 2. Preserve hero text into homepage hero section
    const homeSections = baseState.templates.home?.sections || [];
    const heroSec = homeSections.find(s => s.type.startsWith("hero-"));
    if (heroSec && legacyConfig.hero) {
      if (legacyConfig.hero.eyebrow) heroSec.settings.eyebrow = legacyConfig.hero.eyebrow;
      if (legacyConfig.hero.headingLine1 || legacyConfig.hero.headingLine2) {
        heroSec.settings.heading = [legacyConfig.hero.headingLine1, legacyConfig.hero.headingLine2].filter(Boolean).join(" ");
      }
      if (legacyConfig.hero.description) heroSec.settings.subheading = legacyConfig.hero.description;
      if (legacyConfig.hero.primaryBtnText) heroSec.settings.primaryCtaText = legacyConfig.hero.primaryBtnText;
    }

    // 3. Preserve announcement text
    const announceSec = homeSections.find(s => s.type === "announcement-bar");
    if (announceSec && legacyConfig.announcement?.text) {
      announceSec.settings.text = legacyConfig.announcement.text;
    }

    // 4. Preserve social proof reviews
    const reviewsSec = homeSections.find(s => s.type === "testimonials-grid");
    if (reviewsSec && Array.isArray(legacyConfig.socialProof?.reviews) && legacyConfig.socialProof.reviews.length > 0) {
      reviewsSec.blocks = legacyConfig.socialProof.reviews.map((r: any, idx: number) => ({
        id: `rev-migrated-${idx}`,
        type: "review-card",
        settings: {
          clientName: r.name || "Client",
          location: r.city || "Pakistan",
          rating: Number(r.rating) || 5,
          quote: r.comment || "",
        },
      }));
    }
  }

  return {
    ...(legacyConfig && typeof legacyConfig === "object" ? legacyConfig : {}),
    activeDraft: JSON.parse(JSON.stringify(baseState)),
    published: JSON.parse(JSON.stringify(baseState)),
    history: [],
  };
}

/**
 * Safely persists theme document to stores.theme_config while preserving any
 * non-theme keys (general_settings, checkout_config, policies, etc.)
 */
async function persistThemeDocument(
  storeId: string,
  doc: StoreThemeDocument,
  client: SupabaseClient
): Promise<{ success: boolean; error?: string }> {
  try {
    const { data: store } = await client
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single();

    const existingTc = (store?.theme_config && typeof store.theme_config === "object") ? store.theme_config : {};
    const mergedConfig = {
      ...existingTc,
      ...doc,
    };

    const { error } = await client
      .from("stores")
      .update({
        theme_config: mergedConfig,
        updated_at: new Date().toISOString(),
      })
      .eq("id", storeId);

    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Fetches store theme document from Supabase
 */
export async function getStoreThemeDocument(
  storeId: string,
  client: SupabaseClient
): Promise<{ doc: StoreThemeDocument; error?: string }> {
  try {
    const { data: store, error: storeErr } = await client
      .from("stores")
      .select("name, theme_config")
      .eq("id", storeId)
      .single();

    if (storeErr || !store) {
      return { doc: migrateLegacyThemeConfig(null, "My Store"), error: storeErr?.message || "Store not found" };
    }

    const rawTc = store.theme_config;
    // Check if it's already a modern StoreThemeDocument
    if (rawTc && rawTc.activeDraft && rawTc.published) {
      return { doc: rawTc as StoreThemeDocument };
    }

    // Migrate from legacy or null
    const migrated = migrateLegacyThemeConfig(rawTc, store.name);

    // Auto-persist migrated config to DB so live store is permanently modernized
    try {
      await persistThemeDocument(storeId, migrated, client);
    } catch (persistErr) {
      console.warn("Theme migration auto-save notice:", persistErr);
    }

    return { doc: migrated };
  } catch (err: any) {
    console.error("getStoreThemeDocument error:", err);
    return { doc: migrateLegacyThemeConfig(null, "My Store"), error: err.message };
  }
}

/**
 * Saves draft theme state without affecting published live storefront
 */
export async function saveThemeDraft(
  storeId: string,
  draftState: PublishedThemeState,
  client: SupabaseClient
): Promise<{ success: boolean; error?: string }> {
  try {
    const { doc } = await getStoreThemeDocument(storeId, client);
    doc.activeDraft = draftState;

    return await persistThemeDocument(storeId, doc, client);
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Publishes draft theme state atomically to live storefront & records revision history
 */
export async function publishTheme(
  storeId: string,
  stateToPublish: PublishedThemeState,
  client: SupabaseClient,
  revisionNote: string = "Published storefront customization"
): Promise<{ success: boolean; error?: string }> {
  try {
    const { doc } = await getStoreThemeDocument(storeId, client);

    // Create history snapshot of previous published state for rollback
    const revision: ThemeRevision = {
      id: `rev-${Date.now()}`,
      createdAt: new Date().toISOString(),
      note: revisionNote,
      state: JSON.parse(JSON.stringify(doc.published)),
    };

    const nextPublished: PublishedThemeState = {
      ...stateToPublish,
      version: (doc.published.version || 1) + 1,
      publishedAt: new Date().toISOString(),
    };

    doc.published = nextPublished;
    doc.activeDraft = JSON.parse(JSON.stringify(nextPublished));
    doc.history = [revision, ...(doc.history || [])].slice(0, 10); // keep last 10 revisions

    return await persistThemeDocument(storeId, doc, client);
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Reverts to a previous revision snapshot
 */
export async function rollbackThemeRevision(
  storeId: string,
  revisionId: string,
  client: SupabaseClient
): Promise<{ success: boolean; error?: string }> {
  try {
    const { doc } = await getStoreThemeDocument(storeId, client);
    const targetRev = (doc.history || []).find(r => r.id === revisionId);
    if (!targetRev) return { success: false, error: "Revision not found." };

    return await publishTheme(storeId, targetRev.state, client, `Rollback to revision ${revisionId}`);
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Applies a theme or preset to the draft state
 */
export async function applyPresetToDraft(
  storeId: string,
  themeOrPresetId: string,
  client: SupabaseClient
): Promise<{ success: boolean; draft?: PublishedThemeState; error?: string }> {
  try {
    const { theme, preset } = findThemeAndPreset(themeOrPresetId);
    const { doc } = await getStoreThemeDocument(storeId, client);

    const newDraft: PublishedThemeState = {
      ...doc.activeDraft,
      themeId: theme.id,
      presetId: preset.id,
      globalSettings: JSON.parse(JSON.stringify(preset.globalSettings)),
      templates: JSON.parse(JSON.stringify(preset.templates)),
    };

    doc.activeDraft = newDraft;

    const res = await persistThemeDocument(storeId, doc, client);
    if (!res.success) return res;
    return { success: true, draft: newDraft };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * 1-Click Activate & Publish Theme live to storefront
 */
export async function activateAndPublishTheme(
  storeId: string,
  themeId: string,
  client: SupabaseClient
): Promise<{ success: boolean; error?: string }> {
  try {
    const { theme, preset } = findThemeAndPreset(themeId);
    const { doc } = await getStoreThemeDocument(storeId, client);

    const nextState: PublishedThemeState = {
      themeId: theme.id,
      presetId: preset.id,
      version: (doc.published?.version || 1) + 1,
      publishedAt: new Date().toISOString(),
      globalSettings: JSON.parse(JSON.stringify(preset.globalSettings)),
      templates: JSON.parse(JSON.stringify(preset.templates)),
      templateAssignments: doc.published?.templateAssignments || {
        products: {},
        collections: {},
      },
    };

    return await publishTheme(
      storeId,
      nextState,
      client,
      `Activated Flagship Theme: ${theme.name}`
    );
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}
