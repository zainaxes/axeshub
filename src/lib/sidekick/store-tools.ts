import { defineTool } from "@copilotkit/runtime/v2";
import { z } from "zod";
import { getScopedClient, type StoreContext } from "@/lib/current-store";
import { adjustProductStockAtomic, adjustVariantStockAtomic } from "@/lib/inventory";
import {
  classifyToolRisk,
  evaluateExecutionPolicy,
  recordPolicyAudit,
} from "./execution-policy";
import type { ExecutionMode } from "./models";
import {
  createProduct,
  updateProduct,
  toggleProductStatus,
} from "@/app/dashboard/products/actions";
import { createCategory, updateCategory } from "@/app/dashboard/categories/actions";
import {
  updateFulfillmentStatus,
  updatePaymentStatus,
  updateAdminNotes,
} from "@/app/dashboard/orders/actions";
import { updateReturnStatus } from "@/app/dashboard/returns/actions";
import { updateReviewStatus, replyToReview } from "@/app/dashboard/reviews/actions";
import { createDiscount, toggleDiscountActive } from "@/app/dashboard/discounts/actions";
import { createCoupon, toggleCouponActive } from "@/app/dashboard/coupons/actions";

export interface ToolPolicyContext {
  mode: ExecutionMode;
  approvedTools?: Set<string>;
  standingCriticalApproved?: boolean;
}

export function buildStoreTools(
  ctx: StoreContext,
  policyCtx: ToolPolicyContext = { mode: "auto" }
) {
  const storeId = ctx.storeId;

  const runWithPolicy = async <T>(
    toolName: string,
    resourceSummary: string,
    fn: () => Promise<T>
  ): Promise<T | Record<string, unknown>> => {
    const riskLevel = classifyToolRisk(toolName);
    const decision = evaluateExecutionPolicy({
      mode: policyCtx.mode,
      storeId: ctx.storeId,
      userId: ctx.userId,
      toolName,
      riskLevel,
      resourceSummary,
      approvedTools: policyCtx.approvedTools,
      standingCriticalApproved: policyCtx.standingCriticalApproved,
    });

    if (!decision.permitted) {
      recordPolicyAudit({
        timestamp: new Date().toISOString(),
        storeId: ctx.storeId,
        userId: ctx.userId,
        mode: policyCtx.mode,
        toolName,
        riskLevel,
        decision: decision.requiresApproval ? "approval_required" : "blocked",
        resourceSummary,
      });

      if (decision.requiresApproval) {
        return {
          success: false,
          status: "approval_required",
          requiresApproval: true,
          toolName,
          riskLevel,
          resourceSummary,
          message: `${decision.reason} Call requestToolApproval with toolName="${toolName}" and resourceSummary="${resourceSummary}" to ask the user for permission.`,
        };
      }

      return {
        success: false,
        status: "blocked",
        message: decision.reason,
      };
    }

    const maxAttempts = policyCtx.mode === "turbo" ? 2 : 1;
    let lastError: unknown;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const result = await fn();
        recordPolicyAudit({
          timestamp: new Date().toISOString(),
          storeId: ctx.storeId,
          userId: ctx.userId,
          mode: policyCtx.mode,
          toolName,
          riskLevel,
          decision: "executed",
          resourceSummary,
        });
        return result;
      } catch (err) {
        lastError = err;
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 250));
        }
      }
    }

    recordPolicyAudit({
      timestamp: new Date().toISOString(),
      storeId: ctx.storeId,
      userId: ctx.userId,
      mode: policyCtx.mode,
      toolName,
      riskLevel,
      decision: "error",
      resourceSummary,
    });

    return {
      success: false,
      error: lastError instanceof Error ? lastError.message : "Tool execution failed",
    };
  };

  const withPolicy = <TArgs, TRes>(
    toolName: string,
    describeResource: (args: TArgs) => string,
    fn: (args: TArgs) => Promise<TRes>
  ) => {
    return (args: TArgs) =>
      runWithPolicy(toolName, describeResource(args), () => fn(args));
  };

  // =========================================================================
  // 1. PRODUCTS & INVENTORY
  // =========================================================================

  const searchProducts = defineTool({
    name: "searchProducts",
    description:
      "Search store products by name/query, status (published, draft), categoryId, or lowStockThreshold (use 0 for out-of-stock). Always call this before updating or deleting a product to get exact product IDs.",
    parameters: z.object({
      query: z.string().optional().describe("Partial product name to search"),
      status: z.enum(["published", "draft"]).optional(),
      categoryId: z.string().optional(),
      lowStockThreshold: z
        .number()
        .int()
        .min(0)
        .optional()
        .describe("Filter products with stock_quantity <= threshold (use 0 for out-of-stock)"),
      limit: z.number().int().min(1).max(50).default(20),
    }),
    execute: async ({ query, status, categoryId, lowStockThreshold, limit }) => {
      const supabase = await getScopedClient(ctx.isSuperAdmin);
      let req = supabase
        .from("products")
        .select(
          "id, name, slug, price, sale_price, stock_quantity, stock_tracking_enabled, status, category_id, is_hero_featured, created_at"
        )
        .eq("store_id", storeId)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (query?.trim()) {
        req = req.ilike("name", `%${query.trim()}%`);
      }
      if (status) {
        req = req.eq("status", status);
      }
      if (categoryId) {
        req = req.eq("category_id", categoryId);
      }
      if (typeof lowStockThreshold === "number") {
        req = req.lte("stock_quantity", lowStockThreshold);
      }

      const { data, error } = await req;
      if (error) return { success: false, error: error.message };
      return { success: true, count: data?.length || 0, products: data || [] };
    },
  });

  const getProductDetails = defineTool({
    name: "getProductDetails",
    description:
      "Fetch full details for a single product including variants, description, overview, and care instructions.",
    parameters: z.object({
      productId: z.string().uuid().describe("Exact UUID of the product"),
    }),
    execute: async ({ productId }) => {
      const supabase = await getScopedClient(ctx.isSuperAdmin);
      const { data: product, error } = await supabase
        .from("products")
        .select("*")
        .eq("id", productId)
        .eq("store_id", storeId)
        .single();

      if (error || !product) {
        return { success: false, error: error?.message || "Product not found." };
      }

      const { data: variants } = await supabase
        .from("product_variants")
        .select("id, name, stock_quantity, sku, price")
        .eq("product_id", productId)
        .eq("store_id", storeId);

      return { success: true, product, variants: variants || [] };
    },
  });

  const createStoreProduct = defineTool({
    name: "createProduct",
    description: "Create a new product in the store catalog.",
    parameters: z.object({
      name: z.string().min(1),
      price: z.number().min(0),
      salePrice: z.number().min(0).nullable().optional(),
      description: z.string().optional(),
      overview: z.string().optional(),
      productCare: z.string().optional(),
      categoryId: z.string().uuid().nullable().optional(),
      stockTrackingEnabled: z.boolean().default(true),
      stockQuantity: z.number().int().min(0).default(0),
      status: z.enum(["published", "draft"]).default("published"),
      isHeroFeatured: z.boolean().default(false),
      variants: z
        .array(
          z.object({
            name: z.string().min(1),
            stockQuantity: z.number().int().min(0),
          })
        )
        .default([]),
    }),
    execute: async (args) => {
      const res = await createProduct({
        name: args.name,
        price: args.price,
        salePrice: args.salePrice ?? null,
        description: args.description || "",
        overview: args.overview || "",
        productCare: args.productCare || "",
        categoryId: args.categoryId ?? null,
        stockTrackingEnabled: args.stockTrackingEnabled,
        stockQuantity: args.stockQuantity,
        status: args.status,
        isHeroFeatured: args.isHeroFeatured,
        variants: args.variants,
      });
      return res;
    },
  });

  const updateStoreProduct = defineTool({
    name: "updateProduct",
    description:
      "Update a single product's fields (name, price, salePrice, status, stockQuantity, description, categoryId). Always look up the product first with searchProducts/getProductDetails so existing fields are preserved.",
    parameters: z.object({
      productId: z.string().uuid(),
      name: z.string().min(1).optional(),
      price: z.number().min(0).optional(),
      salePrice: z.number().min(0).nullable().optional(),
      description: z.string().nullable().optional(),
      categoryId: z.string().uuid().nullable().optional(),
      stockQuantity: z.number().int().min(0).optional(),
      stockTrackingEnabled: z.boolean().optional(),
      status: z.enum(["published", "draft"]).optional(),
      isHeroFeatured: z.boolean().optional(),
    }),
    execute: async ({ productId, ...patch }) => {
      const supabase = await getScopedClient(ctx.isSuperAdmin);
      const { data: existing, error: fetchErr } = await supabase
        .from("products")
        .select("*")
        .eq("id", productId)
        .eq("store_id", storeId)
        .single();

      if (fetchErr || !existing) {
        return { success: false, error: "Product not found in this store." };
      }

      const { data: variants } = await supabase
        .from("product_variants")
        .select("id, name, stock_quantity")
        .eq("product_id", productId)
        .eq("store_id", storeId);

      const res = await updateProduct(productId, {
        name: patch.name ?? existing.name,
        price: patch.price ?? Number(existing.price),
        salePrice:
          patch.salePrice !== undefined ? patch.salePrice : existing.sale_price,
        description:
          patch.description !== undefined
            ? patch.description || ""
            : existing.description || "",
        overview: existing.overview || "",
        productCare: existing.product_care || "",
        categoryId:
          patch.categoryId !== undefined ? patch.categoryId : existing.category_id,
        stockTrackingEnabled:
          patch.stockTrackingEnabled ?? Boolean(existing.stock_tracking_enabled),
        stockQuantity: patch.stockQuantity ?? Number(existing.stock_quantity ?? 0),
        status: patch.status ?? existing.status,
        isHeroFeatured: patch.isHeroFeatured ?? Boolean(existing.is_hero_featured),
        variants: (variants || []).map((v) => ({
          id: v.id,
          name: v.name,
          stockQuantity: Number(v.stock_quantity ?? 0),
        })),
      });

      return { ...res, productId };
    },
  });

  const setProductStatus = defineTool({
    name: "setProductStatus",
    description: "Quickly toggle a single product's status (published or draft).",
    parameters: z.object({
      productId: z.string().uuid(),
      status: z.enum(["published", "draft"]),
    }),
    execute: async ({ productId, status }) => {
      return await toggleProductStatus(productId, status);
    },
  });

  const adjustInventory = defineTool({
    name: "adjustInventoryStock",
    description:
      "Atomically adjust stock quantity for a product or variant by a positive or negative delta (e.g. +10 or -2).",
    parameters: z.object({
      productId: z.string().uuid(),
      variantId: z.string().uuid().optional(),
      delta: z.number().int().describe("Change in stock quantity, e.g. +5 or -3"),
    }),
    execute: async ({ productId, variantId, delta }) => {
      const supabase = await getScopedClient(ctx.isSuperAdmin);
      if (variantId) {
        return await adjustVariantStockAtomic(supabase, variantId, delta);
      }
      return await adjustProductStockAtomic(supabase, productId, delta);
    },
  });

  // =========================================================================
  // 2. CATEGORIES
  // =========================================================================

  const listCategories = defineTool({
    name: "listCategories",
    description: "List all product categories/collections in the store.",
    parameters: z.object({}),
    execute: async () => {
      const supabase = await getScopedClient(ctx.isSuperAdmin);
      const { data, error } = await supabase
        .from("categories")
        .select("id, name, slug, description, sort_order, is_visible")
        .eq("store_id", storeId)
        .order("sort_order", { ascending: true });
      if (error) return { success: false, error: error.message };
      return { success: true, categories: data || [] };
    },
  });

  const createStoreCategory = defineTool({
    name: "createCategory",
    description: "Create a new product category.",
    parameters: z.object({
      name: z.string().min(1),
    }),
    execute: async ({ name }) => {
      return await createCategory(name);
    },
  });

  const updateStoreCategory = defineTool({
    name: "updateCategory",
    description: "Update an existing category's name.",
    parameters: z.object({
      categoryId: z.string().uuid(),
      name: z.string().min(1),
    }),
    execute: async ({ categoryId, name }) => {
      return await updateCategory(categoryId, name);
    },
  });

  // =========================================================================
  // 3. ORDERS & FULFILLMENT
  // =========================================================================

  const searchOrders = defineTool({
    name: "searchOrders",
    description:
      "Search store orders by customer name/email/order code, fulfillment_status, or payment_status.",
    parameters: z.object({
      query: z.string().optional().describe("Search by order code, customer name, or email"),
      fulfillmentStatus: z
        .enum(["unfulfilled", "shipped", "delivered", "fulfilled", "cancelled"])
        .optional(),
      paymentStatus: z
        .enum(["unpaid", "paid", "refunded", "partially_refunded"])
        .optional(),
      limit: z.number().int().min(1).max(50).default(20),
    }),
    execute: async ({ query, fulfillmentStatus, paymentStatus, limit }) => {
      const supabase = await getScopedClient(ctx.isSuperAdmin);
      let req = supabase
        .from("orders")
        .select(
          "id, order_number, order_code, customer_name, customer_email, customer_phone, total_price, fulfillment_status, payment_status, tracking_number, courier_name, created_at"
        )
        .eq("store_id", storeId)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (fulfillmentStatus) req = req.eq("fulfillment_status", fulfillmentStatus);
      if (paymentStatus) req = req.eq("payment_status", paymentStatus);
      if (query?.trim()) {
        const q = query.trim();
        req = req.or(
          `order_code.ilike.%${q}%,customer_name.ilike.%${q}%,customer_email.ilike.%${q}%`
        );
      }

      const { data, error } = await req;
      if (error) return { success: false, error: error.message };
      return { success: true, count: data?.length || 0, orders: data || [] };
    },
  });

  const getOrderDetails = defineTool({
    name: "getOrderDetails",
    description: "Get full details for a single order including line items and timeline events.",
    parameters: z.object({
      orderId: z.string().uuid(),
    }),
    execute: async ({ orderId }) => {
      const supabase = await getScopedClient(ctx.isSuperAdmin);
      const { data: order, error } = await supabase
        .from("orders")
        .select("*")
        .eq("id", orderId)
        .eq("store_id", storeId)
        .single();

      if (error || !order) {
        return { success: false, error: error?.message || "Order not found." };
      }

      const { data: items } = await supabase
        .from("order_items")
        .select("id, product_id, product_name, variant_name, quantity, unit_price, total_price")
        .eq("order_id", orderId);

      return { success: true, order, items: items || [] };
    },
  });

  const updateOrderFulfillment = defineTool({
    name: "updateOrderFulfillment",
    description:
      "Update an order's fulfillment status (unfulfilled, shipped, delivered, fulfilled) and optionally set courierName and trackingNumber. Note: To cancel/refund an order, use the Human-in-the-Loop confirmation tool instead.",
    parameters: z.object({
      orderId: z.string().uuid(),
      fulfillmentStatus: z.enum(["unfulfilled", "shipped", "delivered", "fulfilled"]),
      courierName: z.string().optional(),
      trackingNumber: z.string().optional(),
    }),
    execute: async ({ orderId, fulfillmentStatus, courierName, trackingNumber }) => {
      return await updateFulfillmentStatus(
        orderId,
        fulfillmentStatus,
        courierName,
        trackingNumber
      );
    },
  });

  const updateOrderPayment = defineTool({
    name: "updateOrderPaymentStatus",
    description: "Update an order's payment status (unpaid, paid).",
    parameters: z.object({
      orderId: z.string().uuid(),
      paymentStatus: z.enum(["unpaid", "paid"]),
    }),
    execute: async ({ orderId, paymentStatus }) => {
      return await updatePaymentStatus(orderId, paymentStatus);
    },
  });

  const saveOrderAdminNotes = defineTool({
    name: "updateOrderAdminNotes",
    description: "Save or update internal admin notes on an order.",
    parameters: z.object({
      orderId: z.string().uuid(),
      notes: z.string(),
    }),
    execute: async ({ orderId, notes }) => {
      return await updateAdminNotes(orderId, notes);
    },
  });

  // =========================================================================
  // 4. RETURNS & REVIEWS
  // =========================================================================

  const listReturns = defineTool({
    name: "listReturns",
    description: "List customer return/refund requests for the store.",
    parameters: z.object({
      status: z.enum(["requested", "approved", "rejected", "completed"]).optional(),
      limit: z.number().int().min(1).max(50).default(20),
    }),
    execute: async ({ status, limit }) => {
      const supabase = await getScopedClient(ctx.isSuperAdmin);
      let req = supabase
        .from("order_returns")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (status) req = req.eq("status", status);
      const { data, error } = await req;
      if (error) return { success: false, error: error.message };
      return { success: true, returns: data || [] };
    },
  });

  const setReturnStatus = defineTool({
    name: "updateReturnStatus",
    description: "Approve, reject, or complete a customer return request.",
    parameters: z.object({
      returnId: z.string().uuid(),
      status: z.enum(["approved", "rejected", "completed"]),
      adminNotes: z.string().optional(),
    }),
    execute: async ({ returnId, status, adminNotes }) => {
      return await updateReturnStatus(returnId, status, adminNotes);
    },
  });

  const listReviews = defineTool({
    name: "listReviews",
    description: "List product/store reviews submitted by customers.",
    parameters: z.object({
      status: z.enum(["pending", "published", "rejected"]).optional(),
      limit: z.number().int().min(1).max(50).default(20),
    }),
    execute: async ({ status, limit }) => {
      const supabase = await getScopedClient(ctx.isSuperAdmin);
      let req = supabase
        .from("store_reviews")
        .select("id, product_id, customer_name, rating, comment, status, admin_reply, is_pinned, created_at")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (status) req = req.eq("status", status);
      const { data, error } = await req;
      if (error) return { success: false, error: error.message };
      return { success: true, reviews: data || [] };
    },
  });

  const moderateReview = defineTool({
    name: "moderateReview",
    description: "Publish, set pending, or reject a customer review, and optionally post an admin reply.",
    parameters: z.object({
      reviewId: z.string().uuid(),
      status: z.enum(["pending", "published", "rejected"]).optional(),
      replyText: z.string().optional(),
    }),
    execute: async ({ reviewId, status, replyText }) => {
      const results: Record<string, unknown> = {};
      if (status) {
        results.statusUpdate = await updateReviewStatus(reviewId, status);
      }
      if (replyText !== undefined) {
        results.replyUpdate = await replyToReview(reviewId, replyText);
      }
      return { success: true, ...results };
    },
  });

  // =========================================================================
  // 5. CUSTOMERS, DISCOUNTS & COUPONS
  // =========================================================================

  const searchCustomers = defineTool({
    name: "searchCustomers",
    description: "Search customers by name, email, or phone, including order count and total spent.",
    parameters: z.object({
      query: z.string().optional(),
      limit: z.number().int().min(1).max(50).default(20),
    }),
    execute: async ({ query, limit }) => {
      const supabase = await getScopedClient(ctx.isSuperAdmin);
      let req = supabase
        .from("customer_profiles")
        .select("id, name, email, phone, shipping_address, last_active_at, created_at")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (query?.trim()) {
        const q = query.trim();
        req = req.or(`name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%`);
      }

      const { data: customers, error } = await req;
      if (error) return { success: false, error: error.message };

      const { data: orders } = await supabase
        .from("orders")
        .select("customer_email, total_price")
        .eq("store_id", storeId);

      const stats = (orders || []).reduce<Record<string, { count: number; totalSpent: number }>>(
        (acc, o) => {
          const email = (o.customer_email || "").toLowerCase().trim();
          if (email) {
            if (!acc[email]) acc[email] = { count: 0, totalSpent: 0 };
            acc[email].count += 1;
            acc[email].totalSpent += Number(o.total_price || 0);
          }
          return acc;
        },
        {}
      );

      const enriched = (customers || []).map((c) => {
        const s = c.email ? stats[c.email.toLowerCase().trim()] : undefined;
        return {
          ...c,
          orderCount: s?.count ?? 0,
          totalSpent: s?.totalSpent ?? 0,
        };
      });

      return { success: true, count: enriched.length, customers: enriched };
    },
  });

  const getCustomerHistory = defineTool({
    name: "getCustomerHistory",
    description: "Fetch a customer's profile and their full order history by email.",
    parameters: z.object({
      email: z.string().email(),
    }),
    execute: async ({ email }) => {
      const supabase = await getScopedClient(ctx.isSuperAdmin);
      const { data: profile } = await supabase
        .from("customer_profiles")
        .select("*")
        .eq("store_id", storeId)
        .ilike("email", email.trim())
        .maybeSingle();

      const { data: orders, error } = await supabase
        .from("orders")
        .select("id, order_code, total_price, fulfillment_status, payment_status, created_at")
        .eq("store_id", storeId)
        .ilike("customer_email", email.trim())
        .order("created_at", { ascending: false });

      if (error) return { success: false, error: error.message };
      return { success: true, profile: profile || null, orders: orders || [] };
    },
  });

  const listDiscounts = defineTool({
    name: "listDiscounts",
    description: "List all store discounts.",
    parameters: z.object({}),
    execute: async () => {
      const supabase = await getScopedClient(ctx.isSuperAdmin);
      const { data, error } = await supabase
        .from("discounts")
        .select("id, title, code, discount_type, method, value_type, value, is_active, starts_at, ends_at, used_count")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });
      if (error) return { success: false, error: error.message };
      return { success: true, discounts: data || [] };
    },
  });

  const createStoreDiscount = defineTool({
    name: "createDiscount",
    description: "Create a new store discount (code or automatic).",
    parameters: z.object({
      title: z.string().min(1),
      code: z.string().optional().describe("Required if method is 'code'"),
      method: z.enum(["code", "automatic"]).default("code"),
      valueType: z.enum(["percentage", "fixed_amount"]).default("percentage"),
      value: z.number().positive(),
      minimumAmount: z.number().min(0).optional(),
      usageLimitTotal: z.number().int().positive().nullable().optional(),
      startsAt: z.string().optional().describe("ISO timestamp, defaults to now"),
      endsAt: z.string().nullable().optional(),
    }),
    execute: async (args) => {
      return await createDiscount({
        title: args.title,
        code: args.code || null,
        discountType: "amount_off_order",
        method: args.method,
        valueType: args.valueType,
        value: args.value,
        appliesTo: "all",
        eligibility: "all",
        minimumRequirementType: args.minimumAmount ? "min_amount" : "none",
        minimumRequirementValue: args.minimumAmount,
        usageLimitTotal: args.usageLimitTotal ?? null,
        startsAt: args.startsAt || new Date().toISOString(),
        endsAt: args.endsAt ?? null,
      });
    },
  });

  const setDiscountActive = defineTool({
    name: "toggleDiscountActive",
    description: "Enable or disable a discount by its ID.",
    parameters: z.object({
      discountId: z.string().uuid(),
      isActive: z.boolean(),
    }),
    execute: async ({ discountId, isActive }) => {
      // toggleDiscountActive flips `currentStatus`, so pass !isActive to set it to isActive
      return await toggleDiscountActive(discountId, !isActive);
    },
  });

  const listCoupons = defineTool({
    name: "listCoupons",
    description: "List all store coupons.",
    parameters: z.object({}),
    execute: async () => {
      const supabase = await getScopedClient(ctx.isSuperAdmin);
      const { data, error } = await supabase
        .from("coupons")
        .select("id, code, discount_type, discount_value, min_order_amount, usage_limit, used_count, is_active, expires_at")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });
      if (error) return { success: false, error: error.message };
      return { success: true, coupons: data || [] };
    },
  });

  const createStoreCoupon = defineTool({
    name: "createCoupon",
    description: "Create a new coupon code.",
    parameters: z.object({
      code: z.string().min(1),
      discountType: z.enum(["percentage", "fixed"]),
      discountValue: z.number().positive(),
      minOrderAmount: z.number().min(0).optional(),
      usageLimit: z.number().int().positive().nullable().optional(),
      expiresAt: z.string().nullable().optional(),
    }),
    execute: async (args) => {
      return await createCoupon(args);
    },
  });

  const setCouponActive = defineTool({
    name: "toggleCouponActive",
    description: "Enable or disable a coupon by its ID.",
    parameters: z.object({
      couponId: z.string().uuid(),
      isActive: z.boolean(),
    }),
    execute: async ({ couponId, isActive }) => {
      return await toggleCouponActive(couponId, !isActive);
    },
  });

  // =========================================================================
  // 6. ANALYTICS & STORE SETTINGS
  // =========================================================================

  const getStoreAnalytics = defineTool({
    name: "getStoreAnalytics",
    description:
      "Fetch store health and analytics: total revenue, order counts (pending, fulfilled, cancelled), top-selling products, and low-stock alerts.",
    parameters: z.object({
      days: z.number().int().min(1).max(365).default(30),
    }),
    execute: async ({ days }) => {
      const supabase = await getScopedClient(ctx.isSuperAdmin);
      const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

      const [{ data: orders }, { data: products }, { data: items }] = await Promise.all([
        supabase
          .from("orders")
          .select("id, total_price, fulfillment_status, payment_status, created_at")
          .eq("store_id", storeId)
          .gte("created_at", since),
        supabase
          .from("products")
          .select("id, name, stock_quantity, price, status")
          .eq("store_id", storeId),
        supabase
          .from("order_items")
          .select("product_id, product_name, quantity, total_price, order_id"),
      ]);

      const orderList = orders || [];
      const orderIds = new Set(orderList.map((o) => o.id));
      const paidOrValidOrders = orderList.filter((o) => o.fulfillment_status !== "cancelled");
      const totalRevenue = paidOrValidOrders.reduce(
        (sum, o) => sum + Number(o.total_price || 0),
        0
      );
      const pendingOrders = orderList.filter(
        (o) => o.fulfillment_status === "unfulfilled" || o.fulfillment_status === "processing"
      ).length;

      const productSales: Record<string, { name: string; units: number; revenue: number }> = {};
      for (const item of items || []) {
        if (!orderIds.has(item.order_id)) continue;
        const key = item.product_id || item.product_name || "unknown";
        if (!productSales[key]) {
          productSales[key] = { name: item.product_name || "Product", units: 0, revenue: 0 };
        }
        productSales[key].units += Number(item.quantity || 0);
        productSales[key].revenue += Number(item.total_price || 0);
      }

      const topProducts = Object.values(productSales)
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 5);

      const lowStockProducts = (products || [])
        .filter((p) => (p.stock_quantity ?? 0) <= 5)
        .sort((a, b) => (a.stock_quantity ?? 0) - (b.stock_quantity ?? 0))
        .slice(0, 10);

      return {
        success: true,
        periodDays: days,
        totalRevenue,
        totalOrders: orderList.length,
        pendingOrders,
        totalProducts: (products || []).length,
        topProducts,
        lowStockAlerts: lowStockProducts,
      };
    },
  });

  const getStoreSettings = defineTool({
    name: "getStoreSettings",
    description: "Fetch the store's current settings, SEO metadata, currency, and contact info.",
    parameters: z.object({}),
    execute: async () => {
      const supabase = await getScopedClient(ctx.isSuperAdmin);
      const { data, error } = await supabase
        .from("stores")
        .select(
          "id, name, slug, store_email, contact_number, whatsapp_number, instagram_url, currency, country, timezone, seo_title, seo_description, theme_config"
        )
        .eq("id", storeId)
        .single();
      if (error) return { success: false, error: error.message };
      return { success: true, settings: data };
    },
  });

  const updateStoreMetadata = defineTool({
    name: "updateStoreSettings",
    description:
      "Update store name, contact info, SEO title/description, or currency.",
    parameters: z.object({
      name: z.string().min(1).optional(),
      storeEmail: z.string().email().optional(),
      contactNumber: z.string().optional(),
      whatsappNumber: z.string().optional(),
      seoTitle: z.string().optional(),
      seoDescription: z.string().optional(),
    }),
    execute: async (args) => {
      const supabase = await getScopedClient(ctx.isSuperAdmin);
      const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (args.name !== undefined) updates.name = args.name.trim();
      if (args.storeEmail !== undefined) updates.store_email = args.storeEmail.trim();
      if (args.contactNumber !== undefined) updates.contact_number = args.contactNumber.trim();
      if (args.whatsappNumber !== undefined) updates.whatsapp_number = args.whatsappNumber.trim();
      if (args.seoTitle !== undefined) updates.seo_title = args.seoTitle.trim();
      if (args.seoDescription !== undefined) updates.seo_description = args.seoDescription.trim();

      const { error } = await supabase.from("stores").update(updates).eq("id", storeId);
      if (error) return { success: false, error: error.message };
      return { success: true, updated: Object.keys(updates) };
    },
  });

  const rawTools = [
    searchProducts,
    getProductDetails,
    createStoreProduct,
    updateStoreProduct,
    setProductStatus,
    adjustInventory,
    listCategories,
    createStoreCategory,
    updateStoreCategory,
    searchOrders,
    getOrderDetails,
    updateOrderFulfillment,
    updateOrderPayment,
    saveOrderAdminNotes,
    listReturns,
    setReturnStatus,
    listReviews,
    moderateReview,
    searchCustomers,
    getCustomerHistory,
    listDiscounts,
    createStoreDiscount,
    setDiscountActive,
    listCoupons,
    createStoreCoupon,
    setCouponActive,
    getStoreAnalytics,
    getStoreSettings,
    updateStoreMetadata,
  ];

  return rawTools.map((toolDef) => {
    const originalExecute = toolDef.execute as
      | ((args: Record<string, unknown>) => Promise<unknown>)
      | undefined;
    if (!originalExecute) return toolDef;

    return {
      ...toolDef,
      execute: async (args: Record<string, unknown>) =>
        runWithPolicy(
          toolDef.name,
          `${toolDef.name}(${JSON.stringify(args ?? {}).slice(0, 140)})`,
          () => originalExecute(args)
        ),
    };
  });
}

export async function executeApprovedStoreTool(
  ctx: StoreContext,
  toolName: string,
  args: Record<string, unknown>
): Promise<unknown> {
  const tools = buildStoreTools(ctx, {
    mode: "auto",
    approvedTools: new Set([toolName]),
    standingCriticalApproved: true,
  });
  const target = tools.find((t) => t.name === toolName);
  if (!target || !target.execute) {
    return { success: false, error: `Unknown tool: ${toolName}` };
  }
  const parsed = target.parameters.safeParse(args);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid tool arguments",
    };
  }
  return await (target.execute as (a: unknown) => Promise<unknown>)(parsed.data);
}
