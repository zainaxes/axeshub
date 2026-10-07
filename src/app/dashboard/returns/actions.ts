"use server";

import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { revalidatePath } from "next/cache";
import type { ActionResult, ReturnReason, ReturnRequestType, ReturnStatus } from "@/lib/types";

export interface CreateReturnRequestInput {
  orderCode: string;
  customerPhone: string;
  requestType: ReturnRequestType;
  reason: ReturnReason;
  customerNotes?: string;
  exchangeItemName?: string;
  items: {
    productId?: string;
    productName: string;
    variantName?: string;
    quantity: number;
    reason: ReturnReason;
  }[];
}

export async function submitCustomerReturn(
  storeSlug: string,
  input: CreateReturnRequestInput
): Promise<ActionResult & { returnId?: string }> {
  try {
    const { createAdminClient } = await import("@/lib/supabase/admin");
    const supabase = createAdminClient();

    const { data: store } = await supabase
      .from("stores")
      .select("id")
      .eq("slug", storeSlug)
      .single();

    if (!store) return { success: false, error: "Store not found." };

    // Clean phone number
    const rawPhone = input.customerPhone.replace(/\D/g, "");

    // Find the corresponding order
    const { data: order } = await supabase
      .from("orders")
      .select("id, order_code, customer_name, customer_phone")
      .eq("store_id", store.id)
      .eq("order_code", input.orderCode.trim().toUpperCase())
      .single();

    if (!order) {
      return { success: false, error: "No matching order found with this order code." };
    }

    // Verify phone matches (allow last 7 digits check for formatting discrepancies)
    const orderPhoneClean = order.customer_phone.replace(/\D/g, "");
    if (!orderPhoneClean.endsWith(rawPhone.slice(-7))) {
      return { success: false, error: "Phone number does not match the order records." };
    }

    const { data: newReturn, error: insertError } = await supabase
      .from("order_returns")
      .insert({
        store_id: store.id,
        order_id: order.id,
        order_code: order.order_code,
        customer_name: order.customer_name,
        customer_phone: order.customer_phone,
        request_type: input.requestType,
        reason: input.reason,
        status: "pending",
        customer_notes: input.customerNotes?.trim() || null,
        exchange_item_name: input.exchangeItemName?.trim() || null,
        items_json: input.items || [],
      })
      .select("id")
      .single();

    if (insertError) return { success: false, error: insertError.message };

    return { success: true, returnId: newReturn.id };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to submit return request." };
  }
}

export async function updateReturnStatus(
  returnId: string,
  status: ReturnStatus,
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

    const { error } = await supabase
      .from("order_returns")
      .update(updates)
      .eq("id", returnId)
      .eq("store_id", ctx.storeId);

    if (error) return { success: false, error: error.message };

    revalidatePath("/dashboard/returns");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to update return request." };
  }
}

export async function deleteReturnRequest(returnId: string): Promise<ActionResult> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const { error } = await supabase
      .from("order_returns")
      .delete()
      .eq("id", returnId)
      .eq("store_id", ctx.storeId);

    if (error) return { success: false, error: error.message };

    revalidatePath("/dashboard/returns");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to delete return." };
  }
}
