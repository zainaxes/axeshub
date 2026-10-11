"use server";

import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { revalidatePath } from "next/cache";
import type { ActionResult, TicketPriority, TicketStatus } from "@/lib/types";

export interface CreateTicketInput {
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  orderCode?: string;
  subject: string;
  message: string;
  priority?: TicketPriority;
}

export async function createSupportTicket(input: CreateTicketInput): Promise<ActionResult & { id?: string }> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized" };

    if (!input.customerName.trim() || !input.customerPhone.trim() || !input.subject.trim() || !input.message.trim()) {
      return { success: false, error: "Please fill in all required inquiry fields." };
    }

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    // Try primary table first
    const { data, error } = await supabase
      .from("support_tickets")
      .insert({
        store_id: ctx.storeId,
        customer_name: input.customerName.trim(),
        customer_phone: input.customerPhone.trim(),
        customer_email: input.customerEmail?.trim() || null,
        order_code: input.orderCode?.trim() || null,
        subject: input.subject.trim(),
        message: input.message.trim(),
        priority: input.priority || "normal",
        status: "open",
      })
      .select("id")
      .single();

    if (!error && data?.id) {
      revalidatePath("/dashboard/support");
      return { success: true, id: data.id };
    }

    // Fallback to store theme_config if table is unapplied
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (storeRow?.theme_config as any) || {};
    const tickets: any[] = Array.isArray(tc.support_tickets) ? tc.support_tickets : [];
    const newId = crypto.randomUUID();
    const newTicket = {
      id: newId,
      store_id: ctx.storeId,
      ticket_number: 1000 + tickets.length + 1,
      customer_name: input.customerName.trim(),
      customer_phone: input.customerPhone.trim(),
      customer_email: input.customerEmail?.trim() || null,
      order_code: input.orderCode?.trim() || null,
      subject: input.subject.trim(),
      message: input.message.trim(),
      priority: input.priority || "normal",
      status: "open",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const updatedTickets = [newTicket, ...tickets];
    tc.support_tickets = updatedTickets;

    const { error: storeErr } = await supabase
      .from("stores")
      .update({ theme_config: tc, updated_at: new Date().toISOString() })
      .eq("id", ctx.storeId);

    if (storeErr) return { success: false, error: storeErr.message };

    revalidatePath("/dashboard/support");
    return { success: true, id: newId };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to create support ticket." };
  }
}

export async function updateTicketStatus(
  ticketId: string,
  status: TicketStatus,
  merchantNotes?: string
): Promise<ActionResult> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const updates: any = {
      status,
      updated_at: new Date().toISOString(),
    };

    if (merchantNotes !== undefined) {
      updates.merchant_notes = merchantNotes.trim() || null;
    }

    if (status === "resolved" || status === "closed") {
      updates.resolved_at = new Date().toISOString();
    }

    // Try primary table first
    const { error } = await supabase
      .from("support_tickets")
      .update(updates)
      .eq("id", ticketId)
      .eq("store_id", ctx.storeId);

    if (!error) {
      revalidatePath("/dashboard/support");
      return { success: true };
    }

    // Fallback to theme_config
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (storeRow?.theme_config as any) || {};
    const tickets: any[] = Array.isArray(tc.support_tickets) ? tc.support_tickets : [];
    const index = tickets.findIndex((t) => t.id === ticketId);

    if (index >= 0) {
      tickets[index] = {
        ...tickets[index],
        ...updates,
      };
      tc.support_tickets = tickets;

      await supabase
        .from("stores")
        .update({ theme_config: tc, updated_at: new Date().toISOString() })
        .eq("id", ctx.storeId);
    }

    revalidatePath("/dashboard/support");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to update ticket status." };
  }
}

export async function deleteSupportTicket(ticketId: string): Promise<ActionResult> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    // Try primary table first
    const { error } = await supabase
      .from("support_tickets")
      .delete()
      .eq("id", ticketId)
      .eq("store_id", ctx.storeId);

    if (!error) {
      revalidatePath("/dashboard/support");
      return { success: true };
    }

    // Fallback to theme_config
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (storeRow?.theme_config as any) || {};
    const tickets: any[] = Array.isArray(tc.support_tickets) ? tc.support_tickets : [];
    tc.support_tickets = tickets.filter((t) => t.id !== ticketId);

    await supabase
      .from("stores")
      .update({ theme_config: tc, updated_at: new Date().toISOString() })
      .eq("id", ctx.storeId);

    revalidatePath("/dashboard/support");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to delete ticket." };
  }
}
