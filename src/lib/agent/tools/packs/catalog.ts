import { z } from "zod";
import { adjustProductStockAtomic, adjustVariantStockAtomic } from "@/lib/inventory";
import { slugify } from "@/lib/slugify";
import { wrapUntrustedData } from "@/lib/agent/auth/rbac";
import { defineAgentTool } from "@/lib/agent/tools/registry";
import type { AgentToolDefinition, DryRunDiff, RollbackSnapshot } from "@/lib/agent/types";

export function buildCatalogTools(): AgentToolDefinition[] {
  const searchProducts = defineAgentTool({
    name: "catalog_search_products",
    pack: "catalog",
    description:
      "Search store products by name, status (published/draft), categoryId, or lowStockThreshold (0 for out-of-stock). Always call before updating/deleting to retrieve exact UUIDs.",
    inputSchema: z.object({
      query: z.string().max(120).optional(),
      status: z.enum(["published", "draft"]).optional(),
      categoryId: z.string().uuid().optional(),
      lowStockThreshold: z.number().int().min(0).optional(),
      limit: z.number().int().min(1).max(20).default(15),
    }),
    riskTier: 0,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    idempotent: true,
    uiComponentType: "data_card",
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      let req = ctx.supabase
        .from("products")
        .select("id, name, slug, price, sale_price, stock_quantity, stock_tracking_enabled, status, category_id, created_at")
        .eq("store_id", ctx.storeId)
        .order("created_at", { ascending: false })
        .limit(args.limit);

      if (args.query?.trim()) req = req.ilike("name", `%${args.query.trim()}%`);
      if (args.status) req = req.eq("status", args.status);
      if (args.categoryId) req = req.eq("category_id", args.categoryId);
      if (typeof args.lowStockThreshold === "number") req = req.lte("stock_quantity", args.lowStockThreshold);

      const { data, error } = await req;
      if (error) return { success: false, summary: error.message, error: error.message };

      const products = (data || []).map((p: Record<string, unknown>) => ({
        ...p,
        safeName: wrapUntrustedData("product.name", p.name),
      }));

      return {
        success: true,
        summary: `Found ${products.length} product(s).`,
        data: { count: products.length, products },
        uiComponentType: "data_card",
        uiPayload: {
          title: "Catalog Products",
          columns: [
            { key: "name", label: "Product" },
            { key: "price", label: "Price" },
            { key: "stock_quantity", label: "Stock" },
            { key: "status", label: "Status" },
          ],
          rows: (data || []).map((p: Record<string, unknown>) => ({
            id: p.id,
            name: String(p.name || ""),
            price: Number(p.price || 0),
            stock_quantity: Number(p.stock_quantity || 0),
            status: String(p.status || "draft"),
          })),
        },
      };
    },
  });

  const getProductDetails = defineAgentTool({
    name: "catalog_get_product",
    pack: "catalog",
    description: "Fetch full details and variants for a single product by UUID.",
    inputSchema: z.object({
      productId: z.string().uuid(),
    }),
    riskTier: 0,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    idempotent: true,
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      const [{ data: product, error }, { data: variants }] = await Promise.all([
        ctx.supabase
          .from("products")
          .select("*")
          .eq("id", args.productId)
          .eq("store_id", ctx.storeId)
          .maybeSingle(),
        ctx.supabase
          .from("product_variants")
          .select("id, name, stock_quantity, sku, price")
          .eq("product_id", args.productId)
          .eq("store_id", ctx.storeId),
      ]);

      if (error || !product) {
        return { success: false, summary: "Product not found.", error: error?.message || "Product not found." };
      }

      return {
        success: true,
        summary: `Loaded product "${String(product.name)}".`,
        data: { product, variants: variants || [] },
      };
    },
  });

  const createProductTool = defineAgentTool({
    name: "catalog_create_product",
    pack: "catalog",
    description: "Create a new product (and optional variants) in the store catalog.",
    inputSchema: z.object({
      name: z.string().min(1).max(200),
      price: z.number().min(0),
      salePrice: z.number().min(0).nullable().optional(),
      description: z.string().max(4000).optional(),
      categoryId: z.string().uuid().nullable().optional(),
      stockTrackingEnabled: z.boolean().default(true),
      stockQuantity: z.number().int().min(0).default(0),
      status: z.enum(["published", "draft"]).default("draft"),
      variants: z
        .array(z.object({ name: z.string().min(1), stockQuantity: z.number().int().min(0) }))
        .default([]),
    }),
    riskTier: 1,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    requiredPermissions: ["inventory.manage_transfers"],
    idempotent: false,
    uiComponentType: "action_result",
    captureBeforeSnapshot: async () => ({
      entityType: "products_create",
      entityIds: [],
      records: [],
      capturedAt: new Date().toISOString(),
    }),
    applyRollback: async (ctx, _snapshot, args, afterSnapshot) => {
      const createdId =
        typeof afterSnapshot?.createdProductId === "string"
          ? afterSnapshot.createdProductId
          : typeof args.createdProductId === "string"
          ? args.createdProductId
          : "";
      if (!createdId || !ctx.storeId) {
        return { success: false, summary: "Missing created product ID for undo.", error: "Missing createdProductId" };
      }
      const { error } = await ctx.supabase
        .from("products")
        .delete()
        .eq("id", createdId)
        .eq("store_id", ctx.storeId);
      if (error) return { success: false, summary: error.message, error: error.message };
      return { success: true, summary: "Deleted newly created product." };
    },
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      const baseSlug = slugify(args.name) || "product";
      const slug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;

      const { data: product, error } = await ctx.supabase
        .from("products")
        .insert({
          store_id: ctx.storeId,
          name: args.name.trim(),
          slug,
          price: args.price,
          sale_price: args.salePrice ?? null,
          description: args.description?.trim() || "",
          category_id: args.categoryId ?? null,
          stock_tracking_enabled: args.stockTrackingEnabled,
          stock_quantity: args.stockQuantity,
          status: args.status,
        })
        .select("id, name, slug, price, stock_quantity, status")
        .single();

      if (error || !product) {
        return { success: false, summary: error?.message || "Failed to create product.", error: error?.message };
      }

      if (args.variants.length > 0) {
        await ctx.supabase.from("product_variants").insert(
          args.variants.map((v) => ({
            store_id: ctx.storeId,
            product_id: product.id,
            name: v.name.trim(),
            stock_quantity: v.stockQuantity,
          }))
        );
      }

      return {
        success: true,
        summary: `Created product "${product.name}" (${product.status}).`,
        data: { product, createdProductId: product.id },
        deepLink: `/dashboard/products/${product.id}/edit`,
        uiComponentType: "action_result",
        uiPayload: {
          title: `Created ${product.name}`,
          detail: `Price: ${product.price} · Stock: ${product.stock_quantity} · ${product.status}`,
          deepLink: `/dashboard/products/${product.id}/edit`,
          status: "success",
        },
      };
    },
  });

  const updateProductTool = defineAgentTool({
    name: "catalog_update_product",
    pack: "catalog",
    description:
      "Update fields of an existing product (name, price, salePrice, stockQuantity, status, description, categoryId). Always inspect the product first.",
    inputSchema: z.object({
      productId: z.string().uuid(),
      name: z.string().min(1).max(200).optional(),
      price: z.number().min(0).optional(),
      salePrice: z.number().min(0).nullable().optional(),
      description: z.string().max(4000).optional(),
      categoryId: z.string().uuid().nullable().optional(),
      stockQuantity: z.number().int().min(0).optional(),
      status: z.enum(["published", "draft"]).optional(),
    }),
    riskTier: 1,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    requiredPermissions: ["inventory.manage_transfers"],
    idempotent: true,
    uiComponentType: "action_result",
    captureBeforeSnapshot: async (ctx, args): Promise<RollbackSnapshot | null> => {
      if (!ctx.storeId) return null;
      const { data } = await ctx.supabase
        .from("products")
        .select("id, name, price, sale_price, description, category_id, stock_quantity, status")
        .eq("id", args.productId)
        .eq("store_id", ctx.storeId)
        .maybeSingle();
      if (!data) return null;
      return {
        entityType: "products",
        entityIds: [args.productId],
        records: [data as Record<string, unknown>],
        capturedAt: new Date().toISOString(),
      };
    },
    applyRollback: async (ctx, snapshot) => {
      if (!ctx.storeId || snapshot.records.length === 0) {
        return { success: false, summary: "No snapshot to restore.", error: "Missing snapshot" };
      }
      const prev = snapshot.records[0];
      const { error } = await ctx.supabase
        .from("products")
        .update({
          name: prev.name,
          price: prev.price,
          sale_price: prev.sale_price,
          description: prev.description,
          category_id: prev.category_id,
          stock_quantity: prev.stock_quantity,
          status: prev.status,
          updated_at: new Date().toISOString(),
        })
        .eq("id", prev.id)
        .eq("store_id", ctx.storeId);

      if (error) return { success: false, summary: error.message, error: error.message };
      return { success: true, summary: `Restored product "${String(prev.name)}" to prior state.` };
    },
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (args.name !== undefined) updates.name = args.name.trim();
      if (args.price !== undefined) updates.price = args.price;
      if (args.salePrice !== undefined) updates.sale_price = args.salePrice;
      if (args.description !== undefined) updates.description = args.description.trim();
      if (args.categoryId !== undefined) updates.category_id = args.categoryId;
      if (args.stockQuantity !== undefined) updates.stock_quantity = args.stockQuantity;
      if (args.status !== undefined) updates.status = args.status;

      const { data, error } = await ctx.supabase
        .from("products")
        .update(updates)
        .eq("id", args.productId)
        .eq("store_id", ctx.storeId)
        .select("id, name, price, stock_quantity, status")
        .single();

      if (error || !data) {
        return { success: false, summary: error?.message || "Product update failed.", error: error?.message };
      }

      return {
        success: true,
        summary: `Updated product "${data.name}".`,
        data: { product: data },
        deepLink: `/dashboard/products/${data.id}/edit`,
        uiComponentType: "action_result",
        uiPayload: {
          title: `Updated ${data.name}`,
          detail: `Price: ${data.price} · Stock: ${data.stock_quantity} · ${data.status}`,
          deepLink: `/dashboard/products/${data.id}/edit`,
          status: "success",
        },
      };
    },
  });

  const adjustStockTool = defineAgentTool({
    name: "catalog_adjust_stock",
    pack: "catalog",
    description:
      "Atomically adjust stock quantity for a product or variant by a positive or negative delta.",
    inputSchema: z.object({
      productId: z.string().uuid(),
      variantId: z.string().uuid().optional(),
      delta: z.number().int().min(-10000).max(10000),
    }),
    riskTier: 1,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    requiredPermissions: ["inventory.manage_transfers"],
    idempotent: false,
    uiComponentType: "action_result",
    captureBeforeSnapshot: async (ctx, args) => {
      if (!ctx.storeId) return null;
      if (args.variantId) {
        const { data } = await ctx.supabase
          .from("product_variants")
          .select("id, stock_quantity")
          .eq("id", args.variantId)
          .eq("store_id", ctx.storeId)
          .maybeSingle();
        if (!data) return null;
        return {
          entityType: "product_variants",
          entityIds: [args.variantId],
          records: [data as Record<string, unknown>],
          capturedAt: new Date().toISOString(),
        };
      }
      const { data } = await ctx.supabase
        .from("products")
        .select("id, stock_quantity")
        .eq("id", args.productId)
        .eq("store_id", ctx.storeId)
        .maybeSingle();
      if (!data) return null;
      return {
        entityType: "products",
        entityIds: [args.productId],
        records: [data as Record<string, unknown>],
        capturedAt: new Date().toISOString(),
      };
    },
    applyRollback: async (ctx, snapshot) => {
      if (!ctx.storeId || snapshot.records.length === 0) {
        return { success: false, summary: "No stock snapshot available.", error: "Missing snapshot" };
      }
      const prev = snapshot.records[0];
      const { error } = await ctx.supabase
        .from(snapshot.entityType)
        .update({ stock_quantity: prev.stock_quantity })
        .eq("id", prev.id)
        .eq("store_id", ctx.storeId);
      if (error) return { success: false, summary: error.message, error: error.message };
      return { success: true, summary: `Restored stock quantity to ${String(prev.stock_quantity)}.` };
    },
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      const { data: ownership } = await ctx.supabase
        .from("products")
        .select("id, name")
        .eq("id", args.productId)
        .eq("store_id", ctx.storeId)
        .maybeSingle();
      if (!ownership) return { success: false, summary: "Product not found in store.", error: "Not found" };

      const res = args.variantId
        ? await adjustVariantStockAtomic(ctx.supabase, args.variantId, args.delta)
        : await adjustProductStockAtomic(ctx.supabase, args.productId, args.delta);

      if (!res.success) return { success: false, summary: res.error || "Stock update failed", error: res.error };

      return {
        success: true,
        summary: `Adjusted stock for "${ownership.name}" by ${args.delta >= 0 ? `+${args.delta}` : args.delta} (now ${res.newStock ?? "untracked"}).`,
        data: { productId: args.productId, variantId: args.variantId, newStock: res.newStock },
        deepLink: `/dashboard/products/${args.productId}/edit`,
        uiComponentType: "action_result",
        uiPayload: {
          title: `Stock updated: ${ownership.name}`,
          detail: `New stock: ${res.newStock ?? "untracked"}`,
          deepLink: `/dashboard/products/${args.productId}/edit`,
          status: "success",
        },
      };
    },
  });

  const listCategories = defineAgentTool({
    name: "catalog_list_categories",
    pack: "catalog",
    description: "List all store product categories/collections.",
    inputSchema: z.object({}),
    riskTier: 0,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    idempotent: true,
    execute: async (ctx) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      const { data, error } = await ctx.supabase
        .from("categories")
        .select("id, name, slug, sort_order, is_visible")
        .eq("store_id", ctx.storeId)
        .order("sort_order", { ascending: true });
      if (error) return { success: false, summary: error.message, error: error.message };
      return {
        success: true,
        summary: `Loaded ${(data || []).length} categories.`,
        data: { categories: data || [] },
      };
    },
  });

  const bulkUpdatePrices = defineAgentTool({
    name: "catalog_bulk_update_prices",
    pack: "catalog",
    description:
      "Bulk update prices across multiple products. Tier 2 operation: computes a dry-run diff and requires explicit human approval.",
    inputSchema: z.object({
      updates: z
        .array(
          z.object({
            productId: z.string().uuid(),
            newPrice: z.number().min(0),
          })
        )
        .min(1)
        .max(100),
    }),
    riskTier: 2,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    requiredPermissions: ["inventory.manage_transfers"],
    idempotent: true,
    uiComponentType: "action_result",
    buildDryRunDiff: async (ctx, args): Promise<DryRunDiff> => {
      const ids = args.updates.map((u) => u.productId);
      const { data: existing } = await ctx.supabase
        .from("products")
        .select("id, name, price")
        .eq("store_id", ctx.storeId!)
        .in("id", ids);

      const byId = new Map<string, { name: string; price: number }>();
      for (const row of existing || []) {
        byId.set(String(row.id), { name: String(row.name), price: Number(row.price) });
      }

      return {
        title: `Bulk Price Update (${args.updates.length} products)`,
        description: "Review price changes below before applying live.",
        affectedCount: args.updates.length,
        items: args.updates.slice(0, 10).map((u) => {
          const cur = byId.get(u.productId);
          return {
            targetId: u.productId,
            label: cur?.name || u.productId,
            before: { price: cur?.price ?? null },
            after: { price: u.newPrice },
          };
        }),
      };
    },
    captureBeforeSnapshot: async (ctx, args) => {
      if (!ctx.storeId) return null;
      const ids = args.updates.map((u) => u.productId);
      const { data } = await ctx.supabase
        .from("products")
        .select("id, name, price")
        .eq("store_id", ctx.storeId)
        .in("id", ids);
      return {
        entityType: "products",
        entityIds: ids,
        records: (data || []) as Array<Record<string, unknown>>,
        capturedAt: new Date().toISOString(),
      };
    },
    applyRollback: async (ctx, snapshot) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      for (const rec of snapshot.records) {
        await ctx.supabase
          .from("products")
          .update({ price: rec.price, updated_at: new Date().toISOString() })
          .eq("id", rec.id)
          .eq("store_id", ctx.storeId);
      }
      return { success: true, summary: `Restored prior prices on ${snapshot.records.length} product(s).` };
    },
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      for (const u of args.updates) {
        const { error } = await ctx.supabase
          .from("products")
          .update({ price: u.newPrice, updated_at: new Date().toISOString() })
          .eq("id", u.productId)
          .eq("store_id", ctx.storeId);
        if (error) {
          return { success: false, summary: `Failed updating ${u.productId}: ${error.message}`, error: error.message };
        }
      }
      return {
        success: true,
        summary: `Updated prices for ${args.updates.length} product(s).`,
        data: { updatedCount: args.updates.length },
        deepLink: "/dashboard/products",
        uiComponentType: "action_result",
        uiPayload: {
          title: `Updated ${args.updates.length} product price(s)`,
          detail: "All approved price changes applied.",
          deepLink: "/dashboard/products",
          status: "success",
        },
      };
    },
  });

  const deleteProductTool = defineAgentTool({
    name: "catalog_delete_product",
    pack: "catalog",
    description: "Permanently delete a product from the catalog. Requires Tier 2 approval.",
    inputSchema: z.object({
      productId: z.string().uuid(),
    }),
    riskTier: 2,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    requiredPermissions: ["inventory.manage_transfers"],
    idempotent: false,
    uiComponentType: "action_result",
    buildDryRunDiff: async (ctx, args) => {
      const { data: prod } = await ctx.supabase
        .from("products")
        .select("id, name, price, stock_quantity, status")
        .eq("id", args.productId)
        .eq("store_id", ctx.storeId!)
        .maybeSingle();

      return {
        title: `Delete Product: ${prod?.name || args.productId}`,
        description: "This will remove the product from the catalog (snapshot preserved for undo).",
        affectedCount: 1,
        items: [
          {
            targetId: args.productId,
            label: String(prod?.name || args.productId),
            before: (prod as Record<string, unknown>) || { id: args.productId },
            after: { deleted: true },
          },
        ],
      };
    },
    captureBeforeSnapshot: async (ctx, args) => {
      if (!ctx.storeId) return null;
      const { data } = await ctx.supabase
        .from("products")
        .select("*")
        .eq("id", args.productId)
        .eq("store_id", ctx.storeId)
        .maybeSingle();
      if (!data) return null;
      return {
        entityType: "products",
        entityIds: [args.productId],
        records: [data as Record<string, unknown>],
        capturedAt: new Date().toISOString(),
      };
    },
    applyRollback: async (ctx, snapshot) => {
      if (!ctx.storeId || snapshot.records.length === 0) {
        return { success: false, summary: "No product snapshot found.", error: "Missing snapshot" };
      }
      const { error } = await ctx.supabase.from("products").upsert(snapshot.records[0]);
      if (error) return { success: false, summary: error.message, error: error.message };
      return { success: true, summary: `Restored deleted product "${String(snapshot.records[0].name)}".` };
    },
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      const { error } = await ctx.supabase
        .from("products")
        .delete()
        .eq("id", args.productId)
        .eq("store_id", ctx.storeId);
      if (error) return { success: false, summary: error.message, error: error.message };
      return {
        success: true,
        summary: `Deleted product ${args.productId}.`,
        data: { deletedProductId: args.productId },
        deepLink: "/dashboard/products",
        uiComponentType: "action_result",
        uiPayload: {
          title: "Product deleted",
          detail: args.productId,
          deepLink: "/dashboard/products",
          status: "success",
        },
      };
    },
  });

  const createCategoryTool = defineAgentTool({
    name: "catalog_create_category",
    pack: "catalog",
    description: "Create a new product category/collection in the store.",
    inputSchema: z.object({
      name: z.string().min(1).max(120),
      description: z.string().max(500).optional(),
    }),
    riskTier: 1,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    requiredPermissions: ["inventory.manage_transfers"],
    idempotent: false,
    captureBeforeSnapshot: async () => ({
      entityType: "categories_create",
      entityIds: [],
      records: [],
      capturedAt: new Date().toISOString(),
    }),
    applyRollback: async (ctx, _snap, _args, afterSnapshot) => {
      const id = typeof afterSnapshot?.createdCategoryId === "string" ? afterSnapshot.createdCategoryId : "";
      if (!id || !ctx.storeId) return { success: false, summary: "Missing category ID.", error: "No id" };
      await ctx.supabase.from("categories").delete().eq("id", id).eq("store_id", ctx.storeId);
      return { success: true, summary: "Removed newly created category." };
    },
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      const slug = `${slugify(args.name) || "category"}-${Date.now().toString(36).slice(-3)}`;
      const { data, error } = await ctx.supabase
        .from("categories")
        .insert({
          store_id: ctx.storeId,
          name: args.name.trim(),
          slug,
          description: args.description?.trim() || null,
          is_visible: true,
        })
        .select("id, name, slug")
        .single();
      if (error || !data) return { success: false, summary: error?.message || "Category failed.", error: error?.message };
      return {
        success: true,
        summary: `Created category "${data.name}".`,
        data: { category: data, createdCategoryId: data.id },
        deepLink: "/dashboard/categories",
      };
    },
  });

  return [
    searchProducts,
    getProductDetails,
    createProductTool,
    updateProductTool,
    adjustStockTool,
    listCategories,
    createCategoryTool,
    bulkUpdatePrices,
    deleteProductTool,
  ];
}
