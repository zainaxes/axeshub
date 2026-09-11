"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/types";
import { getStoreAndClient } from "@/lib/current-store";

export async function updateStoreSettings(data: {
  name: string;
  whatsappNumber: string;
  instagramUrl: string;
  contactNumber: string;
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

    const { error } = await supabase
      .from("stores")
      .update({
        name: data.name.trim(),
        whatsapp_number: data.whatsappNumber.trim() || null,
        instagram_url: data.instagramUrl.trim() || null,
        contact_number: data.contactNumber.trim() || null,
      })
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
