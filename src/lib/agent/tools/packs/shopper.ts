import { z } from "zod";
import { wrapUntrustedData } from "@/lib/agent/auth/rbac";
import { defineAgentTool } from "@/lib/agent/tools/registry";
import type { AgentToolDefinition } from "@/lib/agent/types";

export function buildShopperTools(): AgentToolDefinition[] {
  const searchCatalog = defineAgentTool({
    name: "shopper_search_products",
    pack: "shopper",
    description:
      "Search published products on the active storefront by keyword, price range, or stock availability.",
    inputSchema: z.object({
      query: z.string().max(120).optional(),
      minPrice: z.number().min(0).optional(),
      maxPrice: z.number().min(0).optional(),
      inStockOnly: z.boolean().default(false),
      limit: z.number().int().min(1).max(20).default(10),
    }),
    riskTier: 0,
    allowedModes: ["PUBLIC_SHOPPER", "PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    idempotent: true,
    uiComponentType: "data_card",
    execute: async (ctx, args) => {
      if (!ctx.storeId) {
        return { success: false, summary: "Store context is required.", error: "Store context is required." };
      }

      let req = ctx.supabase
        .from("products")
        .select("id, name, slug, price, sale_price, stock_quantity, stock_tracking_enabled")
        .eq("store_id", ctx.storeId)
        .eq("status", "published")
        .order("is_hero_featured", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(args.limit);

      if (args.query?.trim()) {
        const clean = args.query.trim().slice(0, 120).replace(/[%_]/g, "");
        req = req.or(`name.ilike.%${clean}%,description.ilike.%${clean}%`);
      }
      if (typeof args.minPrice === "number") req = req.gte("price", args.minPrice);
      if (typeof args.maxPrice === "number") req = req.lte("price", args.maxPrice);
      if (args.inStockOnly) req = req.gt("stock_quantity", 0);

      const { data, error } = await req;
      if (error) return { success: false, summary: error.message, error: error.message };

      const items = (data || []).map((p: Record<string, unknown>) => ({
        id: String(p.id),
        name: wrapUntrustedData("product.name", p.name),
        rawName: String(p.name || ""),
        slug: String(p.slug || ""),
        price: Number(p.price || 0),
        salePrice: p.sale_price !== null && p.sale_price !== undefined ? Number(p.sale_price) : null,
        inStock: !p.stock_tracking_enabled || Number(p.stock_quantity || 0) > 0,
      }));

      return {
        success: true,
        summary: `Found ${items.length} published storefront product(s).`,
        data: { count: items.length, products: items },
        uiComponentType: "data_card",
        uiPayload: {
          title: "Storefront Products",
          columns: [
            { key: "rawName", label: "Product" },
            { key: "price", label: "Price" },
            { key: "inStock", label: "Available" },
          ],
          rows: items.map((i) => ({
            id: i.id,
            rawName: i.rawName,
            price: i.salePrice ?? i.price,
            inStock: i.inStock ? "In stock" : "Out of stock",
          })),
        },
      };
    },
  });

  const checkAvailability = defineAgentTool({
    name: "shopper_check_availability",
    pack: "shopper",
    description:
      "Check real-time product and variant stock availability accounting for active checkout inventory reservations.",
    inputSchema: z.object({
      productId: z.string().uuid(),
    }),
    riskTier: 0,
    allowedModes: ["PUBLIC_SHOPPER", "PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    idempotent: true,
    execute: async (ctx, args) => {
      if (!ctx.storeId) {
        return { success: false, summary: "Store context is required.", error: "Store context is required." };
      }

      const [{ data: product }, { data: variants }, { data: reservations }] = await Promise.all([
        ctx.supabase
          .from("products")
          .select("id, name, price, sale_price, stock_quantity, stock_tracking_enabled, status")
          .eq("id", args.productId)
          .eq("store_id", ctx.storeId)
          .eq("status", "published")
          .maybeSingle(),
        ctx.supabase
          .from("product_variants")
          .select("id, name, stock_quantity, price")
          .eq("product_id", args.productId)
          .eq("store_id", ctx.storeId),
        ctx.supabase
          .from("inventory_reservations")
          .select("variant_id, quantity, expires_at")
          .eq("store_id", ctx.storeId)
          .eq("product_id", args.productId)
          .gt("expires_at", new Date().toISOString()),
      ]);

      if (!product) {
        return { success: false, summary: "Published product not found.", error: "Product not found." };
      }

      const reservedByVariant = new Map<string, number>();
      let totalReserved = 0;
      for (const r of reservations || []) {
        const qty = Number(r.quantity || 0);
        totalReserved += qty;
        if (r.variant_id) {
          reservedByVariant.set(
            String(r.variant_id),
            (reservedByVariant.get(String(r.variant_id)) || 0) + qty
          );
        }
      }

      const availableProductStock = product.stock_tracking_enabled
        ? Math.max(0, Number(product.stock_quantity || 0) - totalReserved)
        : null;

      return {
        success: true,
        summary: `Checked availability for "${product.name}".`,
        data: {
          productId: product.id,
          name: wrapUntrustedData("product.name", product.name),
          price: Number(product.price || 0),
          salePrice: product.sale_price ?? null,
          stockTrackingEnabled: Boolean(product.stock_tracking_enabled),
          availableQuantity: availableProductStock,
          activeHoldCount: totalReserved,
          variants: (variants || []).map((v: Record<string, unknown>) => ({
            id: v.id,
            name: wrapUntrustedData("variant.name", v.name),
            availableQuantity: Math.max(
              0,
              Number(v.stock_quantity || 0) - (reservedByVariant.get(String(v.id)) || 0)
            ),
            price: v.price ?? product.price,
          })),
        },
      };
    },
  });

  const trackCustomerOrder = defineAgentTool({
    name: "shopper_track_order",
    pack: "shopper",
    description:
      "Look up fulfillment and tracking status for the currently signed-in customer's own order. Unauthenticated shoppers cannot browse arbitrary store orders.",
    inputSchema: z.object({
      orderCode: z.string().min(2).max(40).optional(),
    }),
    riskTier: 0,
    allowedModes: ["PUBLIC_SHOPPER", "PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    idempotent: true,
    execute: async (ctx, args) => {
      if (!ctx.storeId) {
        return { success: false, summary: "Store context is required.", error: "Store context is required." };
      }

      if (ctx.identity.roleMode === "PUBLIC_SHOPPER" && !ctx.identity.customerId && !ctx.identity.customerEmail) {
        return {
          success: false,
          summary: "Customer sign-in required to track orders.",
          error: "Please sign in to your storefront customer account to track your orders.",
        };
      }

      let query = ctx.supabase
        .from("orders")
        .select(
          "id, order_code, fulfillment_status, payment_status, tracking_number, courier_name, total_price, created_at"
        )
        .eq("store_id", ctx.storeId)
        .order("created_at", { ascending: false })
        .limit(10);

      if (ctx.identity.roleMode === "PUBLIC_SHOPPER") {
        if (ctx.identity.customerEmail) {
          query = query.ilike("customer_email", ctx.identity.customerEmail);
        } else if (ctx.identity.customerId) {
          query = query.eq("customer_profile_id", ctx.identity.customerId);
        }
      }

      if (args.orderCode?.trim()) {
        query = query.ilike("order_code", `%${args.orderCode.trim()}%`);
      }

      const { data, error } = await query;
      if (error) return { success: false, summary: error.message, error: error.message };

      return {
        success: true,
        summary: `Retrieved ${(data || []).length} customer order(s).`,
        data: { orders: data || [] },
      };
    },
  });

  return [searchCatalog, checkAvailability, trackCustomerOrder];
}
