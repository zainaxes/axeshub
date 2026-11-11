"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { revalidatePath } from "next/cache";

export interface ZedStoreConfig {
  mode: "mode_a_local" | "mode_b_byok" | "mode_c_zed_ai";
  providerId: "local" | "gemini" | "openai" | "anthropic";
  apiKey?: string;
  hasKeyConfigured: boolean;
  maskedKey?: string;
  modelId: string;
  requireHighRiskConfirmation: boolean;
  voiceEnabled: boolean;
}

const DEFAULT_CONFIG: ZedStoreConfig = {
  mode: "mode_a_local",
  providerId: "local",
  hasKeyConfigured: false,
  modelId: "gemini-2.5-flash",
  requireHighRiskConfirmation: true,
  voiceEnabled: true,
};

export async function getZedStoreConfig(): Promise<ZedStoreConfig> {
  try {
    const { storeId, client } = await getStoreAndClient();
    const { data: store } = await client
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .maybeSingle();

    if (!store?.theme_config) return DEFAULT_CONFIG;

    const raw = store.theme_config;
    const zedData = (typeof raw === "object" && !Array.isArray(raw)) ? (raw.zed_config || (raw as any).metafields_config?.zed_config) : null;

    if (!zedData) return DEFAULT_CONFIG;

    const key = zedData.apiKey || "";
    const masked = key.length > 8 ? `${key.slice(0, 4)}••••••••${key.slice(-4)}` : undefined;

    return {
      mode: zedData.mode || "mode_a_local",
      providerId: zedData.providerId || "local",
      hasKeyConfigured: Boolean(key),
      maskedKey: masked,
      modelId: zedData.modelId === "gemini-3.8-flash" ? "gemini-2.5-flash" : (zedData.modelId || "gemini-2.5-flash"),
      requireHighRiskConfirmation: zedData.requireHighRiskConfirmation ?? true,
      voiceEnabled: zedData.voiceEnabled ?? true,
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export async function saveZedStoreConfig(payload: {
  mode: "mode_a_local" | "mode_b_byok";
  providerId: "local" | "gemini" | "openai" | "anthropic";
  apiKey?: string;
  modelId?: string;
  requireHighRiskConfirmation?: boolean;
  voiceEnabled?: boolean;
}): Promise<{ success: boolean; message: string; error?: string }> {
  try {
    const { storeId, client } = await getStoreAndClient();

    const { data: store } = await client
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .maybeSingle();

    const currentTheme = (typeof store?.theme_config === "object" && !Array.isArray(store?.theme_config))
      ? { ...store?.theme_config }
      : {};

    const existingZed = currentTheme.zed_config || {};

    const newKey = payload.apiKey !== undefined && payload.apiKey.trim() !== ""
      ? payload.apiKey.trim()
      : existingZed.apiKey;

    const updatedZed = {
      mode: payload.mode,
      providerId: payload.providerId,
      apiKey: payload.mode === "mode_a_local" ? "" : newKey,
      modelId: payload.modelId === "gemini-3.8-flash" ? "gemini-2.5-flash" : (payload.modelId || "gemini-2.5-flash"),
      requireHighRiskConfirmation: payload.requireHighRiskConfirmation ?? true,
      voiceEnabled: payload.voiceEnabled ?? true,
      updated_at: new Date().toISOString(),
    };

    currentTheme.zed_config = updatedZed;

    const { error } = await client
      .from("stores")
      .update({ theme_config: currentTheme, updated_at: new Date().toISOString() })
      .eq("id", storeId);

    if (error) {
      return { success: false, message: `Failed to save configuration: ${error.message}` };
    }

    revalidatePath("/dashboard/settings/zed");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: payload.mode === "mode_a_local"
        ? "Deterministic Mode A active. Operating with 100% offline capabilities."
        : `BYOK Mode active with provider ${payload.providerId.toUpperCase()}.`,
    };
  } catch (err: any) {
    return { success: false, message: err.message || "Failed to update configuration" };
  }
}

export async function testProviderApiKey(
  providerId: string,
  apiKey: string
): Promise<{ success: boolean; latencyMs?: number; message: string }> {
  const { discoverProviderModels } = await import("@/lib/axes-agent/models-discovery");
  const res = await discoverProviderModels({
    providerId: providerId as any,
    apiKey,
  });
  return {
    success: res.success,
    latencyMs: res.latencyMs,
    message: res.message,
  };
}
