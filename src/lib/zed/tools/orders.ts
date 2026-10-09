import type { ZedCommand } from "../types";
import { ZedEntityResolver } from "../entity-resolver";
import { updateFulfillmentStatus, updatePaymentStatus, cancelAndRestockOrder } from "@/app/dashboard/orders/actions";

export const orderSearchCommand: ZedCommand = {
  id: "orders.search",
  name: "Search Orders",
  description: "Search orders by order number, customer, payment status, or fulfillment status.",
  category: "orders",
  aliases: [
    "find order",
    "search orders",
    "list orders",
    "show orders",
    "unpaid orders",
    "recent orders",
    "unfulfilled orders",
  ],
  requiredPermissions: ["orders.view_all_locations"],
  parameters: [
    {
      name: "query",
      type: "string",
      description: "Order code, customer name, or phone",
      required: false,
    },
    {
      name: "paymentStatus",
      type: "enum",
      description: "Filter by payment status: unpaid, paid, refunded",
      required: false,
      enumValues: ["unpaid", "paid", "refunded"],
    },
    {
      name: "fulfillmentStatus",
      type: "enum",
      description: "Filter: unfulfilled, shipped, delivered, cancelled",
      required: false,
      enumValues: ["unfulfilled", "shipped", "delivered", "cancelled"],
    },
    {
      name: "limit",
      type: "number",
      description: "Number of orders to retrieve",
      required: false,
      defaultValue: 5,
    },
  ],
  riskLevel: "low",
  handler: async (ctx, params) => {
    let query = ctx.client
      .from("orders")
      .select("id, order_number, order_code, customer_name, total_price, payment_status, fulfillment_status, created_at")
      .eq("store_id", ctx.storeId)
      .order("created_at", { ascending: false });

    if (params.query) {
      query = query.or(
        `order_code.ilike.%${params.query}%,customer_name.ilike.%${params.query}%,customer_phone.ilike.%${params.query}%`
      );
    }

    if (params.paymentStatus) {
      query = query.eq("payment_status", params.paymentStatus);
    }

    if (params.fulfillmentStatus) {
      query = query.eq("fulfillment_status", params.fulfillmentStatus);
    }

    const limit = Math.min(params.limit || 5, 15);
    const { data: orders, error } = await query.limit(limit);

    if (error) {
      return { success: false, message: "Failed to search orders.", error: error.message };
    }

    if (!orders || orders.length === 0) {
      return {
        success: true,
        data: [],
        message: "No orders found matching the specified criteria.",
      };
    }

    const lines = orders.map((o) => {
      const payBadge = o.payment_status === "paid" ? "✅ Paid" : "⏳ Unpaid";
      return `• **Order ${o.order_code}** — ${o.customer_name} | Rs. ${Number(o.total_price).toLocaleString()} | ${payBadge} | Status: ${o.fulfillment_status}`;
    });

    return {
      success: true,
      data: orders,
      message: `Found ${orders.length} order${orders.length > 1 ? "s" : ""}:\n${lines.join("\n")}`,
    };
  },
};

export const orderGetCommand: ZedCommand = {
  id: "orders.get",
  name: "Get Order Details",
  description: "View complete information, line items, address, and timeline for an order.",
  category: "orders",
  aliases: ["show order", "view order", "order details", "check order", "open order"],
  requiredPermissions: ["orders.view_all_locations"],
  parameters: [
    {
      name: "identifier",
      type: "string",
      description: "Order code (e.g. ZH-1001 or 1001) or ID",
      required: true,
    },
  ],
  riskLevel: "low",
  handler: async (ctx, params) => {
    const resolver = new ZedEntityResolver(ctx.client, ctx.storeId);
    const resolved = await resolver.resolveOrder(params.identifier);

    if (resolved.status === "not_found") {
      return { success: false, message: `Could not find order matching "${params.identifier}".` };
    }
    if (resolved.status === "ambiguous") {
      return {
        success: false,
        message: `Multiple orders matched "${params.identifier}". Please select one.`,
        data: resolved.ambiguous,
      };
    }

    const { data: order } = await ctx.client
      .from("orders")
      .select("*, order_items(*)")
      .eq("store_id", ctx.storeId)
      .eq("id", resolved.entity.id)
      .single();

    if (!order) {
      return { success: false, message: "Order data could not be loaded." };
    }

    const items = order.order_items || [];
    const itemsSummary = items
      .map((it: any) => `  - ${it.quantity}x ${it.product_name} (${it.variant_name || "Standard"}) @ Rs. ${Number(it.price).toLocaleString()}`)
      .join("\n");

    const dateStr = new Date(order.created_at).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    return {
      success: true,
      data: order,
      affectedEntity: { type: "order", id: order.id, name: `Order ${order.order_code}` },
      message:
        `**Order ${order.order_code}** (${dateStr})\n` +
        `• Customer: **${order.customer_name}** (${order.customer_phone})\n` +
        `• Address: ${order.shipping_address}, ${order.city}\n` +
        `• Total: **Rs. ${Number(order.total_price).toLocaleString()}** (Payment: ${order.payment_status.toUpperCase()})\n` +
        `• Fulfillment: **${order.fulfillment_status.toUpperCase()}** ${order.courier_name ? `via ${order.courier_name} (${order.tracking_number || "No tracking"})` : ""}\n` +
        (items.length > 0 ? `• **Items (${items.length}):**\n${itemsSummary}` : ""),
    };
  },
};

export const orderFulfillCommand: ZedCommand = {
  id: "orders.fulfill",
  name: "Fulfill Order",
  description: "Mark an unfulfilled order as fulfilled or shipped, with optional courier tracking.",
  category: "orders",
  aliases: ["fulfill order", "ship order", "mark fulfilled", "dispatch order"],
  requiredPermissions: ["orders.fulfill_orders"],
  parameters: [
    {
      name: "identifier",
      type: "string",
      description: "Order code or number (e.g. ZH-1001)",
      required: true,
    },
    {
      name: "courierName",
      type: "string",
      description: "Name of courier (e.g. Trax, Leopard, TCS)",
      required: false,
    },
    {
      name: "trackingNumber",
      type: "string",
      description: "Courier tracking consignment number",
      required: false,
    },
  ],
  riskLevel: "medium",
  requiresConfirmation: false,
  handler: async (ctx, params) => {
    const resolver = new ZedEntityResolver(ctx.client, ctx.storeId);
    const resolved = await resolver.resolveOrder(params.identifier);

    if (resolved.status === "not_found") {
      return { success: false, message: `Order "${params.identifier}" not found.` };
    }
    if (resolved.status === "ambiguous") {
      return {
        success: false,
        message: `Multiple orders matched "${params.identifier}". Please select one.`,
        data: resolved.ambiguous,
      };
    }

    const result = await updateFulfillmentStatus(
      resolved.entity.id,
      "fulfilled",
      params.courierName,
      params.trackingNumber
    );

    if (!result.success) {
      return { success: false, message: `Fulfillment failed: ${result.error}` };
    }

    return {
      success: true,
      affectedEntity: { type: "order", id: resolved.entity.id, name: resolved.entity.name },
      message: `**${resolved.entity.name}** has been marked as **FULFILLED**${params.trackingNumber ? ` (Tracking: ${params.trackingNumber})` : ""}. Notification sent to customer.`,
    };
  },
};

export const orderCancelCommand: ZedCommand = {
  id: "orders.cancel",
  name: "Cancel Order",
  description: "Cancel an order and record cancellation in the audit timeline.",
  category: "orders",
  aliases: ["cancel order", "void order"],
  requiredPermissions: ["orders.cancel"],
  parameters: [
    {
      name: "identifier",
      type: "string",
      description: "Order code or ID",
      required: true,
    },
    {
      name: "reason",
      type: "string",
      description: "Reason for cancellation",
      required: false,
      defaultValue: "Cancelled by store operator via Zed",
    },
  ],
  riskLevel: "high",
  requiresConfirmation: true,
  getConfirmationPrompt: (params) =>
    `Are you sure you want to cancel order ${params.identifier}? This is an irreversible operation.`,
  handler: async (ctx, params) => {
    const resolver = new ZedEntityResolver(ctx.client, ctx.storeId);
    const resolved = await resolver.resolveOrder(params.identifier);

    if (resolved.status === "not_found") {
      return { success: false, message: `Order "${params.identifier}" not found.` };
    }
    if (resolved.status === "ambiguous") {
      return {
        success: false,
        message: `Multiple orders matched "${params.identifier}". Please select one.`,
        data: resolved.ambiguous,
      };
    }

    const result = await cancelAndRestockOrder(resolved.entity.id, true);

    if (!result.success) {
      return { success: false, message: `Failed to cancel order: ${result.error}` };
    }

    return {
      success: true,
      affectedEntity: { type: "order", id: resolved.entity.id, name: resolved.entity.name },
      message: `**${resolved.entity.name}** has been successfully **CANCELLED**.`,
    };
  },
};

export const orderMarkPaidCommand: ZedCommand = {
  id: "orders.mark_paid",
  name: "Mark Order Paid",
  description: "Update the payment status of an unpaid order to paid.",
  category: "orders",
  aliases: ["mark order paid", "confirm payment", "order paid"],
  requiredPermissions: ["orders.edit"],
  parameters: [
    {
      name: "identifier",
      type: "string",
      description: "Order code or ID",
      required: true,
    },
  ],
  riskLevel: "medium",
  requiresConfirmation: false,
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

    const result = await updatePaymentStatus(resolved.entity.id, "paid");

    if (!result.success) {
      return { success: false, message: `Failed to update payment: ${result.error}` };
    }

    return {
      success: true,
      affectedEntity: { type: "order", id: resolved.entity.id, name: resolved.entity.name },
      message: `**${resolved.entity.name}** payment status updated to **PAID**.`,
    };
  },
};
