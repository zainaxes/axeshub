import { slugify } from "@/lib/slugify";
import type { ZedCommand, ZedExecutionContext, ZedToolResult } from "@/lib/zed/types";
import { executeBatchPlan, type BatchStep } from "./batch-executor";
import { toCompactTable } from "./serialize";
import {
  getGrapesPageForEditor,
  listStoreBuilderPages,
  publishGrapesPage,
  saveGrapesPageDraft,
} from "@/lib/axes-builder/persistence/pages-repository";

function ok(message: string, data?: any, affectedEntity?: ZedToolResult["affectedEntity"]): ZedToolResult {
  return { success: true, message, data, affectedEntity };
}

function fail(message: string, error?: string): ZedToolResult {
  return { success: false, message, error: error || message };
}

// ----------------------------------------------------------------------------
// 1. STORE SNAPSHOT (Instant multi-table overview)
// ----------------------------------------------------------------------------
export const storeOverviewSnapshotCommand: ZedCommand = {
  id: "store.overview_snapshot",
  name: "Store Overview Snapshot",
  description:
    "Get live counts and status across products, categories, orders, customer profiles, discounts, coupons, reviews, support tickets, and builder pages.",
  category: "analytics",
  aliases: ["store overview", "store snapshot", "store summary", "how many users"],
  requiredPermissions: ["analytics.view"],
  parameters: [],
  riskLevel: "low",
  handler: async (ctx: ZedExecutionContext) => {
    const [
      productsRes,
      categoriesRes,
      ordersRes,
      customersRes,
      discountsRes,
      couponsRes,
      builderRes,
    ] = await Promise.all([
      ctx.client
        .from("products")
        .select("id, name, stock_quantity, status", { count: "exact" })
        .eq("store_id", ctx.storeId),
      ctx.client
        .from("categories")
        .select("id, name", { count: "exact" })
        .eq("store_id", ctx.storeId),
      ctx.client
        .from("orders")
        .select("id, total_price, fulfillment_status, payment_status", { count: "exact" })
        .eq("store_id", ctx.storeId),
      ctx.client
        .from("customer_profiles")
        .select("id, name, email, last_active_at, created_at", { count: "exact" })
        .eq("store_id", ctx.storeId),
      ctx.client
        .from("discounts")
        .select("id, title, code, is_active", { count: "exact" })
        .eq("store_id", ctx.storeId),
      ctx.client
        .from("coupons")
        .select("id, code, is_active", { count: "exact" })
        .eq("store_id", ctx.storeId),
      listStoreBuilderPages(ctx.client, ctx.storeId),
    ]);

    const products = productsRes.data || [];
    const lowStockCount = products.filter((p: any) => Number(p.stock_quantity ?? 0) <= 5).length;
    const orders = ordersRes.data || [];
    const totalRevenue = orders.reduce((acc: number, o: any) => acc + Number(o.total_price || 0), 0);
    const pendingOrders = orders.filter((o: any) => o.fulfillment_status === "unfulfilled").length;
    const nowMs = Date.now();
    const activeCustomersCount = (customersRes.data || []).filter((c: any) => {
      const ts = c.last_active_at ? new Date(c.last_active_at).getTime() : 0;
      return nowMs - ts <= 15 * 60 * 1000;
    }).length;

    const summary = {
      storeName: ctx.storeName,
      storeSlug: ctx.storeSlug,
      productsCount: productsRes.count ?? products.length,
      lowStockCount,
      categoriesCount: categoriesRes.count ?? (categoriesRes.data?.length || 0),
      ordersCount: ordersRes.count ?? orders.length,
      pendingOrders,
      totalRevenue,
      customerProfilesCount: customersRes.count ?? (customersRes.data?.length || 0),
      activeCustomersCount,
      activeDiscountsCount: (discountsRes.data || []).filter((d: any) => d.is_active).length,
      activeCouponsCount: (couponsRes.data || []).filter((c: any) => c.is_active).length,
      builderPagesCount: builderRes.pages.length,
      publishedBuilderPages: builderRes.pages.filter((p) => p.isPublished).map((p) => p.pageSlug),
    };

    return ok(
      `Snapshot for ${ctx.storeName}: ${summary.productsCount} products (${summary.lowStockCount} low stock), ${summary.categoriesCount} categories, ${summary.ordersCount} orders (${summary.pendingOrders} unfulfilled), ${summary.customerProfilesCount} customer profiles (${summary.activeCustomersCount} active recently), ${summary.activeCouponsCount} active coupons, ${summary.builderPagesCount} builder pages.`,
      summary
    );
  },
};

// ----------------------------------------------------------------------------
// 2. PRODUCTS FULL CRUD
// ----------------------------------------------------------------------------
export const productCreateCommand: ZedCommand = {
  id: "products.create",
  name: "Create Product",
  description: "Create a new product in the store catalog with price, SKU, stock, category, and description.",
  category: "products",
  aliases: ["add product", "create product", "new product"],
  requiredPermissions: ["products.edit"],
  parameters: [
    { name: "name", type: "string", description: "Product name", required: true },
    { name: "price", type: "number", description: "Regular selling price", required: true },
    { name: "description", type: "string", description: "Product description", required: false },
    { name: "salePrice", type: "number", description: "Optional sale/discounted price", required: false },
    { name: "stockQuantity", type: "number", description: "Initial stock quantity (default 25)", required: false },
    { name: "sku", type: "string", description: "SKU code", required: false },
    { name: "cogs", type: "number", description: "Cost of goods sold", required: false },
    { name: "categoryName", type: "string", description: "Category name (created automatically if missing)", required: false },
    { name: "isActive", type: "boolean", description: "Whether product is active/published (default true)", required: false },
  ],
  riskLevel: "medium",
  handler: async (ctx, params) => {
    const name = String(params.name || "").trim();
    const price = Number(params.price);
    if (!name || Number.isNaN(price) || price < 0) {
      return fail("Valid product name and non-negative price are required.");
    }

    let categoryId: string | null = null;
    if (params.categoryName) {
      const catName = String(params.categoryName).trim();
      const catSlug = slugify(catName) || `cat-${Date.now().toString(36)}`;
      const { data: existingCat } = await ctx.client
        .from("categories")
        .select("id")
        .eq("store_id", ctx.storeId)
        .ilike("name", catName)
        .maybeSingle();

      if (existingCat?.id) {
        categoryId = existingCat.id;
      } else {
        const { data: newCat } = await ctx.client
          .from("categories")
          .insert({ store_id: ctx.storeId, name: catName, slug: catSlug })
          .select("id")
          .single();
        categoryId = newCat?.id || null;
      }
    }

    const baseSlug = slugify(name) || `product-${Date.now().toString(36)}`;
    const uniqueSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
    const stock = params.stockQuantity !== undefined ? Math.max(0, Number(params.stockQuantity)) : 25;

    const { data: created, error } = await ctx.client
      .from("products")
      .insert({
        store_id: ctx.storeId,
        name,
        slug: uniqueSlug,
        description: params.description ? String(params.description) : "",
        price,
        sale_price: params.salePrice !== undefined && params.salePrice !== null ? Number(params.salePrice) : null,
        stock_quantity: stock,
        stock_tracking_enabled: true,
        category_id: categoryId,
        status: params.isActive === false ? "draft" : "published",
      })
      .select("id, name, slug, price, stock_quantity, status")
      .single();

    if (error || !created) {
      return fail(`Could not create product: ${error?.message || "Unknown error"}`);
    }

    return ok(
      `Created product "${created.name}" (Price: ${created.price}, Stock: ${created.stock_quantity}).`,
      created,
      { type: "product", id: created.id, name: created.name }
    );
  },
};

export const productUpdateCommand: ZedCommand = {
  id: "products.update",
  name: "Update Product",
  description: "Update an existing product's name, price, sale price, stock, description, SKU, or active status.",
  category: "products",
  aliases: ["update product", "change product price", "edit product"],
  requiredPermissions: ["products.edit"],
  parameters: [
    { name: "identifier", type: "string", description: "Product name, slug, or UUID", required: true },
    { name: "name", type: "string", description: "New product name", required: false },
    { name: "price", type: "number", description: "New regular price", required: false },
    { name: "salePrice", type: "number", description: "New sale price (or null to clear)", required: false },
    { name: "stockQuantity", type: "number", description: "New stock count", required: false },
    { name: "description", type: "string", description: "New description", required: false },
    { name: "sku", type: "string", description: "New SKU", required: false },
    { name: "isActive", type: "boolean", description: "Active state", required: false },
  ],
  riskLevel: "medium",
  handler: async (ctx, params) => {
    const term = String(params.identifier || "").trim();
    if (!term) return fail("Product name, slug, or ID is required.");

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(term);
    let query = ctx.client
      .from("products")
      .select("id, name, price, stock_quantity")
      .eq("store_id", ctx.storeId);

    query = isUuid ? query.eq("id", term) : query.ilike("name", `%${term}%`);
    const { data: matches } = await query.limit(5);

    if (!matches || matches.length === 0) {
      return fail(`No product found matching "${term}".`);
    }

    const target = matches[0];
    const patch: Record<string, any> = { updated_at: new Date().toISOString() };
    if (params.name !== undefined) patch.name = String(params.name).trim();
    if (params.price !== undefined) patch.price = Number(params.price);
    if (params.salePrice !== undefined) {
      patch.sale_price = params.salePrice === null ? null : Number(params.salePrice);
    }
    if (params.stockQuantity !== undefined) patch.stock_quantity = Math.max(0, Number(params.stockQuantity));
    if (params.description !== undefined) patch.description = String(params.description);
    if (params.isActive !== undefined) patch.status = Boolean(params.isActive) ? "published" : "draft";

    const { data: updated, error } = await ctx.client
      .from("products")
      .update(patch)
      .eq("id", target.id)
      .eq("store_id", ctx.storeId)
      .select("id, name, price, sale_price, stock_quantity, status")
      .single();

    if (error || !updated) {
      return fail(`Failed to update product: ${error?.message}`);
    }

    return ok(
      `Updated "${updated.name}" — Price: ${updated.price}, Stock: ${updated.stock_quantity}, Status: ${updated.status}.`,
      updated,
      { type: "product", id: updated.id, name: updated.name }
    );
  },
};

export const productDeleteCommand: ZedCommand = {
  id: "products.delete",
  name: "Delete Product",
  description: "Permanently delete a product by name or ID.",
  category: "products",
  aliases: ["delete product", "remove product"],
  requiredPermissions: ["products.delete"],
  parameters: [{ name: "identifier", type: "string", description: "Product name or UUID", required: true }],
  riskLevel: "high",
  requiresConfirmation: true,
  handler: async (ctx, params) => {
    const term = String(params.identifier || "").trim();
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(term);
    let q = ctx.client.from("products").select("id, name").eq("store_id", ctx.storeId);
    q = isUuid ? q.eq("id", term) : q.ilike("name", `%${term}%`);
    const { data: found } = await q.limit(1);
    if (!found || found.length === 0) return fail(`Product "${term}" not found.`);

    const target = found[0];
    const { error } = await ctx.client
      .from("products")
      .delete()
      .eq("id", target.id)
      .eq("store_id", ctx.storeId);

    if (error) return fail(`Failed to delete product: ${error.message}`);
    return ok(`Deleted product "${target.name}".`, target, { type: "product", id: target.id, name: target.name });
  },
};

// ----------------------------------------------------------------------------
// 3. CATEGORIES UPDATE & DELETE
// ----------------------------------------------------------------------------
export const categoryDeleteCommand: ZedCommand = {
  id: "categories.delete",
  name: "Delete Category",
  description: "Delete a category by name or ID.",
  category: "products",
  aliases: ["delete category", "remove category"],
  requiredPermissions: ["products.edit"],
  parameters: [{ name: "nameOrId", type: "string", description: "Category name or ID", required: true }],
  riskLevel: "high",
  requiresConfirmation: true,
  handler: async (ctx, params) => {
    const term = String(params.nameOrId || "").trim();
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(term);
    let q = ctx.client.from("categories").select("id, name").eq("store_id", ctx.storeId);
    q = isUuid ? q.eq("id", term) : q.ilike("name", `%${term}%`);
    const { data: found } = await q.limit(1);
    if (!found || found.length === 0) return fail(`Category "${term}" not found.`);

    const { error } = await ctx.client
      .from("categories")
      .delete()
      .eq("id", found[0].id)
      .eq("store_id", ctx.storeId);
    if (error) return fail(`Could not delete category: ${error.message}`);
    return ok(`Deleted category "${found[0].name}".`, found[0]);
  },
};

// ----------------------------------------------------------------------------
// 4. CUSTOMERS, PROFILES & LOYALTY POINTS
// ----------------------------------------------------------------------------
export const customersCountAndListCommand: ZedCommand = {
  id: "customers.list_profiles",
  name: "List Customer Profiles & Count",
  description: "Get exact count of registered customer profiles in the store and list recent customer profiles.",
  category: "customers",
  aliases: ["how many customers", "customer profiles", "active users", "list profiles"],
  requiredPermissions: ["customers.view"],
  parameters: [{ name: "limit", type: "number", description: "Max profiles to return (default 20)", required: false }],
  riskLevel: "low",
  handler: async (ctx, params) => {
    const limit = Math.min(50, Math.max(1, Number(params.limit || 20)));
    const [profilesRes, storeRes] = await Promise.all([
      ctx.client
        .from("customer_profiles")
        .select("id, name, email, phone, last_active_at, created_at", { count: "exact" })
        .eq("store_id", ctx.storeId)
        .order("created_at", { ascending: false })
        .limit(limit),
      ctx.client.from("stores").select("theme_config").eq("id", ctx.storeId).maybeSingle(),
    ]);

    if (profilesRes.error) return fail(`Failed to fetch customer profiles: ${profilesRes.error.message}`);
    const tc = (storeRes.data?.theme_config as Record<string, any>) || {};
    const loyaltyMap = tc.customer_loyalty || {};
    const nowMs = Date.now();
    const enriched = (profilesRes.data || []).map((c: any) => ({
      ...c,
      loyalty_points: loyaltyMap[c.id]?.points ?? 0,
      vip_tier: loyaltyMap[c.id]?.tier ?? "Bronze",
      active_now: c.last_active_at ? nowMs - new Date(c.last_active_at).getTime() <= 15 * 60 * 1000 : false,
    }));
    const total = profilesRes.count ?? enriched.length;
    const activeNow = enriched.filter((c: any) => c.active_now).length;

    return ok(
      `There are **${total}** registered customer profiles in ${ctx.storeName} (${activeNow} active in the last 15 minutes). Showing ${enriched.length} recent profiles.`,
      { totalProfiles: total, activeNowCount: activeNow, profiles: enriched }
    );
  },
};

export const loyaltyAdjustPointsCommand: ZedCommand = {
  id: "loyalty.adjust_points",
  name: "Adjust Customer Loyalty Points",
  description: "Award or deduct loyalty points for a customer profile and update their VIP tier.",
  category: "customers",
  aliases: ["award loyalty points", "add loyalty points", "deduct loyalty points"],
  requiredPermissions: ["customers.edit"],
  parameters: [
    { name: "customerQuery", type: "string", description: "Customer name, email, phone, or ID", required: true },
    { name: "pointsDelta", type: "number", description: "Positive or negative points delta", required: true },
    { name: "reason", type: "string", description: "Reason for point adjustment", required: true },
  ],
  riskLevel: "medium",
  handler: async (ctx, params) => {
    const query = String(params.customerQuery || "").trim();
    const delta = Number(params.pointsDelta);
    const reason = String(params.reason || "Axes Agent adjustment").trim();
    if (!query || Number.isNaN(delta) || delta === 0) {
      return fail("Customer query and non-zero pointsDelta are required.");
    }

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(query);
    let q = ctx.client
      .from("customer_profiles")
      .select("id, name, email")
      .eq("store_id", ctx.storeId);
    q = isUuid
      ? q.eq("id", query)
      : q.or(`name.ilike.%${query}%,email.ilike.%${query}%,phone.ilike.%${query}%`);

    const { data: found } = await q.limit(1);
    if (!found || found.length === 0) return fail(`No customer found matching "${query}".`);
    const customer = found[0];

    const { data: storeRow } = await ctx.client
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (storeRow?.theme_config as Record<string, any>) || {};
    const loyaltyMap = { ...(tc.customer_loyalty || {}) };
    const current = Number(loyaltyMap[customer.id]?.points ?? 0);
    const nextPoints = Math.max(0, current + delta);
    const tier =
      nextPoints >= 5000 ? "VIP" : nextPoints >= 2500 ? "Gold" : nextPoints >= 1000 ? "Silver" : "Bronze";

    loyaltyMap[customer.id] = { points: nextPoints, tier, updated_at: new Date().toISOString() };
    const ledger = [
      {
        id: crypto.randomUUID(),
        customer_id: customer.id,
        customer: { id: customer.id, name: customer.name },
        points: delta,
        reason,
        created_at: new Date().toISOString(),
      },
      ...(Array.isArray(tc.loyalty_ledger) ? tc.loyalty_ledger : []),
    ].slice(0, 100);

    await ctx.client
      .from("stores")
      .update({
        theme_config: { ...tc, customer_loyalty: loyaltyMap, loyalty_ledger: ledger },
        updated_at: new Date().toISOString(),
      })
      .eq("id", ctx.storeId);

    // Sync relational columns/table when available
    try {
      await ctx.client
        .from("customer_profiles")
        .update({ loyalty_points: nextPoints, vip_tier: tier })
        .eq("id", customer.id)
        .eq("store_id", ctx.storeId);
      await ctx.client.from("loyalty_transactions").insert({
        store_id: ctx.storeId,
        customer_id: customer.id,
        points: delta,
        reason,
      });
    } catch {
      // Optional columns/table fallback handled above
    }

    return ok(
      `Adjusted loyalty points for **${customer.name}** by ${delta > 0 ? `+${delta}` : delta}. New balance: **${nextPoints} pts** (${tier} tier).`,
      { customerId: customer.id, points: nextPoints, tier }
    );
  },
};

// ----------------------------------------------------------------------------
// 5. DISCOUNTS, BOGO SALES, VOUCHERS & COUPONS
// ----------------------------------------------------------------------------
export const discountCreateAdvancedCommand: ZedCommand = {
  id: "discounts.create_advanced",
  name: "Create Sale / BOGO / Voucher / Discount",
  description:
    "Create any discount campaign: percentage off, fixed off, Buy X Get Y (BOGO), free shipping, automatic sale, or voucher/coupon code.",
  category: "discounts",
  aliases: ["create bogo", "buy one get one", "create voucher", "create sale", "create coupon"],
  requiredPermissions: ["discounts.edit"],
  parameters: [
    { name: "title", type: "string", description: "Campaign title", required: true },
    {
      name: "discountType",
      type: "enum",
      enumValues: ["amount_off_order", "amount_off_product", "buy_x_get_y", "free_shipping"],
      description: "Type of discount",
      required: true,
    },
    {
      name: "method",
      type: "enum",
      enumValues: ["code", "automatic"],
      description: "Code-based voucher or automatic sale",
      required: true,
    },
    { name: "code", type: "string", description: "Voucher/promo code if method is code", required: false },
    { name: "valueType", type: "enum", enumValues: ["percentage", "fixed_amount"], description: "Value type", required: false },
    { name: "value", type: "number", description: "Discount value (e.g. 20 for 20% or 500 fixed)", required: false },
    { name: "buyQuantity", type: "number", description: "For BOGO: buy X quantity (default 1)", required: false },
    { name: "getQuantity", type: "number", description: "For BOGO: get Y quantity (default 1)", required: false },
    { name: "getDiscountPercent", type: "number", description: "For BOGO: percent off the Y items (default 100 = free)", required: false },
    { name: "minOrderAmount", type: "number", description: "Minimum order amount", required: false },
    { name: "usageLimit", type: "number", description: "Max redemptions", required: false },
    { name: "endsAt", type: "string", description: "ISO expiration timestamp", required: false },
  ],
  riskLevel: "medium",
  handler: async (ctx, params) => {
    const cleanCode =
      params.method === "code" && params.code ? String(params.code).trim().toUpperCase() : null;
    if (params.method === "code" && !cleanCode) {
      return fail("A promo/voucher code is required when method is 'code'.");
    }

    const buyXGetYConfig =
      params.discountType === "buy_x_get_y"
        ? {
            buy_quantity: Number(params.buyQuantity || 1),
            get_quantity: Number(params.getQuantity || 1),
            get_discount_type: Number(params.getDiscountPercent ?? 100) >= 100 ? "free" : "percentage",
            get_discount_value: Number(params.getDiscountPercent ?? 100),
          }
        : {};

    const { data, error } = await ctx.client
      .from("discounts")
      .insert({
        store_id: ctx.storeId,
        title: String(params.title || cleanCode || "Store Promotion").trim(),
        code: cleanCode,
        discount_type: params.discountType || "amount_off_order",
        method: params.method || "code",
        value_type: params.valueType || "percentage",
        value: Number(params.value || 0),
        applies_to: "all",
        target_ids: [],
        buy_x_get_y_config: buyXGetYConfig,
        eligibility: "all_customers",
        eligible_customer_ids: [],
        minimum_requirement_type: params.minOrderAmount ? "minimum_purchase_amount" : "none",
        minimum_requirement_value: Number(params.minOrderAmount || 0),
        usage_limit_total: params.usageLimit ? Number(params.usageLimit) : null,
        usage_limit_per_customer: false,
        total_usage_count: 0,
        combinations: { product_discounts: false, order_discounts: false, shipping_discounts: false },
        starts_at: new Date().toISOString(),
        ends_at: params.endsAt || null,
        is_active: true,
        sales_channel_access: ["online_store", "point_of_sale"],
        tags: [],
      })
      .select("id, title, code, discount_type, method, value_type, value")
      .single();

    if (error || !data) {
      // Fallback: write to coupons table when code-based, and store advanced campaign in theme_config.discounts_fallback
      if (cleanCode && params.discountType !== "buy_x_get_y") {
        const { data: couponRow, error: couponErr } = await ctx.client
          .from("coupons")
          .insert({
            store_id: ctx.storeId,
            code: cleanCode,
            discount_type:
              params.discountType === "free_shipping"
                ? "free_shipping"
                : params.valueType === "fixed_amount"
                  ? "fixed"
                  : "percentage",
            discount_value: Math.max(1, Number(params.value || 10)),
            min_order_amount: Number(params.minOrderAmount || 0),
            usage_limit: params.usageLimit ? Number(params.usageLimit) : null,
            expires_at: params.endsAt || null,
            is_active: true,
          })
          .select("id, code, discount_type, discount_value")
          .single();

        if (!couponErr && couponRow) {
          return ok(
            `Created voucher/coupon code **${couponRow.code}** (${couponRow.discount_type}: ${couponRow.discount_value}).`,
            couponRow,
            { type: "coupon", id: couponRow.id, name: couponRow.code }
          );
        }
      }

      const { data: storeRow } = await ctx.client
        .from("stores")
        .select("theme_config")
        .eq("id", ctx.storeId)
        .single();
      const tc = (storeRow?.theme_config as Record<string, any>) || {};
      const list = Array.isArray(tc.discounts_fallback) ? [...tc.discounts_fallback] : [];
      const fallbackItem = {
        id: crypto.randomUUID(),
        store_id: ctx.storeId,
        title: String(params.title || cleanCode || "Store Promotion").trim(),
        code: cleanCode,
        discount_type: params.discountType || "amount_off_order",
        method: params.method || "code",
        value_type: params.valueType || "percentage",
        value: Number(params.value || 0),
        buy_x_get_y_config: buyXGetYConfig,
        is_active: true,
        created_at: new Date().toISOString(),
      };
      list.unshift(fallbackItem);
      const { error: storeErr } = await ctx.client
        .from("stores")
        .update({ theme_config: { ...tc, discounts_fallback: list }, updated_at: new Date().toISOString() })
        .eq("id", ctx.storeId);
      if (storeErr) return fail(`Could not create promotion: ${storeErr.message}`);
      return ok(
        `Created ${fallbackItem.discount_type === "buy_x_get_y" ? "BOGO" : fallbackItem.discount_type} promotion "${fallbackItem.title}"${fallbackItem.code ? ` (Code: ${fallbackItem.code})` : ""}.`,
        fallbackItem,
        { type: "discount", id: fallbackItem.id, name: fallbackItem.title }
      );
    }

    if (cleanCode && (data.discount_type === "amount_off_order" || data.discount_type === "amount_off_product")) {
      try {
        await ctx.client.from("coupons").insert({
          store_id: ctx.storeId,
          code: cleanCode,
          discount_type: data.value_type === "percentage" ? "percentage" : "fixed",
          discount_value: Number(data.value || 0),
          min_order_amount: Number(params.minOrderAmount || 0),
          usage_limit: params.usageLimit ? Number(params.usageLimit) : null,
          expires_at: params.endsAt || null,
          is_active: true,
        });
      } catch {
        // Legacy sync best-effort
      }
    }

    return ok(
      `Created ${data.discount_type === "buy_x_get_y" ? "BOGO" : data.discount_type} promotion "${data.title}"${data.code ? ` (Code: ${data.code})` : " (Automatic)"}.`,
      data,
      { type: "discount", id: data.id, name: data.title }
    );
  },
};

export const couponsListCommand: ZedCommand = {
  id: "coupons.list",
  name: "List Coupons & Vouchers",
  description: "List all active and inactive voucher/coupon codes.",
  category: "discounts",
  aliases: ["list coupons", "show vouchers", "list vouchers"],
  requiredPermissions: ["discounts.view"],
  parameters: [],
  riskLevel: "low",
  handler: async (ctx) => {
    const [couponsRes, discountsRes] = await Promise.all([
      ctx.client.from("coupons").select("*").eq("store_id", ctx.storeId).order("created_at", { ascending: false }),
      ctx.client.from("discounts").select("*").eq("store_id", ctx.storeId).order("created_at", { ascending: false }),
    ]);

    const coupons = couponsRes.data || [];
    const discounts = discountsRes.data || [];
    return ok(
      `Found ${discounts.length} discount campaigns and ${coupons.length} voucher codes.`,
      { discounts, coupons }
    );
  },
};

// ----------------------------------------------------------------------------
// 6. BUNDLES, UPSELLS, REVIEWS, SUPPORT, MARKETING
// ----------------------------------------------------------------------------
export const bundlesListAndCreateCommand: ZedCommand = {
  id: "bundles.create",
  name: "Create Quantity Break / Bundle",
  description: "Create a quantity break / bundle pricing tier for a product.",
  category: "products",
  aliases: ["create bundle", "quantity break"],
  requiredPermissions: ["products.edit"],
  parameters: [
    { name: "productQuery", type: "string", description: "Product name or ID", required: true },
    { name: "minQuantity", type: "number", description: "Minimum quantity (e.g. 2 or 3)", required: true },
    { name: "discountPercent", type: "number", description: "Percent discount on bundle", required: true },
    { name: "label", type: "string", description: "Badge/tier label", required: false },
  ],
  riskLevel: "medium",
  handler: async (ctx, params) => {
    const qStr = String(params.productQuery || "").trim();
    const { data: prods } = await ctx.client
      .from("products")
      .select("id, name")
      .eq("store_id", ctx.storeId)
      .ilike("name", `%${qStr}%`)
      .limit(1);

    if (!prods || prods.length === 0) return fail(`Product "${qStr}" not found.`);
    const prod = prods[0];

    const minQty = Math.max(2, Number(params.minQuantity || 2));
    const discPct = Math.min(90, Math.max(1, Number(params.discountPercent || 10)));
    const badgeLabel = String(params.label || `Buy ${minQty}+ & Save ${discPct}%`);

    const { data, error } = await ctx.client
      .from("quantity_breaks")
      .insert({
        store_id: ctx.storeId,
        product_id: prod.id,
        min_quantity: minQty,
        discount_percentage: discPct,
        badge_label: badgeLabel,
        is_active: true,
      })
      .select("*")
      .single();

    if (!error && data) {
      return ok(`Created bundle tier on "${prod.name}": ${badgeLabel}.`, data);
    }

    const { data: storeRow } = await ctx.client
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();
    const tc = (storeRow?.theme_config as Record<string, any>) || {};
    const breaks = Array.isArray(tc.quantity_breaks) ? [...tc.quantity_breaks] : [];
    const newBreak = {
      id: crypto.randomUUID(),
      store_id: ctx.storeId,
      product_id: prod.id,
      min_quantity: minQty,
      discount_percentage: discPct,
      badge_label: badgeLabel,
      is_active: true,
      created_at: new Date().toISOString(),
    };
    breaks.push(newBreak);
    await ctx.client
      .from("stores")
      .update({ theme_config: { ...tc, quantity_breaks: breaks }, updated_at: new Date().toISOString() })
      .eq("id", ctx.storeId);

    return ok(`Created bundle tier on "${prod.name}": ${badgeLabel}.`, newBreak);
  },
};

export const upsellsCreateCommand: ZedCommand = {
  id: "upsells.create",
  name: "Create Upsell Offer",
  description: "Link a trigger product to a recommended upsell product with optional discount.",
  category: "products",
  aliases: ["create upsell", "add upsell"],
  requiredPermissions: ["products.edit"],
  parameters: [
    { name: "triggerProductQuery", type: "string", description: "Trigger product name", required: true },
    { name: "upsellProductQuery", type: "string", description: "Recommended upsell product name", required: true },
    { name: "discountPercent", type: "number", description: "Discount percent on upsell (default 10)", required: false },
  ],
  riskLevel: "medium",
  handler: async (ctx, params) => {
    const [tRes, uRes] = await Promise.all([
      ctx.client.from("products").select("id, name").eq("store_id", ctx.storeId).ilike("name", `%${params.triggerProductQuery}%`).limit(1),
      ctx.client.from("products").select("id, name").eq("store_id", ctx.storeId).ilike("name", `%${params.upsellProductQuery}%`).limit(1),
    ]);
    const t = tRes.data?.[0];
    const u = uRes.data?.[0];
    if (!t || !u) return fail("Could not locate both trigger product and upsell product.");

    const discVal = Number(params.discountPercent || 10);
    const title = `Pair ${t.name} + ${u.name}`;

    const { data, error } = await ctx.client
      .from("upsell_offers")
      .insert({
        store_id: ctx.storeId,
        title,
        offer_type: "cart_upsell",
        trigger_product_id: t.id,
        offer_product_id: u.id,
        discount_type: "percentage",
        discount_value: discVal,
        is_active: true,
      })
      .select("*")
      .single();

    if (!error && data) {
      return ok(`Created upsell: When buying "${t.name}", recommend "${u.name}" at ${discVal}% off.`, data);
    }

    const { data: storeRow } = await ctx.client
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();
    const tc = (storeRow?.theme_config as Record<string, any>) || {};
    const offers = Array.isArray(tc.upsell_offers) ? [...tc.upsell_offers] : [];
    const newOffer = {
      id: crypto.randomUUID(),
      store_id: ctx.storeId,
      title,
      offer_type: "cart_upsell",
      trigger_product_id: t.id,
      offer_product_id: u.id,
      discount_type: "percentage",
      discount_value: discVal,
      is_active: true,
      created_at: new Date().toISOString(),
    };
    offers.push(newOffer);
    await ctx.client
      .from("stores")
      .update({ theme_config: { ...tc, upsell_offers: offers }, updated_at: new Date().toISOString() })
      .eq("id", ctx.storeId);

    return ok(`Created upsell: When buying "${t.name}", recommend "${u.name}" at ${discVal}% off.`, newOffer);
  },
};

export const reviewsListAndModerateCommand: ZedCommand = {
  id: "reviews.moderate",
  name: "List or Moderate Reviews",
  description: "List store/product reviews or approve/reject/reply to a review.",
  category: "customers",
  aliases: ["list reviews", "approve review", "reject review", "moderate reviews"],
  requiredPermissions: ["customers.view"],
  parameters: [
    { name: "action", type: "enum", enumValues: ["list", "published", "rejected"], description: "List or set status", required: true },
    { name: "reviewId", type: "string", description: "Review ID when moderating", required: false },
    { name: "replyText", type: "string", description: "Optional merchant reply text", required: false },
  ],
  riskLevel: "low",
  handler: async (ctx, params) => {
    if (params.action === "list") {
      const { data, error } = await ctx.client
        .from("store_reviews")
        .select("*")
        .eq("store_id", ctx.storeId)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) return fail(`Could not list reviews: ${error.message}`);
      return ok(`Found ${data?.length || 0} reviews.`, data || []);
    }

    if (!params.reviewId) return fail("reviewId is required to moderate a review.");
    const patch: Record<string, any> = { status: params.action, updated_at: new Date().toISOString() };
    if (params.replyText) patch.merchant_reply = String(params.replyText);

    const { error } = await ctx.client
      .from("store_reviews")
      .update(patch)
      .eq("id", params.reviewId)
      .eq("store_id", ctx.storeId);

    if (error) {
      const { data: storeRow } = await ctx.client
        .from("stores")
        .select("theme_config")
        .eq("id", ctx.storeId)
        .single();
      const tc = (storeRow?.theme_config as Record<string, any>) || {};
      const modMap = { ...(tc.review_moderation || {}) };
      modMap[params.reviewId] = {
        ...(modMap[params.reviewId] || {}),
        status: params.action,
        ...(params.replyText ? { merchant_reply: String(params.replyText) } : {}),
        updated_at: new Date().toISOString(),
      };
      await ctx.client
        .from("stores")
        .update({ theme_config: { ...tc, review_moderation: modMap }, updated_at: new Date().toISOString() })
        .eq("id", ctx.storeId);
    }
    return ok(`Review ${params.reviewId} updated to ${params.action}.`);
  },
};

export const supportTicketsCommand: ZedCommand = {
  id: "support.manage",
  name: "List or Update Support Tickets",
  description: "List customer support inquiries or update ticket status/notes.",
  category: "customers",
  aliases: ["support tickets", "list tickets", "resolve ticket"],
  requiredPermissions: ["customers.view"],
  parameters: [
    { name: "action", type: "enum", enumValues: ["list", "resolve", "in_progress", "close"], description: "Action", required: true },
    { name: "ticketId", type: "string", description: "Ticket UUID", required: false },
    { name: "notes", type: "string", description: "Resolution notes", required: false },
  ],
  riskLevel: "low",
  handler: async (ctx, params) => {
    if (params.action === "list") {
      const { data, error } = await ctx.client
        .from("support_tickets")
        .select("*")
        .eq("store_id", ctx.storeId)
        .order("created_at", { ascending: false })
        .limit(20);
      if (!error) {
        return ok(`Loaded ${data?.length || 0} support tickets.`, data || []);
      }
      const { data: storeRow } = await ctx.client
        .from("stores")
        .select("theme_config")
        .eq("id", ctx.storeId)
        .maybeSingle();
      const tickets = Array.isArray((storeRow?.theme_config as any)?.support_tickets)
        ? (storeRow?.theme_config as any).support_tickets
        : [];
      return ok(`Loaded ${tickets.length} support tickets.`, tickets);
    }

    if (!params.ticketId) return fail("ticketId is required.");
    const statusMap: Record<string, string> = {
      resolve: "resolved",
      in_progress: "in_progress",
      close: "closed",
    };
    const nextStatus = statusMap[params.action] || "resolved";
    const { error } = await ctx.client
      .from("support_tickets")
      .update({
        status: nextStatus,
        merchant_notes: params.notes || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", params.ticketId)
      .eq("store_id", ctx.storeId);

    if (error) {
      const { data: storeRow } = await ctx.client
        .from("stores")
        .select("theme_config")
        .eq("id", ctx.storeId)
        .single();
      const tc = (storeRow?.theme_config as Record<string, any>) || {};
      const tickets = Array.isArray(tc.support_tickets) ? [...tc.support_tickets] : [];
      const updated = tickets.map((t: any) =>
        t.id === params.ticketId
          ? { ...t, status: nextStatus, merchant_notes: params.notes || t.merchant_notes, updated_at: new Date().toISOString() }
          : t
      );
      await ctx.client
        .from("stores")
        .update({ theme_config: { ...tc, support_tickets: updated }, updated_at: new Date().toISOString() })
        .eq("id", ctx.storeId);
    }
    return ok(`Ticket ${params.ticketId} marked as ${nextStatus}.`);
  },
};

// ----------------------------------------------------------------------------
// 7. STORE SETTINGS UPDATE
// ----------------------------------------------------------------------------
export const settingsUpdateGeneralCommand: ZedCommand = {
  id: "settings.update_general",
  name: "Update Store General Settings",
  description: "Update store name, currency, phone/WhatsApp, contact email, timezone, slogan, or brand color.",
  category: "settings",
  aliases: ["update store settings", "change currency", "change store name"],
  requiredPermissions: ["settings.edit"],
  parameters: [
    { name: "storeName", type: "string", description: "Store name", required: false },
    { name: "currency", type: "string", description: "Currency code e.g. PKR, USD, EUR", required: false },
    { name: "phone", type: "string", description: "Contact / WhatsApp number", required: false },
    { name: "contactEmail", type: "string", description: "Contact email", required: false },
    { name: "slogan", type: "string", description: "Store slogan", required: false },
    { name: "primaryColor", type: "string", description: "Primary brand hex color", required: false },
  ],
  riskLevel: "medium",
  handler: async (ctx, params) => {
    const { data: storeRow } = await ctx.client
      .from("stores")
      .select("name, theme_config, contact_number, whatsapp_number")
      .eq("id", ctx.storeId)
      .single();

    const tc = (storeRow?.theme_config as Record<string, any>) || {};
    const gs = { ...(tc.general_settings || {}) };
    const brand = { ...(gs.brand_assets || {}) };

    if (params.currency) gs.currency = String(params.currency).toUpperCase();
    if (params.contactEmail) gs.contact_email = String(params.contactEmail);
    if (params.phone) gs.phone_number = String(params.phone);
    if (params.slogan) brand.slogan = String(params.slogan);
    if (params.primaryColor) brand.colors = { ...(brand.colors || {}), primary: String(params.primaryColor) };
    gs.brand_assets = brand;

    const updatePayload: Record<string, any> = {
      theme_config: { ...tc, general_settings: gs },
      updated_at: new Date().toISOString(),
    };
    if (params.storeName) updatePayload.name = String(params.storeName).trim();
    if (params.phone) {
      updatePayload.contact_number = String(params.phone);
      updatePayload.whatsapp_number = String(params.phone);
    }

    const { error } = await ctx.client.from("stores").update(updatePayload).eq("id", ctx.storeId);
    if (error) return fail(`Could not update store settings: ${error.message}`);
    return ok("Updated general store settings.", updatePayload);
  },
};

// ----------------------------------------------------------------------------
// 8. PAGE BUILDER & STORE-ISOLATED EXTERNAL LIBRARIES
// ----------------------------------------------------------------------------
export const builderListPagesCommand: ZedCommand = {
  id: "builder.list_pages",
  name: "List Storefront Builder Pages",
  description: "List all pages in the Axes Page Builder for this store with slugs and publish status.",
  category: "system",
  aliases: ["list pages", "show builder pages"],
  requiredPermissions: ["settings.view"],
  parameters: [],
  riskLevel: "low",
  handler: async (ctx) => {
    const res = await listStoreBuilderPages(ctx.client, ctx.storeId);
    return ok(
      `Found ${res.pages.length} builder pages in ${ctx.storeName}.`,
      res.pages
    );
  },
};

export const builderGetPageCommand: ZedCommand = {
  id: "builder.get_page",
  name: "Inspect Builder Page",
  description: "Read the HTML and CSS of a specific builder page by slug (e.g. home, shop, about).",
  category: "system",
  aliases: ["get page", "read page"],
  requiredPermissions: ["settings.view"],
  parameters: [{ name: "slug", type: "string", description: "Page slug (default home)", required: true }],
  riskLevel: "low",
  handler: async (ctx, params) => {
    const slug = slugify(String(params.slug || "home")) || "home";
    const res = await getGrapesPageForEditor(ctx.client, ctx.storeId, slug);
    if (res.error) return fail(res.error);
    return ok(`Loaded page "${res.page.pageName}" (/${slug}).`, {
      pageSlug: res.page.pageSlug,
      pageName: res.page.pageName,
      isPublished: res.page.isPublished,
      htmlLength: res.page.html.length,
      htmlSnippet: res.page.html.slice(0, 6000),
      cssSnippet: res.page.css.slice(0, 3000),
    });
  },
};

export const builderSavePageCommand: ZedCommand = {
  id: "builder.save_or_publish_page",
  name: "Create, Update, or Publish Storefront Page",
  description:
    "Create or update any storefront page (HTML + CSS + optional per-store external libraries like Three.js/GSAP) and optionally publish it live.",
  category: "system",
  aliases: ["save page", "create page", "publish page", "update page"],
  requiredPermissions: ["settings.edit"],
  parameters: [
    { name: "slug", type: "string", description: "Page slug (e.g. home, about, 3d-showroom, contact)", required: true },
    { name: "title", type: "string", description: "Human page title", required: true },
    { name: "html", type: "string", description: "Complete HTML body markup (supports Tailwind, SVG, canvas, 3D containers)", required: true },
    { name: "css", type: "string", description: "Custom CSS rules and @keyframes", required: false },
    { name: "publish", type: "boolean", description: "Publish live immediately (default true)", required: false },
    {
      name: "externalLibraries",
      type: "string",
      description: "Optional JSON array of CDN/ESM script or stylesheet URLs strictly scoped to this store",
      required: false,
    },
  ],
  riskLevel: "medium",
  handler: async (ctx, params) => {
    const slug = slugify(String(params.slug || "home")) || "home";
    const title = String(params.title || slug).trim();
    const html = String(params.html || "");
    const css = String(params.css || "");
    const shouldPublish = params.publish !== false;

    if (!html.trim()) return fail("HTML content cannot be empty.");

    // Store-isolated external library registration if supplied
    if (params.externalLibraries) {
      let libs: string[] = [];
      try {
        const parsed =
          typeof params.externalLibraries === "string"
            ? JSON.parse(params.externalLibraries)
            : params.externalLibraries;
        if (Array.isArray(parsed)) libs = parsed.map(String).filter(Boolean);
      } catch {
        libs = String(params.externalLibraries)
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
      }

      if (libs.length > 0) {
        const { data: storeRow } = await ctx.client
          .from("stores")
          .select("theme_config")
          .eq("id", ctx.storeId)
          .single();
        const tc = (storeRow?.theme_config as Record<string, any>) || {};
        const existingLibs: string[] = Array.isArray(tc.axes_store_libraries)
          ? tc.axes_store_libraries
          : [];
        const merged = Array.from(new Set([...existingLibs, ...libs])).slice(0, 25);
        await ctx.client
          .from("stores")
          .update({
            theme_config: { ...tc, axes_store_libraries: merged },
            updated_at: new Date().toISOString(),
          })
          .eq("id", ctx.storeId);
      }
    }

    const projectData = {
      pages: [{ component: html }],
      styles: [],
    };

    const payload = {
      storeId: ctx.storeId,
      userId: ctx.userId,
      slug,
      title,
      projectData,
      html,
      css,
    };

    const result = shouldPublish
      ? await publishGrapesPage(ctx.client, payload)
      : await saveGrapesPageDraft(ctx.client, payload);

    if (!result.ok) {
      return fail(`Failed to ${shouldPublish ? "publish" : "save"} page: ${result.error}`);
    }

    const liveUrl = slug === "home" ? `/s/${ctx.storeSlug}` : `/s/${ctx.storeSlug}/pages/${slug}`;
    return ok(
      `${shouldPublish ? "Published" : "Saved draft for"} page **${title}** (\`${liveUrl}\`).`,
      { pageId: result.pageId, slug, title, isPublished: shouldPublish, liveUrl, html, css },
      { type: "builder_page", id: result.pageId, name: title }
    );
  },
};

export const productsBulkCreateCommand: ZedCommand = {
  id: "products.bulk_create",
  name: "Bulk Create Products",
  description:
    "Atomically create multiple products in one single database operation. Accepts JSON array: [{ name, price, stock?, categoryId?, description? }].",
  category: "products",
  aliases: ["bulk add products", "bulk create products", "create multiple products"],
  requiredPermissions: ["products.edit"],
  parameters: [
    {
      name: "items",
      type: "string",
      description: "JSON array of products to create: [{ name, price, stock?, categoryId?, description? }]",
      required: true,
    },
  ],
  riskLevel: "medium",
  handler: async (ctx, params) => {
    let items: Array<{
      name: string;
      price: number;
      stock?: number;
      categoryId?: string;
      description?: string;
    }> = [];

    try {
      items = typeof params.items === "string" ? JSON.parse(params.items) : params.items;
      if (!Array.isArray(items) || items.length === 0) {
        return fail("Items must be a non-empty array of products.");
      }
    } catch {
      return fail("Failed to parse items JSON array.");
    }

    const nowIso = new Date().toISOString();
    const rows = items.map((item, idx) => {
      const baseSlug = slugify(String(item.name || `product-${idx + 1}`));
      return {
        store_id: ctx.storeId,
        name: String(item.name).trim(),
        slug: `${baseSlug}-${Date.now().toString(36).slice(-4)}-${idx}`,
        price: Math.max(0, Number(item.price) || 0),
        stock_quantity: Math.max(0, Number(item.stock ?? 25)),
        category_id: item.categoryId || null,
        description: item.description ? String(item.description).trim() : null,
        status: "active",
        created_at: nowIso,
        updated_at: nowIso,
      };
    });

    const { data: inserted, error } = await ctx.client
      .from("products")
      .insert(rows)
      .select("id, name, slug, price, stock_quantity");

    if (error || !inserted) {
      return fail(error?.message || "Failed to bulk create products.");
    }

    const compactTable = toCompactTable(inserted, ["id", "name", "price", "stock_quantity"]);
    return ok(
      `Created ${inserted.length} products in catalog for ${ctx.storeName}.`,
      { count: inserted.length, products: inserted, previewTable: compactTable }
    );
  },
};

// ----------------------------------------------------------------------------
// 9. BATCH PLAN DSL EXECUTOR (Single-turn multi-step atomic workflow)
// ----------------------------------------------------------------------------
export const executeBatchPlanCommand: ZedCommand = {
  id: "system.execute_batch_plan",
  name: "Execute Batch Plan (Single Turn)",
  description:
    "Execute an entire multi-step store creation or bulk mutation workflow in 1 single turn. Accepts a plan array of steps with $ref variable chaining ($refKey.id).",
  category: "system",
  aliases: ["execute plan", "batch plan", "run batch"],
  requiredPermissions: ["settings.edit"],
  parameters: [
    {
      name: "plan",
      type: "string",
      description:
        "JSON array of steps: [{ op: string, ref?: string, args: Record<string, any> }]. Example op: 'categories.create', 'products.bulk_create', 'builder.save_or_publish_page'.",
      required: true,
    },
  ],
  riskLevel: "medium",
  handler: async (ctx, params) => {
    let steps: BatchStep[] = [];
    try {
      steps = typeof params.plan === "string" ? JSON.parse(params.plan) : params.plan;
      if (!Array.isArray(steps) || steps.length === 0) {
        return fail("Plan must be a non-empty array of step objects.");
      }
    } catch {
      return fail("Failed to parse plan JSON array.");
    }

    const batchRes = await executeBatchPlan(steps, ctx);
    if (!batchRes.ok) {
      return fail(
        `Batch plan halted at step ${batchRes.executedCount + 1}/${batchRes.totalSteps}: ${batchRes.error}`,
        batchRes.error
      );
    }

    return ok(batchRes.receipt, {
      executedCount: batchRes.executedCount,
      logs: batchRes.logs,
      context: batchRes.context,
    });
  },
};

export const EXTENDED_AXES_COMMANDS: ZedCommand[] = [
  storeOverviewSnapshotCommand,
  productCreateCommand,
  productsBulkCreateCommand,
  productUpdateCommand,
  productDeleteCommand,
  categoryDeleteCommand,
  customersCountAndListCommand,
  loyaltyAdjustPointsCommand,
  discountCreateAdvancedCommand,
  couponsListCommand,
  bundlesListAndCreateCommand,
  upsellsCreateCommand,
  reviewsListAndModerateCommand,
  supportTicketsCommand,
  settingsUpdateGeneralCommand,
  builderListPagesCommand,
  builderGetPageCommand,
  builderSavePageCommand,
  executeBatchPlanCommand,
];
