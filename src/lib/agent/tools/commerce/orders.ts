import { z } from "zod";
import { CheckoutEngine } from "@/lib/commerce/checkout-engine";
import { dispatchDomainEvent } from "@/lib/events/domain-events";
import { adjustProductStockAtomic } from "@/lib/inventory";
import { formatRecordsForModel } from "./helpers";
import type { AgentToolDefinition } from "../../types";

export function createOrdersTools(): AgentToolDefinition<any>[] {
  const searchOrdersSchema = z.object({
    status: z.string().optional(),
    search: z.string().optional(),
    limit: z.number().int().min(1).max(100).optional(),
  });
  const searchOrders: AgentToolDefinition<typeof searchOrdersSchema> = {
    name: "orders.search",
    fnName: "orders_search",
    namespace: "commerce.orders",
    description: "Search and list orders filtered by status, customer name/phone/code, or recent order date.",
    inputSchema: searchOrdersSchema,
    requiredPermissions: ["orders.manage_all_locations"],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 8000,
    auditPolicy: "none",
    keywords: ["orders", "search", "status", "list", "tracking"],
    handler: async (args, ctx) => {
      let query = ctx.client
        .from("orders")
        .select("id, order_code, order_number, customer_name, customer_phone, customer_email, status, payment_method, payment_status, fulfillment_status, total_price, tracking_number, created_at")
        .eq("store_id", ctx.actor.storeId)
        .order("created_at", { ascending: false })
        .limit(args.limit ?? 30);

      if (args.status) query = query.eq("status", args.status);
      if (args.search) {
        query = query.or(
          `order_code.ilike.%${args.search}%,customer_name.ilike.%${args.search}%,customer_phone.ilike.%${args.search}%`
        );
      }

      const { data, error } = await query;
      if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };

      return {
        success: true,
        message: `Found ${(data || []).length} orders.`,
        data: formatRecordsForModel(data || [], "orders"),
      };
    },
  };

  const getOrderDetailSchema = z.object({
    orderId: z.string().uuid().optional(),
    orderCode: z.string().optional(),
  });
  const getOrderDetail: AgentToolDefinition<typeof getOrderDetailSchema> = {
    name: "orders.get_detail",
    fnName: "orders_get_detail",
    namespace: "commerce.orders",
    description: "Read full details for a single order including line items, shipping details, and event timeline.",
    inputSchema: getOrderDetailSchema,
    requiredPermissions: ["orders.manage_all_locations"],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 8000,
    auditPolicy: "none",
    keywords: ["order detail", "line items", "invoice", "tracking"],
    handler: async (args, ctx) => {
      if (!args.orderId && !args.orderCode) {
        return { success: false, errorCode: "VALIDATION_ERROR", message: "orderId or orderCode is required." };
      }
      let q = ctx.client.from("orders").select("*").eq("store_id", ctx.actor.storeId);
      q = args.orderId ? q.eq("id", args.orderId) : q.eq("order_code", args.orderCode);
      const { data: order, error } = await q.maybeSingle();
      if (error || !order) return { success: false, errorCode: "NOT_FOUND", message: "Order not found." };

      const [itemsRes, eventsRes, returnsRes] = await Promise.all([
        ctx.client.from("order_items").select("*").eq("order_id", order.id),
        ctx.client.from("order_events").select("*").eq("order_id", order.id).order("created_at", { ascending: true }),
        ctx.client.from("order_returns").select("*").eq("order_id", order.id),
      ]);

      return {
        success: true,
        message: `Loaded order ${order.order_code || order.id} (status: ${order.status}, total: ${order.total_price}).`,
        data: {
          order,
          items: itemsRes.data || [],
          events: eventsRes.data || [],
          returns: returnsRes.data || [],
        },
      };
    },
  };

  const createOrderSchema = z.object({
    customerName: z.string().min(1),
    customerPhone: z.string().optional(),
    customerEmail: z.string().email().optional(),
    shippingAddress: z.string().min(2),
    city: z.string().min(1),
    paymentMethod: z.string().default("cod"),
    items: z
      .array(
        z.object({
          productId: z.string().uuid(),
          variantId: z.string().uuid().optional(),
          quantity: z.number().int().min(1),
        })
      )
      .min(1),
    discountAmount: z.number().min(0).optional(),
    shippingFee: z.number().min(0).optional(),
    orderNotes: z.string().max(500).optional(),
    idempotencyKey: z.string().optional(),
  });
  const createOrder: AgentToolDefinition<typeof createOrderSchema> = {
    name: "orders.create",
    fnName: "orders_create",
    namespace: "commerce.orders",
    description:
      "Create a real store order routed through CheckoutEngine (server-side pricing, inventory hold, ACID order commit, and domain event dispatch).",
    inputSchema: createOrderSchema,
    requiredPermissions: ["checkout.shipping_delivery_orders"],
    riskLevel: "high",
    idempotent: true,
    timeoutMs: 15000,
    auditPolicy: "always",
    keywords: ["create order", "draft order", "checkout", "phone order"],
    handler: async (args, ctx) => {
      const productIds = args.items.map((i) => i.productId);
      const { data: products, error: pErr } = await ctx.client
        .from("products")
        .select("id, name, price, stock_tracking_enabled")
        .eq("store_id", ctx.actor.storeId)
        .in("id", productIds);

      if (pErr || !products || products.length === 0) {
        return { success: false, errorCode: "NOT_FOUND", message: "No matching products found in store." };
      }

      const prodMap = new Map<string, any>(products.map((p: any) => [p.id, p]));
      const orderItems = [];
      let subtotal = 0;

      for (const reqItem of args.items) {
        const prod = prodMap.get(reqItem.productId);
        if (!prod) {
          return { success: false, errorCode: "NOT_FOUND", message: `Product ${reqItem.productId} not found.` };
        }
        const unitPrice = Number(prod.price || 0);
        const lineTotal = unitPrice * reqItem.quantity;
        subtotal += lineTotal;
        orderItems.push({
          productId: prod.id,
          variantId: reqItem.variantId || null,
          productName: prod.name,
          price: unitPrice,
          quantity: reqItem.quantity,
          lineTotal,
          stockTrackingEnabled: prod.stock_tracking_enabled !== false,
        });
      }

      const shippingFee = args.shippingFee ?? 0;
      const discountAmount = Math.min(subtotal, args.discountAmount ?? 0);
      const totalPrice = Math.max(0, subtotal + shippingFee - discountAmount);

      // Acquire checkout inventory hold first via CheckoutEngine
      const holdRes = await CheckoutEngine.acquireHold(
        ctx.client,
        ctx.actor.storeId,
        null,
        orderItems.map((i) => ({
          productId: i.productId,
          variantId: i.variantId,
          productName: i.productName,
          quantity: i.quantity,
        }))
      );

      if (!holdRes.success) {
        return {
          success: false,
          errorCode: "VALIDATION_ERROR",
          message: holdRes.error || "Inventory hold could not be acquired.",
        };
      }

      const commitRes = await CheckoutEngine.commitOrder(
        ctx.client,
        ctx.actor.storeId,
        null,
        {
          customerName: args.customerName,
          customerPhone: args.customerPhone || null,
          customerEmail: args.customerEmail || null,
          shippingAddress: args.shippingAddress,
          city: args.city,
          orderNotes: args.orderNotes || "Created by Axes Agent",
          subtotal,
          shippingFee,
          discountAmount,
          totalPrice,
          paymentMethod: args.paymentMethod,
        },
        orderItems,
        args.idempotencyKey
      );

      if (!commitRes.success) {
        return {
          success: false,
          errorCode: "INTERNAL_ERROR",
          message: commitRes.error || "CheckoutEngine order commit failed.",
        };
      }

      await dispatchDomainEvent({
        storeId: ctx.actor.storeId,
        storeName: ctx.actor.storeName,
        topic: "orders.created",
        orderCode: commitRes.orderCode,
        orderNumber: String(commitRes.orderNumber || ""),
        customerName: args.customerName,
        customerEmail: args.customerEmail,
        customerPhone: args.customerPhone,
        shippingAddress: args.shippingAddress,
        city: args.city,
        subtotal,
        shippingFee,
        discountAmount,
        totalPrice: commitRes.totalPrice ?? totalPrice,
        paymentMethod: args.paymentMethod,
      }).catch(() => {});

      return {
        success: true,
        mutated: true,
        affectedEntity: { type: "order", id: commitRes.orderId || "", name: commitRes.orderCode },
        message: `Created order ${commitRes.orderCode || commitRes.orderId} for ${args.customerName} (total: ${commitRes.totalPrice ?? totalPrice}).`,
        data: commitRes,
      };
    },
  };

  const updateFulfillmentSchema = z.object({
    orderId: z.string().uuid(),
    status: z.enum(["pending", "confirmed", "processing", "shipped", "delivered"]).optional(),
    fulfillmentStatus: z.enum(["unfulfilled", "partial", "fulfilled"]).optional(),
    trackingNumber: z.string().max(120).optional(),
    courierName: z.string().max(80).optional(),
    note: z.string().max(400).optional(),
  });
  const updateFulfillment: AgentToolDefinition<typeof updateFulfillmentSchema> = {
    name: "orders.update_fulfillment",
    fnName: "orders_update_fulfillment",
    namespace: "commerce.orders",
    description: "Update order status, fulfillment status, tracking number, and courier details, emitting standard order notifications.",
    inputSchema: updateFulfillmentSchema,
    requiredPermissions: ["orders.fulfill_orders"],
    riskLevel: "medium",
    idempotent: true,
    timeoutMs: 10000,
    auditPolicy: "mutations_only",
    keywords: ["fulfill", "shipped", "tracking", "courier", "update order", "delivered"],
    handler: async (args, ctx) => {
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (args.status) patch.status = args.status;
      if (args.fulfillmentStatus) patch.fulfillment_status = args.fulfillmentStatus;
      if (args.trackingNumber !== undefined) patch.tracking_number = args.trackingNumber;
      if (args.courierName !== undefined) patch.courier_name = args.courierName;

      const { data: order, error } = await ctx.client
        .from("orders")
        .update(patch)
        .eq("id", args.orderId)
        .eq("store_id", ctx.actor.storeId)
        .select("*")
        .maybeSingle();

      if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
      if (!order) return { success: false, errorCode: "NOT_FOUND", message: "Order not found." };

      await ctx.client.from("order_events").insert({
        order_id: order.id,
        store_id: ctx.actor.storeId,
        event_type: args.status === "shipped" || args.fulfillmentStatus === "fulfilled" ? "fulfilled" : "updated",
        title: `Order updated (${order.status})`,
        description: args.note || (args.trackingNumber ? `Tracking: ${args.trackingNumber}` : "Status updated via Axes Agent"),
      }).catch(() => {});

      const isFulfilled = args.status === "shipped" || args.fulfillmentStatus === "fulfilled";
      await dispatchDomainEvent({
        storeId: ctx.actor.storeId,
        storeName: ctx.actor.storeName,
        topic: isFulfilled ? "orders.fulfilled" : "orders.edited",
        orderCode: order.order_code,
        customerName: order.customer_name,
        customerEmail: order.customer_email,
        customerPhone: order.customer_phone,
        trackingNumber: order.tracking_number,
        courierName: args.courierName,
        totalPrice: Number(order.total_price || 0),
      }).catch(() => {});

      return {
        success: true,
        mutated: true,
        affectedEntity: { type: "order", id: order.id, name: order.order_code },
        message: `Updated order ${order.order_code || order.id} -> status: ${order.status}${args.trackingNumber ? ` (tracking: ${args.trackingNumber})` : ""}.`,
        data: order,
      };
    },
  };

  const cancelOrderSchema = z.object({
    orderId: z.string().uuid(),
    reason: z.string().min(2).max(400),
    restockItems: z.boolean().default(true),
  });
  const cancelOrder: AgentToolDefinition<typeof cancelOrderSchema> = {
    name: "orders.cancel",
    fnName: "orders_cancel",
    namespace: "commerce.orders",
    description: "Cancel an active order, optionally restocking its line items atomically back to inventory, and trigger cancellation webhooks/notifications.",
    inputSchema: cancelOrderSchema,
    requiredPermissions: ["orders.cancel"],
    riskLevel: "high",
    idempotent: true,
    timeoutMs: 12000,
    auditPolicy: "always",
    keywords: ["cancel order", "restock", "abort order"],
    handler: async (args, ctx) => {
      const { data: existing } = await ctx.client
        .from("orders")
        .select("*")
        .eq("id", args.orderId)
        .eq("store_id", ctx.actor.storeId)
        .maybeSingle();

      if (!existing) return { success: false, errorCode: "NOT_FOUND", message: "Order not found." };
      if (existing.status === "cancelled") {
        return { success: true, mutated: false, message: `Order ${existing.order_code} is already cancelled.` };
      }

      const { data: cancelled, error } = await ctx.client
        .from("orders")
        .update({ status: "cancelled", updated_at: new Date().toISOString() })
        .eq("id", existing.id)
        .eq("store_id", ctx.actor.storeId)
        .select("*")
        .single();

      if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };

      let restockedCount = 0;
      if (args.restockItems) {
        const { data: items } = await ctx.client
          .from("order_items")
          .select("product_id, quantity")
          .eq("order_id", existing.id);
        for (const it of items || []) {
          if (it.product_id && Number(it.quantity) > 0) {
            const res = await adjustProductStockAtomic(ctx.client, it.product_id, Number(it.quantity));
            if (res.success) restockedCount++;
          }
        }
      }

      await dispatchDomainEvent({
        storeId: ctx.actor.storeId,
        storeName: ctx.actor.storeName,
        topic: "orders.cancelled",
        orderCode: cancelled.order_code,
        customerName: cancelled.customer_name,
        customerEmail: cancelled.customer_email,
        totalPrice: Number(cancelled.total_price || 0),
        metadata: { reason: args.reason, restockedCount },
      }).catch(() => {});

      return {
        success: true,
        mutated: true,
        affectedEntity: { type: "order", id: cancelled.id, name: cancelled.order_code },
        message: `Cancelled order ${cancelled.order_code || cancelled.id} (reason: ${args.reason}; restocked ${restockedCount} items).`,
        data: { order: cancelled, restockedCount },
      };
    },
  };

  const manageReturnsRefundsSchema = z.object({
    action: z.enum(["list", "create_request", "approve", "reject", "complete_refund"]),
    returnId: z.string().uuid().optional(),
    orderId: z.string().uuid().optional(),
    requestType: z.enum(["refund", "exchange", "store_credit"]).optional(),
    reason: z
      .enum(["defective_or_damaged", "wrong_item_received", "size_fit_issue", "not_as_described", "changed_mind"])
      .optional(),
    merchantNotes: z.string().max(600).optional(),
  });
  const manageReturnsRefunds: AgentToolDefinition<typeof manageReturnsRefundsSchema> = {
    name: "orders.returns_and_refunds",
    fnName: "orders_returns_and_refunds",
    namespace: "commerce.orders",
    description: "List RMA return requests, create a return case, approve/reject requests, or complete a refund/store-credit settlement.",
    inputSchema: manageReturnsRefundsSchema,
    requiredPermissions: ["orders.return_exchange"],
    riskLevel: "high",
    idempotent: true,
    timeoutMs: 12000,
    auditPolicy: "always",
    keywords: ["return", "refund", "rma", "exchange", "store credit"],
    handler: async (args, ctx) => {
      if (args.action === "list") {
        const { data, error } = await ctx.client
          .from("order_returns")
          .select("*")
          .eq("store_id", ctx.actor.storeId)
          .order("created_at", { ascending: false })
          .limit(40);
        if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
        return { success: true, message: `Loaded ${(data || []).length} return requests.`, data: { returns: data || [] } };
      }

      if (args.action === "create_request") {
        if (!args.orderId) return { success: false, errorCode: "VALIDATION_ERROR", message: "orderId is required." };
        const { data: order } = await ctx.client
          .from("orders")
          .select("id, order_code, customer_name, customer_phone")
          .eq("id", args.orderId)
          .eq("store_id", ctx.actor.storeId)
          .maybeSingle();
        if (!order) return { success: false, errorCode: "NOT_FOUND", message: "Order not found." };

        const { data, error } = await ctx.client
          .from("order_returns")
          .insert({
            store_id: ctx.actor.storeId,
            order_id: order.id,
            order_code: order.order_code || order.id.slice(0, 8),
            customer_name: order.customer_name || "Customer",
            customer_phone: order.customer_phone || "",
            request_type: args.requestType || "refund",
            reason: args.reason || "changed_mind",
            status: "pending",
            merchant_notes: args.merchantNotes || null,
          })
          .select("*")
          .single();

        if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
        await dispatchDomainEvent({
          storeId: ctx.actor.storeId,
          storeName: ctx.actor.storeName,
          topic: "returns.created",
          orderCode: data.order_code,
          customerName: data.customer_name,
        }).catch(() => {});

        return { success: true, mutated: true, affectedEntity: { type: "order_return", id: data.id }, message: `Created RMA return for ${data.order_code}.`, data };
      }

      if (!args.returnId) return { success: false, errorCode: "VALIDATION_ERROR", message: "returnId is required." };
      const statusMap: Record<string, string> = {
        approve: "approved",
        reject: "rejected",
        complete_refund: "completed",
      };
      const nextStatus = statusMap[args.action];
      const { data: updated, error } = await ctx.client
        .from("order_returns")
        .update({
          status: nextStatus,
          merchant_notes: args.merchantNotes || undefined,
          updated_at: new Date().toISOString(),
        })
        .eq("id", args.returnId)
        .eq("store_id", ctx.actor.storeId)
        .select("*")
        .maybeSingle();

      if (error || !updated) return { success: false, errorCode: "NOT_FOUND", message: error?.message || "Return request not found." };

      if (args.action === "complete_refund") {
        await ctx.client
          .from("orders")
          .update({ payment_status: "refunded", updated_at: new Date().toISOString() })
          .eq("id", updated.order_id)
          .eq("store_id", ctx.actor.storeId);
      }

      await dispatchDomainEvent({
        storeId: ctx.actor.storeId,
        storeName: ctx.actor.storeName,
        topic:
          args.action === "approve"
            ? "returns.approved"
            : args.action === "reject"
              ? "returns.declined"
              : "orders.refunded",
        orderCode: updated.order_code,
        customerName: updated.customer_name,
      }).catch(() => {});

      return {
        success: true,
        mutated: true,
        affectedEntity: { type: "order_return", id: updated.id, name: updated.order_code },
        message: `Return request for ${updated.order_code} marked as ${nextStatus}.`,
        data: updated,
      };
    },
  };

  return [searchOrders, getOrderDetail, createOrder, updateFulfillment, cancelOrder, manageReturnsRefunds];
}
