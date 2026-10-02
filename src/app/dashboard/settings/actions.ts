"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/types";
import { getStoreAndClient } from "@/lib/current-store";

export async function updateStoreSettings(data: {
  name: string;
  whatsappNumber: string;
  instagramUrl: string;
  contactNumber: string;
  customDomain?: string;
  shipping?: {
    deliveryFee: number;
    freeShippingEnabled: boolean;
    freeShippingThreshold: number | null;
    estimatedDays?: string;
  };
}): Promise<ActionResult> {
  try {
    if (!data.name || data.name.trim().length === 0) {
      return { success: false, error: "Store name is required." };
    }

    // Basic URL validation for Instagram
    if (data.instagramUrl && data.instagramUrl.trim()) {
      try {
        new URL(data.instagramUrl);
      } catch {
        return { success: false, error: "Please enter a valid Instagram URL." };
      }
    }

    const { storeId, client: supabase } = await getStoreAndClient();

    // Fetch existing theme_config to preserve other keys (coupons, countdown, hero, etc.)
    const { data: storeData } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single();

    const existingConfig = (storeData?.theme_config as Record<string, any>) || {};

    const cleanDomain = data.customDomain
      ? data.customDomain.trim().toLowerCase().replace(/https?:\/\//, "").replace(/\/$/, "")
      : null;

    const updatedConfig: Record<string, any> = {
      ...existingConfig,
      custom_domain: cleanDomain,
    };

    if (data.shipping) {
      updatedConfig.shipping = {
        deliveryFee: Math.max(0, Number(data.shipping.deliveryFee) || 0),
        freeShippingEnabled: Boolean(data.shipping.freeShippingEnabled),
        freeShippingThreshold:
          data.shipping.freeShippingThreshold !== null && data.shipping.freeShippingThreshold !== undefined
            ? Math.max(0, Number(data.shipping.freeShippingThreshold))
            : null,
        estimatedDays: data.shipping.estimatedDays?.trim() || "2-4 Business Days",
      };
    }

    const updatePayload: Record<string, any> = {
      name: data.name.trim(),
      whatsapp_number: data.whatsappNumber.trim() || null,
      instagram_url: data.instagramUrl.trim() || null,
      contact_number: data.contactNumber.trim() || null,
      theme_config: updatedConfig,
    };

    const { error } = await supabase
      .from("stores")
      .update(updatePayload)
      .eq("id", storeId);

    if (error) {
      console.error("Store update error:", error);
      return { success: false, error: "Failed to save settings." };
    }

    revalidatePath("/dashboard/settings");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (err) {
    console.error("updateStoreSettings error:", err);
    return { success: false, error: "Something went wrong." };
  }
}

