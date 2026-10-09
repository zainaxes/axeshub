import type { ZedCommand } from "../types";
import { ZedEntityResolver } from "../entity-resolver";
import { updateReturnStatus } from "@/app/dashboard/returns/actions";
import { updatePaymentStatus } from "@/app/dashboard/orders/actions";
import { dispatchDomainEvent } from "@/lib/events/domain-events";
import { revalidatePath } from "next/cache";

export const returnSearchCommand: ZedCommand = {
  id: "returns.search",
  name: "Search Returns & Exchanges",
  description: "View customer return, exchange, and store credit requests.",
  category: "orders",
  aliases: [
    "show returns",
    "list returns",
    "find returns",
    "return requests",
    "exchanges",
  ],
  requiredPermissions: ["orders.return_exchange"],
  parameters: [
    {
      name: "status",
      type: "enum",
      description: "pending, approved, rejected, completed",
      required: false,
      enumValues: ["pending", "approved", "rejected", "completed"],
    },
    {
      name: "limit",
      type: "number",
      description: "Limit results count",
      required: false,
      defaultValue: 5,
    },
  ],
  riskLevel: "low",
  handler: async (ctx, params) => {
    let query = ctx.client
      .from("order_returns")
      .select("id, order_code, customer_name, customer_phone, request_type, reason, status, created_at")
      .eq("store_id", ctx.storeId)
      .order("created_at", { ascending: false });

    if (params.status) {
      query = query.eq("status", params.status);
    }

    const limit = Math.min(params.limit || 5, 10);
    const { data: returns, error } = await query.limit(limit);

    if (error) {
      return { success: false, message: "Failed to search returns.", error: error.message };
    }

    if (!returns || returns.length === 0) {
      return {
        success: true,
        data: [],
        message: params.status
          ? `No ${params.status} return requests found.`
          : "No return or exchange requests currently found.",
      };
    }

    const lines = returns.map((r) => {
      const statusIcon = r.status === "pending" ? "⏳ Pending" : r.status === "approved" ? "✅ Approved" : "⚪ " + r.status;
      return `• **Order ${r.order_code}** (${r.customer_name}) — Type: ${r.request_type.toUpperCase()} | Status: ${statusIcon} | Reason: ${r.reason.replace(/_/g, " ")}`;
    });

    return {
      success: true,
      data: returns,
      message: `Found ${returns.length} return request${returns.length > 1 ? "s" : ""}:\n${lines.join("\n")}`,
    };
  },
};

export const returnApproveCommand: ZedCommand = {
  id: "returns.approve",
  name: "Approve Return Request",
  description: "Approve a customer return or exchange request.",
  category: "orders",
  aliases: ["approve return", "accept return"],
  requiredPermissions: ["orders.return_exchange"],
  parameters: [
    {
      name: "orderCode",
      type: "string",
      description: "Order code (e.g. ZH-1001)",
      required: true,
    },
    {
      name: "notes",
      type: "string",
      description: "Merchant notes to include",
      required: false,
    },
  ],
  riskLevel: "medium",
  requiresConfirmation: false,
  handler: async (ctx, params) => {
    const code = params.orderCode.trim().toUpperCase();
    const cleanCode = code.startsWith("ZH-") ? code : `ZH-${code}`;

    const { data: ret } = await ctx.client
      .from("order_returns")
      .select("id, order_code, customer_name")
      .eq("store_id", ctx.storeId)
      .eq("order_code", cleanCode)
      .eq("status", "pending")
      .maybeSingle();

    if (!ret) {
      return { success: false, message: `No pending return request found for order "${cleanCode}".` };
    }

    const res = await updateReturnStatus(ret.id, "approved", params.notes);

    if (!res.success) {
      return { success: false, message: `Could not approve return: ${res.error}` };
    }

    return {
      success: true,
      affectedEntity: { type: "return", id: ret.id, name: `Return for ${ret.order_code}` },
      message: `Return request for **Order ${ret.order_code}** (${ret.customer_name}) has been **APPROVED**. Customer notified via event trigger.`,
    };
  },
};

export const orderRefundCommand: ZedCommand = {
  id: "orders.refund",
  name: "Refund Order",
  description: "Issue a full refund on an order and record in payment timeline.",
  category: "orders",
  aliases: ["refund order", "issue refund", "process refund"],
  requiredPermissions: ["orders.return_exchange"],
  parameters: [
    {
      name: "identifier",
      type: "string",
      description: "Order code (e.g. ZH-1001) or ID",
      required: true,
    },
  ],
  riskLevel: "high",
  requiresConfirmation: true,
  getConfirmationPrompt: (params) =>
    `Are you sure you want to refund order ${params.identifier}? This is an irreversible financial operation.`,
  handler: async (ctx, params) => {
    const resolver = new ZedEntityResolver(ctx.client, ctx.storeId);
    const resolved = await resolver.resolveOrder(params.identifier);

    if (resolved.status === "not_found") {
      return { success: false, message: `Order "${params.identifier}" not found.` };
    }
    if (resolved.status === "ambiguous") {
      return {
        success: false,
        message: `Multiple orders matched "${params.identifier}". Please pick one.`,
        data: resolved.ambiguous,
      };
    }

    const { data: order } = await ctx.client
      .from("orders")
      .select("id, order_code, customer_name, customer_email, customer_phone, total_price, payment_status")
      .eq("store_id", ctx.storeId)
      .eq("id", resolved.entity.id)
      .single();

    if (!order) {
      return { success: false, message: "Order data could not be loaded." };
    }

    if (order.payment_status === "refunded") {
      return { success: false, message: `Order ${order.order_code} is already marked as refunded.` };
    }

    const res = await updatePaymentStatus(order.id, "refunded");

    if (!res.success) {
      return { success: false, message: `Refund failed: ${res.error}` };
    }

    // Dispatch orders.refunded domain event
    dispatchDomainEvent({
      storeId: ctx.storeId,
      topic: "orders.refunded",
      orderCode: order.order_code,
      customerName: order.customer_name,
      customerEmail: order.customer_email || undefined,
      customerPhone: order.customer_phone || undefined,
      totalPrice: Number(order.total_price),
    }).catch(() => {});

    revalidatePath("/dashboard/orders");
    revalidatePath(`/dashboard/orders/${order.id}`);

    return {
      success: true,
      affectedEntity: { type: "order", id: order.id, name: `Order ${order.order_code}` },
      message: `Successfully processed refund of **Rs. ${Number(order.total_price).toLocaleString()}** for **Order ${order.order_code}** (${order.customer_name}). Payment status updated to **REFUNDED**.`,
    };
  },
};
