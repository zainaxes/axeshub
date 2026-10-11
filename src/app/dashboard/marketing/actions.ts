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

    // Try primary table first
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

    if (!error && data?.id) {
      revalidatePath("/dashboard/marketing");
      return { success: true, id: data.id };
    }

    // Fallback to store theme_config
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (storeRow?.theme_config as any) || {};
    const rules: any[] = Array.isArray(tc.automation_rules) ? tc.automation_rules : [];
    const newId = crypto.randomUUID();
    const newRule = {
      id: newId,
      store_id: ctx.storeId,
      trigger_event: input.triggerEvent,
      channel: input.channel,
      delay_minutes: Number(input.delayMinutes) || 0,
      template_subject: input.templateSubject?.trim() || null,
      template_body: input.templateBody.trim(),
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    tc.automation_rules = [newRule, ...rules];

    const { error: storeErr } = await supabase
      .from("stores")
      .update({ theme_config: tc, updated_at: new Date().toISOString() })
      .eq("id", ctx.storeId);

    if (storeErr) return { success: false, error: storeErr.message };

    revalidatePath("/dashboard/marketing");
    return { success: true, id: newId };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to create rule." };
  }
}

export async function toggleAutomationActive(id: string, currentState: boolean): Promise<ActionResult> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    // Try primary table first
    const { error } = await supabase
      .from("automation_rules")
      .update({ is_active: !currentState, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("store_id", ctx.storeId);

    if (!error) {
      revalidatePath("/dashboard/marketing");
      return { success: true };
    }

    // Fallback to theme_config
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (storeRow?.theme_config as any) || {};
    const rules: any[] = Array.isArray(tc.automation_rules) ? tc.automation_rules : [];
    const index = rules.findIndex((r) => r.id === id);

    if (index >= 0) {
      rules[index] = {
        ...rules[index],
        is_active: !currentState,
        updated_at: new Date().toISOString(),
      };
      tc.automation_rules = rules;

      await supabase
        .from("stores")
        .update({ theme_config: tc, updated_at: new Date().toISOString() })
        .eq("id", ctx.storeId);
    }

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

    // Try primary table first
    const { error } = await supabase
      .from("automation_rules")
      .delete()
      .eq("id", id)
      .eq("store_id", ctx.storeId);

    if (!error) {
      revalidatePath("/dashboard/marketing");
      return { success: true };
    }

    // Fallback to theme_config
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (storeRow?.theme_config as any) || {};
    const rules: any[] = Array.isArray(tc.automation_rules) ? tc.automation_rules : [];
    tc.automation_rules = rules.filter((r) => r.id !== id);

    await supabase
      .from("stores")
      .update({ theme_config: tc, updated_at: new Date().toISOString() })
      .eq("id", ctx.storeId);

    revalidatePath("/dashboard/marketing");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to delete rule." };
  }
}
