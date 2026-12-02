import { z } from "zod";
import { wrapUntrustedData } from "@/lib/agent/auth/rbac";
import { defineAgentTool } from "@/lib/agent/tools/registry";
import type { AgentToolDefinition } from "@/lib/agent/types";

function normalizePhone(phone: string | null | undefined): string {
  return String(phone || "").replace(/\D/g, "").slice(-10);
}

export function buildOrdersCodTools(): AgentToolDefinition[] {
  const searchOrders = defineAgentTool({
    name: "orders_search",
    pack: "orders_cod",
    description:
      "Search store orders by order code, customer name/email/phone, fulfillmentStatus, paymentStatus, or paymentMethod (e.g. 'cod').",
    inputSchema: z.object({
      query: z.string().max(120).optional(),
      fulfillmentStatus: z
        .enum(["unfulfilled", "shipped", "delivered", "fulfilled", "cancelled"])
        .optional(),
      paymentStatus: z
        .enum(["unpaid", "paid", "refunded", "partially_refunded"])
        .optional(),
      paymentMethod: z.string().max(40).optional(),
      limit: z.number().int().min(1).max(20).default(15),
    }),
    riskTier: 0,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    requiredPermissions: ["orders.manage_all_locations"],
    idempotent: true,
    uiComponentType: "data_card",
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      let req = ctx.supabase
        .from("orders")
        .select(
          "id, order_number, order_code, customer_name, customer_email, customer_phone, city, total_price, payment_method, fulfillment_status, payment_status, tracking_number, courier_name, created_at"
        )
        .eq("store_id", ctx.storeId)
        .order("created_at", { ascending: false })
        .limit(args.limit);

      if (args.fulfillmentStatus) req = req.eq("fulfillment_status", args.fulfillmentStatus);
      if (args.paymentStatus) req = req.eq("payment_status", args.paymentStatus);
      if (args.paymentMethod) req = req.ilike("payment_method", `%${args.paymentMethod.trim()}%`);
      if (args.query?.trim()) {
        const q = args.query.trim();
        req = req.or(
          `order_code.ilike.%${q}%,customer_name.ilike.%${q}%,customer_email.ilike.%${q}%,customer_phone.ilike.%${q}%`
        );
      }

      const { data, error } = await req;
      if (error) return { success: false, summary: error.message, error: error.message };

      const orders = data || [];
      return {
        success: true,
        summary: `Found ${orders.length} order(s).`,
        data: { count: orders.length, orders },
        uiComponentType: "data_card",
        uiPayload: {
          title: "Orders",
          columns: [
            { key: "order_code", label: "Order" },
            { key: "customer_name", label: "Customer" },
            { key: "total_price", label: "Total" },
            { key: "payment_status", label: "Payment" },
            { key: "fulfillment_status", label: "Fulfillment" },
          ],
          rows: orders.map((o: Record<string, unknown>) => ({
            id: o.id,
            order_code: o.order_code || `#${String(o.order_number || "")}`,
            customer_name: String(o.customer_name || ""),
            total_price: Number(o.total_price || 0),
            payment_status: String(o.payment_status || ""),
            fulfillment_status: String(o.fulfillment_status || ""),
          })),
        },
      };
    },
  });

  const getOrderDetails = defineAgentTool({
    name: "orders_get_detail",
    pack: "orders_cod",
    description: "Fetch full order record, line items, and timeline notes for an order UUID.",
    inputSchema: z.object({
      orderId: z.string().uuid(),
    }),
    riskTier: 0,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    requiredPermissions: ["orders.manage_all_locations"],
    idempotent: true,
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      const [{ data: order, error }, { data: items }] = await Promise.all([
        ctx.supabase
          .from("orders")
          .select("*")
          .eq("id", args.orderId)
          .eq("store_id", ctx.storeId)
          .maybeSingle(),
        ctx.supabase
          .from("order_items")
          .select("id, product_id, product_name, variant_name, quantity, unit_price, line_total")
          .eq("order_id", args.orderId),
      ]);

      if (error || !order) {
        return { success: false, summary: "Order not found.", error: error?.message || "Order not found." };
      }

      return {
        success: true,
        summary: `Loaded order ${String(order.order_code || order.order_number)}.`,
        data: {
          order: {
            ...order,
            shipping_address_safe: wrapUntrustedData("order.shipping_address", order.shipping_address),
          },
          items: items || [],
        },
      };
    },
  });

  const updateFulfillment = defineAgentTool({
    name: "orders_update_fulfillment",
    pack: "orders_cod",
    description:
      "Update an order's fulfillment status (unfulfilled, shipped, delivered, fulfilled) and optionally set courierName and trackingNumber.",
    inputSchema: z.object({
      orderId: z.string().uuid(),
      fulfillmentStatus: z.enum(["unfulfilled", "shipped", "delivered", "fulfilled"]),
      courierName: z.string().max(80).optional(),
      trackingNumber: z.string().max(80).optional(),
    }),
    riskTier: 1,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    requiredPermissions: ["orders.fulfill_orders"],
    idempotent: true,
    uiComponentType: "action_result",
    captureBeforeSnapshot: async (ctx, args) => {
      if (!ctx.storeId) return null;
      const { data } = await ctx.supabase
        .from("orders")
        .select("id, order_code, fulfillment_status, courier_name, tracking_number")
        .eq("id", args.orderId)
        .eq("store_id", ctx.storeId)
        .maybeSingle();
      if (!data) return null;
      return {
        entityType: "orders",
        entityIds: [args.orderId],
        records: [data as Record<string, unknown>],
        capturedAt: new Date().toISOString(),
      };
    },
    applyRollback: async (ctx, snapshot) => {
      if (!ctx.storeId || snapshot.records.length === 0) {
        return { success: false, summary: "No order snapshot available.", error: "Missing snapshot" };
      }
      const prev = snapshot.records[0];
      const { error } = await ctx.supabase
        .from("orders")
        .update({
          fulfillment_status: prev.fulfillment_status,
          courier_name: prev.courier_name,
          tracking_number: prev.tracking_number,
        })
        .eq("id", prev.id)
        .eq("store_id", ctx.storeId);
      if (error) return { success: false, summary: error.message, error: error.message };
      return {
        success: true,
        summary: `Restored order ${String(prev.order_code)} to "${String(prev.fulfillment_status)}".`,
      };
    },
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      const { data: order } = await ctx.supabase
        .from("orders")
        .select("id, order_code, fulfillment_status")
        .eq("id", args.orderId)
        .eq("store_id", ctx.storeId)
        .maybeSingle();
      if (!order) return { success: false, summary: "Order not found.", error: "Order not found." };
      if (order.fulfillment_status === "cancelled") {
        return { success: false, summary: "Cannot fulfill a cancelled order.", error: "Order is cancelled." };
      }

      const updates: Record<string, unknown> = { fulfillment_status: args.fulfillmentStatus };
      if (args.courierName !== undefined) updates.courier_name = args.courierName.trim() || null;
      if (args.trackingNumber !== undefined) updates.tracking_number = args.trackingNumber.trim() || null;

      const { error } = await ctx.supabase
        .from("orders")
        .update(updates)
        .eq("id", args.orderId)
        .eq("store_id", ctx.storeId);
      if (error) return { success: false, summary: error.message, error: error.message };

      return {
        success: true,
        summary: `Updated order ${String(order.order_code)} to ${args.fulfillmentStatus}.`,
        data: { orderId: args.orderId, fulfillmentStatus: args.fulfillmentStatus },
        deepLink: `/dashboard/orders/${args.orderId}`,
        uiComponentType: "action_result",
        uiPayload: {
          title: `Order ${String(order.order_code)} -> ${args.fulfillmentStatus}`,
          detail: args.trackingNumber ? `Tracking: ${args.trackingNumber}` : "Fulfillment updated",
          deepLink: `/dashboard/orders/${args.orderId}`,
          status: "success",
        },
      };
    },
  });

  const auditCodRiskBatch = defineAgentTool({
    name: "orders_audit_cod_risk",
    pack: "orders_cod",
    description:
      "Server-side batch analyzer for Cash-on-Delivery (COD) orders. Evaluates repeat cancelled phones/emails, missing addresses, and high-value unfulfilled COD orders without dumping raw tables.",
    inputSchema: z.object({
      days: z.number().int().min(1).max(90).default(14),
      minRiskScore: z.number().int().min(0).max(100).default(40),
      limit: z.number().int().min(1).max(20).default(15),
    }),
    riskTier: 0,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    requiredPermissions: ["orders.manage_all_locations"],
    idempotent: true,
    uiComponentType: "data_card",
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      const since = new Date(Date.now() - args.days * 24 * 60 * 60 * 1000).toISOString();

      const { data: orders, error } = await ctx.supabase
        .from("orders")
        .select(
          "id, order_code, order_number, customer_name, customer_phone, customer_email, shipping_address, city, total_price, payment_method, payment_status, fulfillment_status, admin_notes, created_at"
        )
        .eq("store_id", ctx.storeId)
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(300);

      if (error) return { success: false, summary: error.message, error: error.message };

      const phoneCancellations = new Map<string, number>();
      const phoneOrderCount = new Map<string, number>();
      for (const o of orders || []) {
        const phone = normalizePhone(o.customer_phone);
        if (!phone) continue;
        phoneOrderCount.set(phone, (phoneOrderCount.get(phone) || 0) + 1);
        if (o.fulfillment_status === "cancelled") {
          phoneCancellations.set(phone, (phoneCancellations.get(phone) || 0) + 1);
        }
      }

      const flagged: Array<{
        orderId: string;
        orderCode: string;
        customerName: string;
        phoneTail: string;
        totalPrice: number;
        riskScore: number;
        reasons: string[];
      }> = [];

      let codCount = 0;
      for (const o of orders || []) {
        const isCod = String(o.payment_method || "cod").toLowerCase().includes("cod");
        if (!isCod) continue;
        codCount += 1;

        let score = 0;
        const reasons: string[] = [];
        const phone = normalizePhone(o.customer_phone);
        const cancels = phone ? phoneCancellations.get(phone) || 0 : 0;
        const repeats = phone ? phoneOrderCount.get(phone) || 0 : 0;
        const addr = String(o.shipping_address || "").trim();
        const total = Number(o.total_price || 0);

        if (cancels >= 2) {
          score += 50;
          reasons.push(`${cancels} prior cancelled COD orders on phone`);
        } else if (cancels === 1) {
          score += 25;
          reasons.push("1 prior cancelled order on phone");
        }
        if (repeats >= 3 && o.fulfillment_status === "unfulfilled") {
          score += 20;
          reasons.push(`${repeats} concurrent orders in period`);
        }
        if (addr.length < 12) {
          score += 25;
          reasons.push("Short/incomplete shipping address");
        }
        if (total >= 15000 && o.payment_status === "unpaid") {
          score += 20;
          reasons.push(`High unpaid COD value (${total})`);
        }

        if (score >= args.minRiskScore) {
          flagged.push({
            orderId: String(o.id),
            orderCode: String(o.order_code || `#${String(o.order_number || "")}`),
            customerName: String(o.customer_name || "Guest"),
            phoneTail: phone ? `***${phone.slice(-4)}` : "none",
            totalPrice: total,
            riskScore: Math.min(100, score),
            reasons,
          });
        }
      }

      const topFlagged = flagged
        .sort((a, b) => b.riskScore - a.riskScore)
        .slice(0, args.limit);

      return {
        success: true,
        summary: `Audited ${codCount} COD orders over ${args.days}d: ${flagged.length} flagged (score >= ${args.minRiskScore}).`,
        data: {
          periodDays: args.days,
          totalCodOrders: codCount,
          flaggedCount: flagged.length,
          flaggedOrders: topFlagged,
        },
        uiComponentType: "data_card",
        uiPayload: {
          title: `COD Fraud-Shield Audit (${flagged.length} flagged)`,
          columns: [
            { key: "orderCode", label: "Order" },
            { key: "customerName", label: "Customer" },
            { key: "totalPrice", label: "COD Value" },
            { key: "riskScore", label: "Risk" },
            { key: "reasonSummary", label: "Signals" },
          ],
          rows: topFlagged.map((f) => ({
            id: f.orderId,
            orderCode: f.orderCode,
            customerName: f.customerName,
            totalPrice: f.totalPrice,
            riskScore: `${f.riskScore}/100`,
            reasonSummary: f.reasons.join("; "),
          })),
        },
      };
    },
  });

  const applyCodHold = defineAgentTool({
    name: "orders_apply_cod_hold",
    pack: "orders_cod",
    description:
      "Place flagged COD orders on internal verification hold by annotating admin_notes and optionally disabling COD for repeat blocked phone hashes. Tier 2 approval required.",
    inputSchema: z.object({
      orderIds: z.array(z.string().uuid()).min(1).max(25),
      holdReason: z.string().min(4).max(300),
    }),
    riskTier: 2,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    requiredPermissions: ["orders.manage_all_locations"],
    idempotent: true,
    uiComponentType: "action_result",
    buildDryRunDiff: async (ctx, args) => {
      const { data: rows } = await ctx.supabase
        .from("orders")
        .select("id, order_code, admin_notes, total_price")
        .eq("store_id", ctx.storeId!)
        .in("id", args.orderIds);

      return {
        title: `Place COD Verification Hold on ${args.orderIds.length} Order(s)`,
        description: `Adds COD Shield hold note: "${args.holdReason}".`,
        affectedCount: (rows || []).length || args.orderIds.length,
        items: (rows || []).slice(0, 10).map((r: Record<string, unknown>) => ({
          targetId: String(r.id),
          label: String(r.order_code || r.id),
          before: { admin_notes: r.admin_notes || "" },
          after: { admin_notes: `[COD_HOLD] ${args.holdReason}` },
        })),
      };
    },
    captureBeforeSnapshot: async (ctx, args) => {
      if (!ctx.storeId) return null;
      const { data } = await ctx.supabase
        .from("orders")
        .select("id, admin_notes")
        .eq("store_id", ctx.storeId)
        .in("id", args.orderIds);
      return {
        entityType: "orders",
        entityIds: args.orderIds,
        records: (data || []) as Array<Record<string, unknown>>,
        capturedAt: new Date().toISOString(),
      };
    },
    applyRollback: async (ctx, snapshot) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      for (const rec of snapshot.records) {
        await ctx.supabase
          .from("orders")
          .update({ admin_notes: rec.admin_notes ?? null })
          .eq("id", rec.id)
          .eq("store_id", ctx.storeId);
      }
      return { success: true, summary: `Removed COD hold note from ${snapshot.records.length} order(s).` };
    },
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      const note = `[COD_HOLD ${new Date().toISOString().slice(0, 10)}] ${args.holdReason}`;
      for (const orderId of args.orderIds) {
        await ctx.supabase
          .from("orders")
          .update({ admin_notes: note })
          .eq("id", orderId)
          .eq("store_id", ctx.storeId);
      }
      return {
        success: true,
        summary: `Placed COD verification hold on ${args.orderIds.length} order(s).`,
        data: { orderIds: args.orderIds, note },
        deepLink: "/dashboard/orders",
        uiComponentType: "action_result",
        uiPayload: {
          title: `COD Hold Applied (${args.orderIds.length} orders)`,
          detail: args.holdReason,
          deepLink: "/dashboard/orders",
          status: "success",
        },
      };
    },
  });

  const cancelOrderTool = defineAgentTool({
    name: "orders_cancel_and_refund",
    pack: "orders_cod",
    description:
      "Cancel an order and optionally mark payment refunded. Tier 2 approval required.",
    inputSchema: z.object({
      orderId: z.string().uuid(),
      reason: z.string().min(2).max(240),
      markRefunded: z.boolean().default(false),
    }),
    riskTier: 2,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    requiredPermissions: ["orders.cancel"],
    idempotent: true,
    uiComponentType: "action_result",
    buildDryRunDiff: async (ctx, args) => {
      const { data: order } = await ctx.supabase
        .from("orders")
        .select("id, order_code, fulfillment_status, payment_status, total_price")
        .eq("id", args.orderId)
        .eq("store_id", ctx.storeId!)
        .maybeSingle();
      return {
        title: `Cancel Order ${String(order?.order_code || args.orderId)}`,
        description: `Reason: ${args.reason}`,
        affectedCount: 1,
        items: [
          {
            targetId: args.orderId,
            label: String(order?.order_code || args.orderId),
            before: {
              fulfillment_status: order?.fulfillment_status ?? "unknown",
              payment_status: order?.payment_status ?? "unknown",
            },
            after: {
              fulfillment_status: "cancelled",
              payment_status: args.markRefunded ? "refunded" : order?.payment_status ?? "unpaid",
            },
          },
        ],
      };
    },
    captureBeforeSnapshot: async (ctx, args) => {
      if (!ctx.storeId) return null;
      const { data } = await ctx.supabase
        .from("orders")
        .select("id, order_code, fulfillment_status, payment_status, admin_notes")
        .eq("id", args.orderId)
        .eq("store_id", ctx.storeId)
        .maybeSingle();
      if (!data) return null;
      return {
        entityType: "orders",
        entityIds: [args.orderId],
        records: [data as Record<string, unknown>],
        capturedAt: new Date().toISOString(),
      };
    },
    applyRollback: async (ctx, snapshot) => {
      if (!ctx.storeId || snapshot.records.length === 0) {
        return { success: false, summary: "No order snapshot available.", error: "Missing snapshot" };
      }
      const prev = snapshot.records[0];
      await ctx.supabase
        .from("orders")
        .update({
          fulfillment_status: prev.fulfillment_status,
          payment_status: prev.payment_status,
          admin_notes: prev.admin_notes,
        })
        .eq("id", prev.id)
        .eq("store_id", ctx.storeId);
      return { success: true, summary: `Restored order ${String(prev.order_code)}.` };
    },
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      const updates: Record<string, unknown> = {
        fulfillment_status: "cancelled",
        admin_notes: `[CANCELLED] ${args.reason}`,
      };
      if (args.markRefunded) updates.payment_status = "refunded";

      const { data, error } = await ctx.supabase
        .from("orders")
        .update(updates)
        .eq("id", args.orderId)
        .eq("store_id", ctx.storeId)
        .select("id, order_code")
        .single();

      if (error || !data) return { success: false, summary: error?.message || "Order cancel failed.", error: error?.message };
      return {
        success: true,
        summary: `Cancelled order ${String(data.order_code)}.`,
        data: { orderId: data.id, cancelled: true },
        deepLink: `/dashboard/orders/${data.id}`,
        uiComponentType: "action_result",
        uiPayload: {
          title: `Cancelled ${String(data.order_code)}`,
          detail: args.reason,
          deepLink: `/dashboard/orders/${data.id}`,
          status: "success",
        },
      };
    },
  });

  const listReviews = defineAgentTool({
    name: "orders_list_reviews",
    pack: "orders_cod",
    description: "List product/store reviews submitted by customers (quarantined untrusted data).",
    inputSchema: z.object({
      status: z.enum(["pending", "published", "rejected"]).optional(),
      limit: z.number().int().min(1).max(20).default(15),
    }),
    riskTier: 0,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    idempotent: true,
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      let req = ctx.supabase
        .from("store_reviews")
        .select("id, product_id, customer_name, rating, comment, status, admin_reply, created_at")
        .eq("store_id", ctx.storeId)
        .order("created_at", { ascending: false })
        .limit(args.limit);
      if (args.status) req = req.eq("status", args.status);
      const { data, error } = await req;
      if (error) return { success: false, summary: error.message, error: error.message };
      const reviews = (data || []).map((r: Record<string, unknown>) => ({
        ...r,
        comment: wrapUntrustedData("review.comment", r.comment),
      }));
      return {
        success: true,
        summary: `Loaded ${reviews.length} customer review(s).`,
        data: { reviews },
      };
    },
  });

  const moderateReview = defineAgentTool({
    name: "orders_moderate_review",
    pack: "orders_cod",
    description: "Approve, reject, or reply to a customer review.",
    inputSchema: z.object({
      reviewId: z.string().uuid(),
      status: z.enum(["pending", "published", "rejected"]).optional(),
      adminReply: z.string().max(1000).optional(),
    }),
    riskTier: 1,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    idempotent: true,
    captureBeforeSnapshot: async (ctx, args) => {
      if (!ctx.storeId) return null;
      const { data } = await ctx.supabase
        .from("store_reviews")
        .select("id, status, admin_reply")
        .eq("id", args.reviewId)
        .eq("store_id", ctx.storeId)
        .maybeSingle();
      return data
        ? {
            entityType: "store_reviews",
            entityIds: [args.reviewId],
            records: [data as Record<string, unknown>],
            capturedAt: new Date().toISOString(),
          }
        : null;
    },
    applyRollback: async (ctx, snapshot) => {
      if (!ctx.storeId || !snapshot.records.length) return { success: false, summary: "Missing snapshot.", error: "No snapshot" };
      const prev = snapshot.records[0];
      await ctx.supabase
        .from("store_reviews")
        .update({ status: prev.status, admin_reply: prev.admin_reply })
        .eq("id", prev.id)
        .eq("store_id", ctx.storeId);
      return { success: true, summary: "Restored review moderation status." };
    },
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      const updates: Record<string, unknown> = {};
      if (args.status) updates.status = args.status;
      if (args.adminReply !== undefined) updates.admin_reply = args.adminReply.trim();
      const { error } = await ctx.supabase
        .from("store_reviews")
        .update(updates)
        .eq("id", args.reviewId)
        .eq("store_id", ctx.storeId);
      if (error) return { success: false, summary: error.message, error: error.message };
      return {
        success: true,
        summary: `Moderated review ${args.reviewId}.`,
        data: { reviewId: args.reviewId, ...updates },
        deepLink: "/dashboard/reviews",
      };
    },
  });

  return [
    searchOrders,
    getOrderDetails,
    updateFulfillment,
    auditCodRiskBatch,
    applyCodHold,
    cancelOrderTool,
    listReviews,
    moderateReview,
  ];
}
