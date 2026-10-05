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

    if (error) return { success: false, error: error.message };

    revalidatePath("/dashboard/support");
    return { success: true, id: data.id };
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

    const { error } = await supabase
      .from("support_tickets")
      .update(updates)
      .eq("id", ticketId)
      .eq("store_id", ctx.storeId);

    if (error) return { success: false, error: error.message };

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

    const { error } = await supabase
      .from("support_tickets")
      .delete()
      .eq("id", ticketId)
      .eq("store_id", ctx.storeId);

    if (error) return { success: false, error: error.message };

    revalidatePath("/dashboard/support");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to delete ticket." };
  }
}
