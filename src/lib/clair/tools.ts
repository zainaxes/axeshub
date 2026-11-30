/**
 * Clair Tool Executor — Wires every Gemini function_call to real AxesHub
 * server actions and Supabase queries. No placeholders, no echoes.
 */
import { getScopedClient, type StoreContext } from "@/lib/current-store";
import { adjustProductStockAtomic, adjustVariantStockAtomic } from "@/lib/inventory";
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

type Args = Record<string, any>;

export async function executeClairTool(
  ctx: StoreContext,
  name: string,
  args: Args
): Promise<string> {
  const storeId = ctx.storeId;
  const supabase = await getScopedClient(ctx.isSuperAdmin);

  try {
    switch (name) {
      // =====================================================================
      // PRODUCTS & INVENTORY
      // =====================================================================
      case "searchProducts": {
        let req = supabase
          .from("products")
          .select(
            "id, name, slug, price, sale_price, stock_quantity, stock_tracking_enabled, status, category_id, is_hero_featured, created_at"
          )
          .eq("store_id", storeId)
          .order("created_at", { ascending: false })
          .limit(args.limit || 20);

        if (args.query?.trim()) req = req.ilike("name", `%${args.query.trim()}%`);
        if (args.status) req = req.eq("status", args.status);
        if (args.categoryId) req = req.eq("category_id", args.categoryId);
        if (typeof args.lowStockThreshold === "number")
          req = req.lte("stock_quantity", args.lowStockThreshold);

        const { data, error } = await req;
        if (error) return JSON.stringify({ success: false, error: error.message });
        return JSON.stringify({ success: true, count: data?.length || 0, products: data || [] });
      }

      case "getProductDetails": {
        const { data: product, error } = await supabase
          .from("products")
          .select("*")
          .eq("id", args.productId)
          .eq("store_id", storeId)
          .single();
        if (error || !product)
          return JSON.stringify({ success: false, error: error?.message || "Not found" });

        const { data: variants } = await supabase
          .from("product_variants")
          .select("id, name, stock_quantity, sku, price")
          .eq("product_id", args.productId)
          .eq("store_id", storeId);

        return JSON.stringify({ success: true, product, variants: variants || [] });
      }

      case "createProduct": {
        const res = await createProduct({
          name: args.name,
          price: args.price,
          salePrice: args.salePrice ?? null,
          description: args.description || "",
          overview: args.overview || "",
          productCare: args.productCare || "",
          categoryId: args.categoryId ?? null,
          stockTrackingEnabled: args.stockTrackingEnabled ?? true,
          stockQuantity: args.stockQuantity ?? 0,
          status: args.status || "published",
          isHeroFeatured: args.isHeroFeatured ?? false,
          variants: args.variants || [],
        });
        return JSON.stringify(res);
      }

      case "updateProduct": {
        const { data: existing, error: fetchErr } = await supabase
          .from("products")
          .select("*")
          .eq("id", args.productId)
          .eq("store_id", storeId)
          .single();
        if (fetchErr || !existing)
          return JSON.stringify({ success: false, error: "Product not found" });

        const { data: variants } = await supabase
          .from("product_variants")
          .select("id, name, stock_quantity")
          .eq("product_id", args.productId)
          .eq("store_id", storeId);

        const res = await updateProduct(args.productId, {
          name: args.name ?? existing.name,
          price: args.price ?? Number(existing.price),
          salePrice: args.salePrice !== undefined ? args.salePrice : existing.sale_price,
          description:
            args.description !== undefined
              ? args.description || ""
              : existing.description || "",
          overview: existing.overview || "",
          productCare: existing.product_care || "",
          categoryId:
            args.categoryId !== undefined ? args.categoryId : existing.category_id,
          stockTrackingEnabled:
            args.stockTrackingEnabled ?? Boolean(existing.stock_tracking_enabled),
          stockQuantity: args.stockQuantity ?? Number(existing.stock_quantity ?? 0),
          status: args.status ?? existing.status,
          isHeroFeatured: args.isHeroFeatured ?? Boolean(existing.is_hero_featured),
          variants: (variants || []).map((v) => ({
            id: v.id,
            name: v.name,
            stockQuantity: Number(v.stock_quantity ?? 0),
          })),
        });
        return JSON.stringify({ ...res, productId: args.productId });
      }

      case "setProductStatus": {
        const res = await toggleProductStatus(args.productId, args.status);
        return JSON.stringify(res);
      }

      case "adjustInventoryStock": {
        if (args.variantId) {
          const res = await adjustVariantStockAtomic(supabase, args.variantId, args.delta);
          return JSON.stringify(res);
        }
        const res = await adjustProductStockAtomic(supabase, args.productId, args.delta);
        return JSON.stringify(res);
      }

      // =====================================================================
      // CATEGORIES
      // =====================================================================
      case "listCategories": {
        const { data, error } = await supabase
          .from("categories")
          .select("id, name, slug, description, sort_order, is_visible")
          .eq("store_id", storeId)
          .order("sort_order", { ascending: true });
        if (error) return JSON.stringify({ success: false, error: error.message });
        return JSON.stringify({ success: true, categories: data || [] });
      }

      case "createCategory": {
        const res = await createCategory(args.name);
        return JSON.stringify(res);
      }

      case "updateCategory": {
        const res = await updateCategory(args.categoryId, args.name);
        return JSON.stringify(res);
      }

      // =====================================================================
      // ORDERS & FULFILLMENT
      // =====================================================================
      case "searchOrders": {
        let req = supabase
          .from("orders")
          .select(
            "id, order_number, order_code, customer_name, customer_email, customer_phone, total_price, fulfillment_status, payment_status, tracking_number, courier_name, created_at"
          )
          .eq("store_id", storeId)
          .order("created_at", { ascending: false })
          .limit(args.limit || 20);

        if (args.fulfillmentStatus)
          req = req.eq("fulfillment_status", args.fulfillmentStatus);
        if (args.paymentStatus) req = req.eq("payment_status", args.paymentStatus);
        if (args.query?.trim()) {
          const q = args.query.trim();
          req = req.or(
            `order_code.ilike.%${q}%,customer_name.ilike.%${q}%,customer_email.ilike.%${q}%`
          );
        }

        const { data, error } = await req;
        if (error) return JSON.stringify({ success: false, error: error.message });
        return JSON.stringify({ success: true, count: data?.length || 0, orders: data || [] });
      }

      case "getOrderDetails": {
        const { data: order, error } = await supabase
          .from("orders")
          .select("*")
          .eq("id", args.orderId)
          .eq("store_id", storeId)
          .single();
        if (error || !order)
          return JSON.stringify({ success: false, error: error?.message || "Not found" });

        const { data: items } = await supabase
          .from("order_items")
          .select(
            "id, product_id, product_name, variant_name, quantity, unit_price, total_price"
          )
          .eq("order_id", args.orderId);

        return JSON.stringify({ success: true, order, items: items || [] });
      }

      case "updateOrderFulfillment": {
        const res = await updateFulfillmentStatus(
          args.orderId,
          args.fulfillmentStatus,
          args.courierName,
          args.trackingNumber
        );
        return JSON.stringify(res);
      }

      case "updateOrderPaymentStatus": {
        const res = await updatePaymentStatus(args.orderId, args.paymentStatus);
        return JSON.stringify(res);
      }

      case "updateOrderAdminNotes": {
        const res = await updateAdminNotes(args.orderId, args.notes);
        return JSON.stringify(res);
      }

      // =====================================================================
      // RETURNS & REVIEWS
      // =====================================================================
      case "listReturns": {
        let req = supabase
          .from("order_returns")
          .select("*")
          .eq("store_id", storeId)
          .order("created_at", { ascending: false })
          .limit(args.limit || 20);
        if (args.status) req = req.eq("status", args.status);
        const { data, error } = await req;
        if (error) return JSON.stringify({ success: false, error: error.message });
        return JSON.stringify({ success: true, returns: data || [] });
      }

      case "updateReturnStatus": {
        const res = await updateReturnStatus(args.returnId, args.status, args.adminNotes);
        return JSON.stringify(res);
      }

      case "listReviews": {
        let req = supabase
          .from("store_reviews")
          .select(
            "id, product_id, customer_name, rating, comment, status, admin_reply, is_pinned, created_at"
          )
          .eq("store_id", storeId)
          .order("created_at", { ascending: false })
          .limit(args.limit || 20);
        if (args.status) req = req.eq("status", args.status);
        const { data, error } = await req;
        if (error) return JSON.stringify({ success: false, error: error.message });
        return JSON.stringify({ success: true, reviews: data || [] });
      }

      case "moderateReview": {
        const results: Record<string, unknown> = {};
        if (args.status) results.statusUpdate = await updateReviewStatus(args.reviewId, args.status);
        if (args.replyText !== undefined)
          results.replyUpdate = await replyToReview(args.reviewId, args.replyText);
        return JSON.stringify({ success: true, ...results });
      }

      // =====================================================================
      // CUSTOMERS
      // =====================================================================
      case "searchCustomers": {
        let req = supabase
          .from("customer_profiles")
          .select("id, name, email, phone, shipping_address, last_active_at, created_at")
          .eq("store_id", storeId)
          .order("created_at", { ascending: false })
          .limit(args.limit || 20);

        if (args.query?.trim()) {
          const q = args.query.trim();
          req = req.or(`name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%`);
        }

        const { data: customers, error } = await req;
        if (error) return JSON.stringify({ success: false, error: error.message });

        const { data: orders } = await supabase
          .from("orders")
          .select("customer_email, total_price")
          .eq("store_id", storeId);

        const stats = (orders || []).reduce<
          Record<string, { count: number; totalSpent: number }>
        >((acc, o) => {
          const email = (o.customer_email || "").toLowerCase().trim();
          if (email) {
            if (!acc[email]) acc[email] = { count: 0, totalSpent: 0 };
            acc[email].count += 1;
            acc[email].totalSpent += Number(o.total_price || 0);
          }
          return acc;
        }, {});

        const enriched = (customers || []).map((c) => {
          const s = c.email ? stats[c.email.toLowerCase().trim()] : undefined;
          return { ...c, orderCount: s?.count ?? 0, totalSpent: s?.totalSpent ?? 0 };
        });

        return JSON.stringify({ success: true, count: enriched.length, customers: enriched });
      }

      case "getCustomerHistory": {
        const { data: profile } = await supabase
          .from("customer_profiles")
          .select("*")
          .eq("store_id", storeId)
          .ilike("email", args.email.trim())
          .maybeSingle();

        const { data: orders, error } = await supabase
          .from("orders")
          .select("id, order_code, total_price, fulfillment_status, payment_status, created_at")
          .eq("store_id", storeId)
          .ilike("customer_email", args.email.trim())
          .order("created_at", { ascending: false });

        if (error) return JSON.stringify({ success: false, error: error.message });
        return JSON.stringify({ success: true, profile: profile || null, orders: orders || [] });
      }

      // =====================================================================
      // DISCOUNTS & COUPONS
      // =====================================================================
      case "listDiscounts": {
        const { data, error } = await supabase
          .from("discounts")
          .select(
            "id, title, code, discount_type, method, value_type, value, is_active, starts_at, ends_at, used_count"
          )
          .eq("store_id", storeId)
          .order("created_at", { ascending: false });
        if (error) return JSON.stringify({ success: false, error: error.message });
        return JSON.stringify({ success: true, discounts: data || [] });
      }

      case "createDiscount": {
        const res = await createDiscount({
          title: args.title,
          code: args.code || null,
          discountType: "amount_off_order",
          method: args.method || "code",
          valueType: args.valueType || "percentage",
          value: args.value,
          appliesTo: "all",
          eligibility: "all",
          minimumRequirementType: args.minimumAmount ? "min_amount" : "none",
          minimumRequirementValue: args.minimumAmount,
          usageLimitTotal: args.usageLimitTotal ?? null,
          startsAt: args.startsAt || new Date().toISOString(),
          endsAt: args.endsAt ?? null,
        });
        return JSON.stringify(res);
      }

      case "toggleDiscountActive": {
        const res = await toggleDiscountActive(args.discountId, !args.isActive);
        return JSON.stringify(res);
      }

      case "listCoupons": {
        const { data, error } = await supabase
          .from("coupons")
          .select(
            "id, code, discount_type, discount_value, min_order_amount, usage_limit, used_count, is_active, expires_at"
          )
          .eq("store_id", storeId)
          .order("created_at", { ascending: false });
        if (error) return JSON.stringify({ success: false, error: error.message });
        return JSON.stringify({ success: true, coupons: data || [] });
      }

      case "createCoupon": {
        const res = await createCoupon({
          code: args.code,
          discountType: args.discountType,
          discountValue: args.discountValue,
          minOrderAmount: args.minOrderAmount,
          usageLimit: args.usageLimit ?? null,
          expiresAt: args.expiresAt ?? null,
        });
        return JSON.stringify(res);
      }

      case "toggleCouponActive": {
        const res = await toggleCouponActive(args.couponId, !args.isActive);
        return JSON.stringify(res);
      }

      // =====================================================================
      // ANALYTICS & SETTINGS
      // =====================================================================
      case "getStoreAnalytics": {
        const days = args.days || 30;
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
        const validOrders = orderList.filter((o) => o.fulfillment_status !== "cancelled");
        const totalRevenue = validOrders.reduce(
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
          if (!productSales[key])
            productSales[key] = { name: item.product_name || "Product", units: 0, revenue: 0 };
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

        return JSON.stringify({
          success: true,
          periodDays: days,
          totalRevenue,
          totalOrders: orderList.length,
          pendingOrders,
          totalProducts: (products || []).length,
          topProducts,
          lowStockAlerts: lowStockProducts,
        });
      }

      case "getStoreSettings": {
        const { data, error } = await supabase
          .from("stores")
          .select(
            "id, name, slug, store_email, contact_number, whatsapp_number, instagram_url, currency, country, timezone, seo_title, seo_description, theme_config"
          )
          .eq("id", storeId)
          .single();
        if (error) return JSON.stringify({ success: false, error: error.message });
        return JSON.stringify({ success: true, settings: data });
      }

      case "updateStoreSettings": {
        const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
        if (args.name !== undefined) updates.name = args.name.trim();
        if (args.storeEmail !== undefined) updates.store_email = args.storeEmail.trim();
        if (args.contactNumber !== undefined) updates.contact_number = args.contactNumber.trim();
        if (args.whatsappNumber !== undefined)
          updates.whatsapp_number = args.whatsappNumber.trim();
        if (args.seoTitle !== undefined) updates.seo_title = args.seoTitle.trim();
        if (args.seoDescription !== undefined)
          updates.seo_description = args.seoDescription.trim();

        const { error } = await supabase.from("stores").update(updates).eq("id", storeId);
        if (error) return JSON.stringify({ success: false, error: error.message });
        return JSON.stringify({ success: true, updated: Object.keys(updates) });
      }

      // =====================================================================
      // SEO COPY GENERATION (via Gemini — the one AI-powered tool)
      // =====================================================================
      case "generateProductCopy": {
        const { getGeminiClient, GEMINI_MODEL } = await import("@/lib/gemini");
        const ai = getGeminiClient();
        const interaction = await ai.interactions.create({
          model: GEMINI_MODEL,
          input: [
            `Generate e-commerce product copy for:`,
            `Title: ${args.title}`,
            args.category ? `Category: ${args.category}` : null,
            args.features ? `Features: ${args.features}` : null,
            `Tone: ${args.tone || "minimalist"}`,
          ]
            .filter(Boolean)
            .join("\n"),
          system_instruction:
            "Return concise, conversion-focused product copy.",
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                description: { type: "string" },
                highlights: { type: "array", items: { type: "string" } },
                seoTitle: { type: "string" },
                seoDescription: { type: "string" },
                tags: { type: "array", items: { type: "string" } },
              },
              required: ["description", "highlights", "seoTitle", "seoDescription", "tags"],
            },
          },
        } as Parameters<typeof ai.interactions.create>[0]);

        const text = (interaction as unknown as { output_text?: string }).output_text;
        if (!text) return JSON.stringify({ success: false, error: "Empty AI response" });
        return text;
      }

      default:
        return JSON.stringify({ success: false, error: `Unknown tool: ${name}` });
    }
  } catch (error) {
    return JSON.stringify({
      success: false,
      error: error instanceof Error ? error.message : "Tool execution failed",
    });
  }
}
