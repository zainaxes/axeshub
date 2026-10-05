"use server";

import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { revalidatePath } from "next/cache";
import type { ActionResult, AutomationChannel, AutomationTriggerEvent } from "@/lib/types";

export interface CreateAutomationInput {
  triggerEvent: AutomationTriggerEvent;
  channel: AutomationChannel;
  delayMinutes: number;
  templateSubject?: string;
  templateBody: string;
}

export async function createAutomationRule(input: CreateAutomationInput): Promise<ActionResult & { id?: string }> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized" };

    if (!input.templateBody.trim()) {
      return { success: false, error: "Message template body is required." };
    }

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const { data, error } = await supabase
      .from("automation_rules")
      .insert({
        store_id: ctx.storeId,
        trigger_event: input.triggerEvent,
        channel: input.channel,
        delay_minutes: Number(input.delayMinutes) || 0,
        template_subject: input.templateSubject?.trim() || null,
        template_body: input.templateBody.trim(),
        is_active: true,
      })
      .select("id")
      .single();

    if (error) return { success: false, error: error.message };

    revalidatePath("/dashboard/marketing");
    return { success: true, id: data.id };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to create rule." };
  }
}

export async function toggleAutomationActive(id: string, currentState: boolean): Promise<ActionResult> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const { error } = await supabase
      .from("automation_rules")
      .update({ is_active: !currentState, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("store_id", ctx.storeId);

    if (error) return { success: false, error: error.message };

    revalidatePath("/dashboard/marketing");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to update rule." };
  }
}

export async function deleteAutomationRule(id: string): Promise<ActionResult> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const { error } = await supabase
      .from("automation_rules")
      .delete()
      .eq("id", id)
      .eq("store_id", ctx.storeId);

    if (error) return { success: false, error: error.message };

    revalidatePath("/dashboard/marketing");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to delete rule." };
  }
}
