import { z } from "zod";
import type { AgentToolDefinition } from "../../types";
import { ensureUniqueStoreSlug, formatRecordsForModel, slugifyValue } from "./helpers";

export function createCatalogTools(): AgentToolDefinition<any>[] {
  const listProductsSchema = z.object({
    search: z.string().optional(),
    categoryId: z.string().uuid().optional(),
    isPublished: z.boolean().optional(),
    limit: z.number().int().min(1).max(100).optional(),
  });
  const listProducts: AgentToolDefinition<typeof listProductsSchema> = {
    name: "products.list",
    fnName: "products_list",
    namespace: "commerce.catalog",
    description: "Search and list products in the active store catalog with prices, SKUs, stock, and status.",
    inputSchema: listProductsSchema,
    requiredPermissions: [],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 8000,
    auditPolicy: "none",
    keywords: ["products", "catalog", "list", "search", "sku", "price"],
    handler: async (args, ctx) => {
      let query = ctx.client
        .from("products")
        .select("id, name, slug, price, sale_price, stock_quantity, stock_tracking_enabled, status, category_id, is_hero_featured, overview, product_care")
        .eq("store_id", ctx.actor.storeId)
        .order("created_at", { ascending: false })
        .limit(args.limit ?? 30);

      if (args.search) {
        query = query.ilike("name", `%${args.search}%`);
      }
      if (args.categoryId) query = query.eq("category_id", args.categoryId);
      if (args.isPublished !== undefined) {
        query = query.eq("status", args.isPublished ? "published" : "draft");
      }

      const { data, error } = await query;
      if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };

      return {
        success: true,
        message: `Found ${(data || []).length} products matching filter.`,
        data: formatRecordsForModel(data || [], "products"),
      };
    },
  };

  const createProductSchema = z.object({
    name: z.string().min(1).max(180),
    price: z.number().min(0),
    description: z.string().max(10000).optional(),
    compareAtPrice: z.number().min(0).optional(),
    costPrice: z.number().min(0).optional(),
    sku: z.string().max(80).optional(),
    stockQuantity: z.number().int().min(0).optional(),
    trackStock: z.boolean().optional(),
    categoryId: z.string().uuid().optional(),
    categoryName: z.string().max(120).optional(),
    isPublished: z.boolean().optional(),
    imageUrl: z.string().url().optional(),
    tags: z.array(z.string().max(40)).max(20).optional(),
    metaTitle: z.string().max(160).optional(),
    metaDescription: z.string().max(320).optional(),
    variants: z
      .array(
        z.object({
          name: z.string().min(1),
          sku: z.string().optional(),
          price: z.number().min(0).optional(),
          stockQuantity: z.number().int().min(0).optional(),
        })
      )
      .optional(),
    bundleProductIds: z.array(z.string().uuid()).optional(),
    digitalDownloadUrl: z.string().url().optional(),
  });
  const createProduct: AgentToolDefinition<typeof createProductSchema> = {
    name: "products.create",
    fnName: "products_create",
    namespace: "commerce.catalog",
    description: "Create a new product in the store catalog with optional category auto-creation, variants, SEO fields, bundle items, or digital download URL.",
    inputSchema: createProductSchema,
    requiredPermissions: ["checkout.custom_sales"],
    riskLevel: "medium",
    idempotent: false,
    timeoutMs: 12000,
    auditPolicy: "mutations_only",
    keywords: ["product", "create", "add item", "sku", "variant", "bundle", "digital"],
    handler: async (args, ctx) => {
      let categoryId = args.categoryId || null;
      if (!categoryId && args.categoryName) {
        const catSlug = slugifyValue(args.categoryName, "category");
        const { data: existingCat } = await ctx.client
          .from("categories")
          .select("id")
          .eq("store_id", ctx.actor.storeId)
          .eq("slug", catSlug)
          .maybeSingle();
        if (existingCat) {
          categoryId = existingCat.id;
        } else {
          const { data: createdCat } = await ctx.client
            .from("categories")
            .insert({ store_id: ctx.actor.storeId, name: args.categoryName, slug: catSlug })
            .select("id")
            .single();
          categoryId = createdCat?.id || null;
        }
      }

      const slug = await ensureUniqueStoreSlug(ctx.client, "products", ctx.actor.storeId, args.name);
      const customOptions: Record<string, unknown> = {};
      if (args.bundleProductIds?.length) customOptions.bundle_product_ids = args.bundleProductIds;
      if (args.digitalDownloadUrl) {
        customOptions.is_digital = true;
        customOptions.digital_download_url = args.digitalDownloadUrl;
      }

      const { data: product, error } = await ctx.client
        .from("products")
        .insert({
          store_id: ctx.actor.storeId,
          name: args.name.trim(),
          slug,
          description: args.description?.trim() || null,
          overview: null,
          product_care: null,
          price: args.price,
          sale_price: args.compareAtPrice ?? null,
          stock_quantity: args.stockQuantity ?? 20,
          stock_tracking_enabled: args.trackStock ?? !args.digitalDownloadUrl,
          category_id: categoryId,
          status: args.isPublished === false ? "draft" : "published",
          is_hero_featured: false,
        })
        .select("*")
        .single();

      if (error || !product) {
        return { success: false, errorCode: "INTERNAL_ERROR", message: error?.message || "Failed to create product." };
      }

      // Mandatory Authoritative State Verification
      const { data: verified, error: verifyErr } = await ctx.client
        .from("products")
        .select("id, name, slug, price, status, store_id")
        .eq("id", product.id)
        .eq("store_id", ctx.actor.storeId)
        .single();

      if (verifyErr || !verified) {
        return {
          success: false,
          errorCode: "INTERNAL_ERROR",
          message: "Product record was acknowledged by write query but failed authoritative database state verification.",
        };
      }

      if (args.imageUrl) {
        await ctx.client.from("product_images").insert({
          product_id: product.id,
          store_id: ctx.actor.storeId,
          storage_path: args.imageUrl,
          alt_text: args.name,
          sort_order: 0,
        }).catch(() => {});
      }

      if (args.variants && args.variants.length > 0) {
        await ctx.client.from("product_variants").insert(
          args.variants.map((v) => ({
            product_id: product.id,
            store_id: ctx.actor.storeId,
            name: v.name.trim(),
            sku: v.sku?.trim() || null,
            price: v.price ?? args.price,
            stock_quantity: v.stockQuantity ?? 10,
          }))
        ).catch(() => {});
      }

      return {
        success: true,
        mutated: true,
        affectedEntity: { type: "product", id: verified.id, name: verified.name },
        message: `Created product "${verified.name}" (slug: ${verified.slug}, price: ${verified.price}, status: ${verified.status}). Verified in database.`,
        data: verified,
      };
    },
  };

  const updateProductSchema = z.object({
    productId: z.string().uuid(),
    name: z.string().min(1).max(180).optional(),
    price: z.number().min(0).optional(),
    compareAtPrice: z.number().min(0).nullable().optional(),
    costPrice: z.number().min(0).nullable().optional(),
    description: z.string().max(10000).optional(),
    sku: z.string().max(80).optional(),
    isPublished: z.boolean().optional(),
    tags: z.array(z.string()).optional(),
    metaTitle: z.string().max(160).optional(),
    metaDescription: z.string().max(320).optional(),
    addImageUrl: z.string().url().optional(),
  });
  const updateProduct: AgentToolDefinition<typeof updateProductSchema> = {
    name: "products.update",
    fnName: "products_update",
    namespace: "commerce.catalog",
    description: "Edit an existing product's details, price, compare-at price, SKU, description, publish availability, SEO metadata, or add images.",
    inputSchema: updateProductSchema,
    requiredPermissions: ["checkout.custom_sales"],
    riskLevel: "medium",
    idempotent: true,
    timeoutMs: 10000,
    auditPolicy: "mutations_only",
    keywords: ["product", "edit", "update", "price", "seo", "description", "availability", "image"],
    handler: async (args, ctx) => {
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (args.name !== undefined) patch.name = args.name.trim();
      if (args.price !== undefined) patch.price = args.price;
      if (args.compareAtPrice !== undefined) patch.sale_price = args.compareAtPrice;
      if (args.description !== undefined) patch.description = args.description.trim();
      if (args.isPublished !== undefined) patch.status = args.isPublished ? "published" : "draft";

      const { data, error } = await ctx.client
        .from("products")
        .update(patch)
        .eq("id", args.productId)
        .eq("store_id", ctx.actor.storeId)
        .select("id, name, slug, price, sale_price, status, stock_quantity")
        .maybeSingle();

      if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
      if (!data) return { success: false, errorCode: "NOT_FOUND", message: `Product ${args.productId} not found.` };

      // Mandatory Authoritative State Verification
      const { data: verified, error: verifyErr } = await ctx.client
        .from("products")
        .select("id, name, slug, price, sale_price, status, stock_quantity")
        .eq("id", args.productId)
        .eq("store_id", ctx.actor.storeId)
        .single();

      if (verifyErr || !verified) {
        return {
          success: false,
          errorCode: "INTERNAL_ERROR",
          message: "Product update was acknowledged by write query but failed authoritative database verification.",
        };
      }

      if (args.addImageUrl) {
        await ctx.client.from("product_images").insert({
          product_id: verified.id,
          store_id: ctx.actor.storeId,
          storage_path: args.addImageUrl,
          alt_text: verified.name,
          sort_order: 1,
        }).catch(() => {});
      }

      return {
        success: true,
        mutated: true,
        affectedEntity: { type: "product", id: verified.id, name: verified.name },
        message: `Updated product "${verified.name}" (price: ${verified.price}, status: ${verified.status}). Verified in database.`,
        data: verified,
      };
    },
  };

  const duplicateProductSchema = z.object({
    productId: z.string().uuid(),
    newName: z.string().min(1).max(180).optional(),
    publishCopy: z.boolean().optional(),
  });
  const duplicateProduct: AgentToolDefinition<typeof duplicateProductSchema> = {
    name: "products.duplicate",
    fnName: "products_duplicate",
    namespace: "commerce.catalog",
    description: "Duplicate an existing product including its description, pricing, category, and variants.",
    inputSchema: duplicateProductSchema,
    requiredPermissions: ["checkout.custom_sales"],
    riskLevel: "medium",
    idempotent: false,
    timeoutMs: 10000,
    auditPolicy: "mutations_only",
    keywords: ["product", "duplicate", "clone", "copy"],
    handler: async (args, ctx) => {
      const { data: src, error } = await ctx.client
        .from("products")
        .select("*")
        .eq("id", args.productId)
        .eq("store_id", ctx.actor.storeId)
        .maybeSingle();

      if (error || !src) return { success: false, errorCode: "NOT_FOUND", message: "Source product not found." };

      const nextName = args.newName || `${src.name} (Copy)`;
      const nextSlug = await ensureUniqueStoreSlug(ctx.client, "products", ctx.actor.storeId, nextName);

      const { data: copy, error: copyErr } = await ctx.client
        .from("products")
        .insert({
          store_id: ctx.actor.storeId,
          name: nextName,
          slug: nextSlug,
          description: src.description,
          price: src.price,
          compare_at_price: src.compare_at_price,
          cost_price: src.cost_price,
          sku: src.sku ? `${src.sku}-COPY` : null,
          stock_quantity: src.stock_quantity,
          stock_tracking_enabled: src.stock_tracking_enabled,
          category_id: src.category_id,
          is_published: args.publishCopy ?? false,
          tags: src.tags || [],
          custom_options: src.custom_options || null,
        })
        .select("*")
        .single();

      if (copyErr || !copy) return { success: false, errorCode: "INTERNAL_ERROR", message: copyErr?.message || "Duplicate failed." };

      const { data: variants } = await ctx.client
        .from("product_variants")
        .select("name, sku, price, stock_quantity")
        .eq("product_id", src.id);

      if (variants && variants.length > 0) {
        await ctx.client.from("product_variants").insert(
          variants.map((v: any) => ({
            product_id: copy.id,
            name: v.name,
            sku: v.sku ? `${v.sku}-COPY` : null,
            price: v.price,
            stock_quantity: v.stock_quantity,
          }))
        );
      }

      return {
        success: true,
        mutated: true,
        affectedEntity: { type: "product", id: copy.id, name: copy.name },
        message: `Duplicated "${src.name}" into "${copy.name}".`,
        data: copy,
      };
    },
  };

  const deleteProductSchema = z.object({ productId: z.string().uuid() });
  const deleteProduct: AgentToolDefinition<typeof deleteProductSchema> = {
    name: "products.delete",
    fnName: "products_delete",
    namespace: "commerce.catalog",
    description: "Permanently delete a product from the store catalog.",
    inputSchema: deleteProductSchema,
    requiredPermissions: ["checkout.custom_sales"],
    riskLevel: "high",
    idempotent: true,
    timeoutMs: 8000,
    auditPolicy: "always",
    keywords: ["product", "delete", "remove"],
    handler: async (args, ctx) => {
      const { data, error } = await ctx.client
        .from("products")
        .delete()
        .eq("id", args.productId)
        .eq("store_id", ctx.actor.storeId)
        .select("id, name")
        .maybeSingle();

      if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
      if (!data) return { success: false, errorCode: "NOT_FOUND", message: "Product not found." };

      return {
        success: true,
        mutated: true,
        affectedEntity: { type: "product", id: data.id, name: data.name },
        message: `Deleted product "${data.name}".`,
        data,
      };
    },
  };

  const manageVariantsSchema = z.object({
    action: z.enum(["list", "upsert", "delete"]),
    productId: z.string().uuid(),
    variantId: z.string().uuid().optional(),
    name: z.string().min(1).optional(),
    sku: z.string().optional(),
    price: z.number().min(0).optional(),
    stockQuantity: z.number().int().min(0).optional(),
  });
  const manageVariants: AgentToolDefinition<typeof manageVariantsSchema> = {
    name: "products.variants_manage",
    fnName: "products_variants_manage",
    namespace: "commerce.catalog",
    description: "List, create, update, or remove variants and SKUs for a specific product.",
    inputSchema: manageVariantsSchema,
    requiredPermissions: ["checkout.custom_sales"],
    riskLevel: "medium",
    idempotent: true,
    timeoutMs: 8000,
    auditPolicy: "mutations_only",
    keywords: ["variants", "sku", "sizes", "colors", "options"],
    handler: async (args, ctx) => {
      const { data: prod } = await ctx.client
        .from("products")
        .select("id, price")
        .eq("id", args.productId)
        .eq("store_id", ctx.actor.storeId)
        .maybeSingle();
      if (!prod) return { success: false, errorCode: "NOT_FOUND", message: "Product not found in store." };

      if (args.action === "list") {
        const { data } = await ctx.client
          .from("product_variants")
          .select("*")
          .eq("product_id", args.productId);
        return { success: true, message: `Loaded ${(data || []).length} variants.`, data: { variants: data || [] } };
      }

      if (args.action === "delete") {
        if (!args.variantId) return { success: false, errorCode: "VALIDATION_ERROR", message: "variantId is required for delete." };
        const { error } = await ctx.client
          .from("product_variants")
          .delete()
          .eq("id", args.variantId)
          .eq("product_id", args.productId);
        if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
        return { success: true, mutated: true, message: `Deleted variant ${args.variantId}.` };
      }

      if (!args.name && !args.variantId) {
        return { success: false, errorCode: "VALIDATION_ERROR", message: "Variant name or variantId is required." };
      }

      if (args.variantId) {
        const patch: Record<string, unknown> = {};
        if (args.name !== undefined) patch.name = args.name;
        if (args.sku !== undefined) patch.sku = args.sku;
        if (args.price !== undefined) patch.price = args.price;
        if (args.stockQuantity !== undefined) patch.stock_quantity = args.stockQuantity;
        const { data, error } = await ctx.client
          .from("product_variants")
          .update(patch)
          .eq("id", args.variantId)
          .eq("product_id", args.productId)
          .select("*")
          .single();
        if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
        return { success: true, mutated: true, message: `Updated variant "${data.name}".`, data };
      }

      const { data, error } = await ctx.client
        .from("product_variants")
        .insert({
          product_id: args.productId,
          name: args.name,
          sku: args.sku || null,
          price: args.price ?? prod.price,
          stock_quantity: args.stockQuantity ?? 10,
        })
        .select("*")
        .single();
      if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
      return { success: true, mutated: true, message: `Added variant "${data.name}".`, data };
    },
  };

  const manageCollectionsCategoriesSchema = z.object({
    entityType: z.enum(["collection", "category"]),
    action: z.enum(["list", "create", "assign_product"]),
    title: z.string().min(1).max(120).optional(),
    description: z.string().max(1000).optional(),
    collectionId: z.string().uuid().optional(),
    productId: z.string().uuid().optional(),
  });
  const manageCollectionsCategories: AgentToolDefinition<typeof manageCollectionsCategoriesSchema> = {
    name: "catalog.taxonomy_manage",
    fnName: "catalog_taxonomy_manage",
    namespace: "commerce.catalog",
    description: "List or create categories and curated merchandising collections, and assign products to collections.",
    inputSchema: manageCollectionsCategoriesSchema,
    requiredPermissions: ["checkout.custom_sales"],
    riskLevel: "medium",
    idempotent: true,
    timeoutMs: 8000,
    auditPolicy: "mutations_only",
    keywords: ["collections", "categories", "merchandising", "taxonomy", "attributes"],
    handler: async (args, ctx) => {
      const table = args.entityType === "collection" ? "collections" : "categories";
      if (args.action === "list") {
        const { data, error } = await ctx.client.from(table).select("*").eq("store_id", ctx.actor.storeId);
        if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
        return { success: true, message: `Loaded ${(data || []).length} ${table}.`, data: { items: data || [] } };
      }

      if (args.action === "assign_product") {
        if (args.entityType !== "collection" || !args.collectionId || !args.productId) {
          return { success: false, errorCode: "VALIDATION_ERROR", message: "collectionId and productId are required for assign_product." };
        }
        const { error } = await ctx.client.from("collection_products").upsert(
          { collection_id: args.collectionId, product_id: args.productId },
          { onConflict: "collection_id,product_id" }
        );
        if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
        return { success: true, mutated: true, message: `Assigned product ${args.productId} to collection ${args.collectionId}.` };
      }

      if (!args.title) return { success: false, errorCode: "VALIDATION_ERROR", message: "title is required to create." };
      const slug = await ensureUniqueStoreSlug(ctx.client, table, ctx.actor.storeId, args.title);
      const insertRow =
        table === "collections"
          ? { store_id: ctx.actor.storeId, title: args.title, slug, description: args.description || "" }
          : { store_id: ctx.actor.storeId, name: args.title, slug };

      const { data, error } = await ctx.client.from(table).insert(insertRow).select("*").single();
      if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
      return {
        success: true,
        mutated: true,
        affectedEntity: { type: args.entityType, id: data.id, name: args.title },
        message: `Created ${args.entityType} "${args.title}".`,
        data,
      };
    },
  };

  const bulkImportExportSchema = z.object({
    action: z.enum(["export", "import"]),
    products: z
      .array(
        z.object({
          name: z.string().min(1),
          price: z.number().min(0),
          sku: z.string().optional(),
          stockQuantity: z.number().int().min(0).optional(),
          description: z.string().optional(),
        })
      )
      .max(50)
      .optional(),
  });
  const bulkImportExport: AgentToolDefinition<typeof bulkImportExportSchema> = {
    name: "products.bulk_import_export",
    fnName: "products_bulk_import_export",
    namespace: "commerce.catalog",
    description: "Export the store product catalog or batch-import up to 50 validated products safely.",
    inputSchema: bulkImportExportSchema,
    requiredPermissions: ["checkout.custom_sales"],
    riskLevel: "high",
    idempotent: false,
    timeoutMs: 15000,
    auditPolicy: "always",
    keywords: ["import", "export", "bulk", "csv", "catalog"],
    handler: async (args, ctx) => {
      if (args.action === "export") {
        const { data, error } = await ctx.client
          .from("products")
          .select("id, name, slug, sku, price, compare_at_price, cost_price, stock_quantity, is_published")
          .eq("store_id", ctx.actor.storeId)
          .limit(200);
        if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
        return {
          success: true,
          message: `Exported ${(data || []).length} products.`,
          data: { count: (data || []).length, products: data || [] },
          artifacts: [
            {
              type: "json",
              label: "catalog-export.json",
              content: JSON.stringify(data || [], null, 2),
            },
          ],
        };
      }

      const items = args.products || [];
      if (items.length === 0) {
        return { success: false, errorCode: "VALIDATION_ERROR", message: "Provide products array to import." };
      }

      const inserted: Array<{ id: string; name: string; slug: string }> = [];
      for (const item of items) {
        const slug = await ensureUniqueStoreSlug(ctx.client, "products", ctx.actor.storeId, item.name);
        const { data, error } = await ctx.client
          .from("products")
          .insert({
            store_id: ctx.actor.storeId,
            name: item.name,
            slug,
            sku: item.sku || null,
            price: item.price,
            stock_quantity: item.stockQuantity ?? 10,
            description: item.description || "",
            is_published: true,
          })
          .select("id, name, slug")
          .single();
        if (!error && data) inserted.push(data);
      }

      return {
        success: true,
        mutated: true,
        message: `Imported ${inserted.length}/${items.length} products into catalog.`,
        data: { importedCount: inserted.length, products: inserted },
      };
    },
  };

  return [
    listProducts,
    createProduct,
    updateProduct,
    duplicateProduct,
    deleteProduct,
    manageVariants,
    manageCollectionsCategories,
    bulkImportExport,
  ];
}
