import type { ZedCommand, ZedToolResult } from "../types";
import { ZedEntityResolver } from "../entity-resolver";
import { adjustProductStockAtomic } from "@/lib/inventory";
import { revalidatePath } from "next/cache";

export const productSearchCommand: ZedCommand = {
  id: "products.search",
  name: "Search Products",
  description: "Search and filter store products by name, tag, SKU, or status.",
  category: "products",
  aliases: [
    "find product",
    "search products",
    "list products",
    "show products",
    "get products",
    "find products",
  ],
  requiredPermissions: ["products.view"],
  parameters: [
    {
      name: "query",
      type: "string",
      description: "Keyword, product name, or SKU",
      required: false,
    },
    {
      name: "status",
      type: "enum",
      description: "Filter by status: active, draft, archived",
      required: false,
      enumValues: ["active", "draft", "archived"],
    },
    {
      name: "limit",
      type: "number",
      description: "Number of products to return",
      required: false,
      defaultValue: 5,
    },
  ],
  riskLevel: "low",
  handler: async (ctx, params) => {
    let query = ctx.client
      .from("products")
      .select("id, name, slug, price, sale_price, stock_quantity, status, sku")
      .eq("store_id", ctx.storeId)
      .order("created_at", { ascending: false });

    if (params.query) {
      query = query.or(
        `name.ilike.%${params.query}%,sku.ilike.%${params.query}%`
      );
    }

    if (params.status) {
      query = query.eq("status", params.status);
    }

    const limit = Math.min(params.limit || 5, 20);
    const { data: products, error } = await query.limit(limit);

    if (error) {
      return { success: false, message: "Failed to search products", error: error.message };
    }

    if (!products || products.length === 0) {
      return {
        success: true,
        data: [],
        message: params.query
          ? `No products found matching "${params.query}".`
          : "No products currently found in the catalog.",
      };
    }

    const lines = products.map(
      (p) =>
        `• **${p.name}** — Rs. ${p.price.toLocaleString()} (${p.stock_quantity} in stock, ${p.status})`
    );

    return {
      success: true,
      data: products,
      message: `Found ${products.length} product${products.length > 1 ? "s" : ""}:\n${lines.join("\n")}`,
    };
  },
};

export const productGetCommand: ZedCommand = {
  id: "products.get",
  name: "Get Product Details",
  description: "View full details, inventory, and pricing for a specific product.",
  category: "products",
  aliases: ["show product", "product details", "view product", "open product"],
  requiredPermissions: ["products.view"],
  parameters: [
    {
      name: "identifier",
      type: "string",
      description: "Product name, SKU, or ID",
      required: true,
    },
  ],
  riskLevel: "low",
  handler: async (ctx, params) => {
    const resolver = new ZedEntityResolver(ctx.client, ctx.storeId);
    const resolved = await resolver.resolveProduct(params.identifier);

    if (resolved.status === "not_found") {
      return { success: false, message: `Could not find product matching "${params.identifier}".` };
    }

    if (resolved.status === "ambiguous") {
      return {
        success: false,
        message: `Multiple products matched "${params.identifier}". Please specify which one.`,
        data: resolved.ambiguous,
      };
    }

    const { data: product } = await ctx.client
      .from("products")
      .select("*, product_variants(*)")
      .eq("store_id", ctx.storeId)
      .eq("id", resolved.entity.id)
      .single();

    if (!product) {
      return { success: false, message: "Product record could not be retrieved." };
    }

    const variants = product.product_variants || [];
    const variantInfo =
      variants.length > 0
        ? `\n**Variants (${variants.length}):** ` +
          variants.map((v: any) => `${v.name} (${v.stock_quantity} units)`).join(", ")
        : "";

    return {
      success: true,
      data: product,
      affectedEntity: { type: "product", id: product.id, name: product.name },
      message:
        `**${product.name}**\n` +
        `• Price: Rs. ${Number(product.price).toLocaleString()} ${product.sale_price ? `(Sale: Rs. ${Number(product.sale_price).toLocaleString()})` : ""}\n` +
        `• Total Stock: ${product.stock_quantity} units\n` +
        `• Status: ${product.status.toUpperCase()}\n` +
        `• SKU: ${product.sku || "None"}` +
        variantInfo,
    };
  },
};

export const inventoryStatusCommand: ZedCommand = {
  id: "inventory.status",
  name: "Check Inventory Stock",
  description: "List low-stock, out-of-stock items or overall inventory valuation.",
  category: "inventory",
  aliases: [
    "check stock",
    "low stock",
    "show inventory",
    "stock status",
    "out of stock",
    "inventory overview",
  ],
  requiredPermissions: ["inventory.view"],
  parameters: [
    {
      name: "threshold",
      type: "number",
      description: "Low stock threshold limit (default: 5 units)",
      required: false,
      defaultValue: 5,
    },
  ],
  riskLevel: "low",
  handler: async (ctx, params) => {
    const threshold = params.threshold || 5;

    const { data: products } = await ctx.client
      .from("products")
      .select("id, name, stock_quantity, price, status")
      .eq("store_id", ctx.storeId)
      .eq("stock_tracking_enabled", true)
      .lte("stock_quantity", threshold)
      .order("stock_quantity", { ascending: true })
      .limit(10);

    const { count: outOfStockCount } = await ctx.client
      .from("products")
      .select("*", { count: "exact", head: true })
      .eq("store_id", ctx.storeId)
      .eq("stock_tracking_enabled", true)
      .eq("stock_quantity", 0);

    if (!products || products.length === 0) {
      return {
        success: true,
        data: { lowStock: [], outOfStockCount: outOfStockCount || 0 },
        message: `Inventory is healthy! No products currently have stock below ${threshold} units.`,
      };
    }

    const items = products.map((p) => {
      const tag = p.stock_quantity === 0 ? "⚠️ OUT OF STOCK" : `${p.stock_quantity} remaining`;
      return `• **${p.name}** — ${tag}`;
    });

    return {
      success: true,
      data: { products, outOfStockCount },
      message:
        `Found ${products.length} item${products.length > 1 ? "s" : ""} at or below ${threshold} units (${outOfStockCount || 0} out of stock):\n` +
        items.join("\n"),
    };
  },
};

export const productToggleStatusCommand: ZedCommand = {
  id: "products.toggle_status",
  name: "Change Product Status",
  description: "Publish or set a product to draft mode.",
  category: "products",
  aliases: [
    "publish product",
    "unpublish product",
    "set product draft",
    "set product active",
    "hide product",
  ],
  requiredPermissions: ["products.manage"],
  parameters: [
    {
      name: "identifier",
      type: "string",
      description: "Product name or ID",
      required: true,
    },
    {
      name: "status",
      type: "enum",
      description: "Target status: active or draft",
      required: true,
      enumValues: ["active", "draft", "archived"],
    },
  ],
  riskLevel: "medium",
  requiresConfirmation: false,
  handler: async (ctx, params) => {
    const resolver = new ZedEntityResolver(ctx.client, ctx.storeId);
    const resolved = await resolver.resolveProduct(params.identifier);

    if (resolved.status === "not_found") {
      return { success: false, message: `Could not find product "${params.identifier}".` };
    }
    if (resolved.status === "ambiguous") {
      return {
        success: false,
        message: `Multiple products found matching "${params.identifier}". Please pick one.`,
        data: resolved.ambiguous,
      };
    }

    const { error } = await ctx.client
      .from("products")
      .update({ status: params.status })
      .eq("store_id", ctx.storeId)
      .eq("id", resolved.entity.id);

    if (error) {
      return { success: false, message: "Failed to update product status.", error: error.message };
    }

    revalidatePath("/dashboard/products");

    return {
      success: true,
      affectedEntity: { type: "product", id: resolved.entity.id, name: resolved.entity.name },
      message: `Product **${resolved.entity.name}** has been marked as **${params.status.toUpperCase()}**.`,
    };
  },
};

export const productUpdateStockCommand: ZedCommand = {
  id: "products.update_stock",
  name: "Adjust Product Stock",
  description: "Atomically increase, decrease, or set inventory units for a product.",
  category: "inventory",
  aliases: [
    "adjust stock",
    "update stock",
    "add stock",
    "remove stock",
    "set stock",
    "increase stock",
    "decrease stock",
  ],
  requiredPermissions: ["inventory.manage"],
  parameters: [
    {
      name: "identifier",
      type: "string",
      description: "Product name or ID",
      required: true,
    },
    {
      name: "quantityDelta",
      type: "number",
      description: "Units to add (+) or subtract (-)",
      required: true,
    },
  ],
  riskLevel: "medium",
  requiresConfirmation: (params) => Math.abs(params.quantityDelta) >= 50,
  getConfirmationPrompt: (params) =>
    `Are you sure you want to adjust stock by ${params.quantityDelta > 0 ? `+${params.quantityDelta}` : params.quantityDelta} units?`,
  handler: async (ctx, params) => {
    const resolver = new ZedEntityResolver(ctx.client, ctx.storeId);
    const resolved = await resolver.resolveProduct(params.identifier);

    if (resolved.status === "not_found") {
      return { success: false, message: `Could not find product "${params.identifier}".` };
    }
    if (resolved.status === "ambiguous") {
      return {
        success: false,
        message: `Multiple products found matching "${params.identifier}". Please pick one.`,
        data: resolved.ambiguous,
      };
    }

    const result = await adjustProductStockAtomic(ctx.client, resolved.entity.id, params.quantityDelta);

    if (!result.success) {
      return { success: false, message: `Stock update failed: ${result.error}` };
    }

    revalidatePath("/dashboard/products");
    revalidatePath("/dashboard/inventory");

    return {
      success: true,
      affectedEntity: { type: "product", id: resolved.entity.id, name: resolved.entity.name },
      message: `Stock for **${resolved.entity.name}** adjusted by ${params.quantityDelta > 0 ? `+${params.quantityDelta}` : params.quantityDelta}. New total: **${result.newStock ?? "Updated"} units**.`,
    };
  },
};
