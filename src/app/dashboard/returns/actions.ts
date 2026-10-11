"use server";

import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { revalidatePath } from "next/cache";
import type { ActionResult, ReturnReason, ReturnRequestType, ReturnStatus } from "@/lib/types";
import { enforcePermission } from "@/lib/settings/rbac";
import { dispatchDomainEvent } from "@/lib/events/domain-events";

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
      .select("id, theme_config")
      .eq("slug", storeSlug)
      .single();

    if (!store) return { success: false, error: "Store not found." };

    const tc = (store.theme_config as any) || {};

    // Task 41: Enforce customer-account self-service return setting
    if (tc.customer_accounts_self_serve_returns === false) {
      return {
        success: false,
        error:
          "Self-service returns and cancellations are disabled for this store. Please contact customer care directly.",
      };
    }

    // Clean phone number
    const rawPhone = input.customerPhone.replace(/\D/g, "");

    // Find the corresponding order
    const { data: order } = await supabase
      .from("orders")
      .select("id, order_code, customer_name, customer_phone, fulfillment_status, created_at")
      .eq("store_id", store.id)
      .eq("order_code", input.orderCode.trim().toUpperCase())
      .single();

    if (!order) {
      return { success: false, error: "No matching order found with this order code." };
    }

    if (order.fulfillment_status === "cancelled") {
      return { success: false, error: "This order was cancelled and cannot be returned." };
    }

    // Check 30-day return eligibility window
    const orderAgeDays =
      (Date.now() - new Date(order.created_at).getTime()) / (1000 * 60 * 60 * 24);
    if (orderAgeDays > 30) {
      return {
        success: false,
        error: "Return window has expired. Returns must be requested within 30 days of purchase.",
      };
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

    let returnId = newReturn?.id;

    if (insertError || !returnId) {
      // Graceful fallback to stores.theme_config.order_returns if table does not exist
      const { data: storeRow } = await supabase
        .from("stores")
        .select("theme_config")
        .eq("id", store.id)
        .single();

      const tc = (storeRow?.theme_config as any) || {};
      const list = Array.isArray(tc.order_returns) ? [...tc.order_returns] : [];
      returnId = crypto.randomUUID();

      const fallbackReturn = {
        id: returnId,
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
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      list.unshift(fallbackReturn);
      tc.order_returns = list;

      const { error: storeUpdateErr } = await supabase
        .from("stores")
        .update({ theme_config: tc })
        .eq("id", store.id);

      if (storeUpdateErr) return { success: false, error: storeUpdateErr.message };
    }

    // Task 83: Dispatch returns.created domain event
    dispatchDomainEvent({
      storeId: store.id,
      topic: "returns.created",
      orderCode: order.order_code,
      customerName: order.customer_name,
      customerPhone: order.customer_phone,
      metadata: {
        requestType: input.requestType,
        reason: input.reason,
        itemsCount: (input.items || []).length,
      },
    }).catch(() => {});

    return { success: true, returnId };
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

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(ctx.storeId, ctx.userId, "orders.return_exchange");

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const updates: any = {
      status,
      updated_at: new Date().toISOString(),
    };

    if (merchantNotes !== undefined) {
      updates.merchant_notes = merchantNotes.trim() || null;
    }

    let retData: { order_code: string; customer_name: string; customer_phone: string } | null = null;

    const { data: dbRet } = await supabase
      .from("order_returns")
      .select("order_code, customer_name, customer_phone")
      .eq("id", returnId)
      .eq("store_id", ctx.storeId)
      .maybeSingle();

    retData = dbRet;

    const { error } = await supabase
      .from("order_returns")
      .update(updates)
      .eq("id", returnId)
      .eq("store_id", ctx.storeId);

    if (error) {
      // Fallback to stores.theme_config.order_returns
      const { data: storeRow } = await supabase
        .from("stores")
        .select("theme_config")
        .eq("id", ctx.storeId)
        .single();

      const tc = (storeRow?.theme_config as any) || {};
      const list = Array.isArray(tc.order_returns) ? [...tc.order_returns] : [];
      const idx = list.findIndex((r: any) => r.id === returnId);

      if (idx !== -1) {
        retData = {
          order_code: list[idx].order_code,
          customer_name: list[idx].customer_name,
          customer_phone: list[idx].customer_phone,
        };
        list[idx] = { ...list[idx], ...updates };
        tc.order_returns = list;
        await supabase
          .from("stores")
          .update({ theme_config: tc })
          .eq("id", ctx.storeId);
      } else {
        return { success: false, error: "Return claim not found." };
      }
    }

    // Task 83: Dispatch returns.approved or returns.declined
    if (retData) {
      const topic = status === "approved" ? "returns.approved" : status === "rejected" ? "returns.declined" : null;
      if (topic) {
        dispatchDomainEvent({
          storeId: ctx.storeId,
          topic,
          orderCode: retData.order_code,
          customerName: retData.customer_name,
          customerPhone: retData.customer_phone,
          metadata: { merchantNotes },
        }).catch(() => {});
      }
    }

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

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(ctx.storeId, ctx.userId, "orders.complete_returns");

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const { error } = await supabase
      .from("order_returns")
      .delete()
      .eq("id", returnId)
      .eq("store_id", ctx.storeId);

    if (error) {
      // Fallback to removing from stores.theme_config.order_returns
      const { data: storeRow } = await supabase
        .from("stores")
        .select("theme_config")
        .eq("id", ctx.storeId)
        .single();

      const tc = (storeRow?.theme_config as any) || {};
      const list = Array.isArray(tc.order_returns) ? [...tc.order_returns] : [];
      tc.order_returns = list.filter((r: any) => r.id !== returnId);
      await supabase
        .from("stores")
        .update({ theme_config: tc })
        .eq("id", ctx.storeId);
    }

    revalidatePath("/dashboard/returns");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to delete return." };
  }
}
