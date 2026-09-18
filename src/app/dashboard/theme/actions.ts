"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { revalidatePath } from "next/cache";
import { ThemeConfig } from "@/lib/types";
import { DEFAULT_THEME_CONFIG } from "@/lib/theme-defaults";

export async function getThemeData(): Promise<{
  themeConfig: ThemeConfig;
  products: { id: string; name: string; slug: string; price: number; salePrice?: number | null; imageUrl?: string }[];
  storeName: string;
  storeSlug: string;
  error?: string;
}> {
  try {
    const { storeId, client, ctx } = await getStoreAndClient();

    // Fetch store theme config
    const { data: store, error: storeErr } = await client
      .from("stores")
      .select("name, slug, theme_config")
      .eq("id", storeId)
      .single();

    if (storeErr || !store) {
      return {
        themeConfig: DEFAULT_THEME_CONFIG,
        products: [],
        storeName: "My Store",
        storeSlug: "",
        error: storeErr?.message || "Store not found",
      };
    }

    // Fetch store products for featured piece selector
    const { data: productsData } = await client
      .from("products")
      .select("id, name, slug, price, sale_price, images")
      .eq("store_id", storeId)
      .eq("is_archived", false)
      .order("created_at", { ascending: false });

    const products = (productsData || []).map((p: any) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      price: Number(p.price) || 0,
      salePrice: p.sale_price ? Number(p.sale_price) : null,
      imageUrl: p.images && p.images.length > 0 ? p.images[0].url : undefined,
    }));

    const themeConfig: ThemeConfig = (store as any).theme_config || DEFAULT_THEME_CONFIG;

    return {
      themeConfig,
      products,
      storeName: store.name,
      storeSlug: store.slug,
    };
  } catch (err: any) {
    console.error("getThemeData error:", err);
    return {
      themeConfig: DEFAULT_THEME_CONFIG,
      products: [],
      storeName: "",
      storeSlug: "",
      error: err.message,
    };
  }
}

export async function saveThemeData(
  config: ThemeConfig
): Promise<{ success: boolean; error?: string }> {
  try {
    const { storeId, client } = await getStoreAndClient();

    // Fetch existing theme_config to preserve shipping, coupons, and countdownTimer
    const { data: storeData } = await client
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single();

    const existingTc = (storeData?.theme_config as Record<string, any>) || {};
    const mergedConfig = {
      ...existingTc,
      ...config,
      // Retain existing shipping config if not explicitly overwritten
      shipping: config.shipping || existingTc.shipping,
      coupons: (config as any).coupons || existingTc.coupons,
      countdownTimer: (config as any).countdownTimer || existingTc.countdownTimer,
    };

    const { error: updateErr } = await client
      .from("stores")
      .update({
        theme_config: mergedConfig,
        updated_at: new Date().toISOString(),
      })
      .eq("id", storeId);

    if (updateErr) {
      return { success: false, error: updateErr.message };
    }

    // If featuredProductId is set, update is_hero flags
    if (config.hero.featuredProductId) {
      await client
        .from("products")
        .update({ is_hero: false })
        .eq("store_id", storeId);

      await client
        .from("products")
        .update({ is_hero: true })
        .eq("id", config.hero.featuredProductId)
        .eq("store_id", storeId);
    }

    revalidatePath("/dashboard/theme");
    return { success: true };
  } catch (err: any) {
    console.error("saveThemeData error:", err);
    return { success: false, error: err.message };
  }
}
