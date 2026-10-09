import type { ZedCommand } from "../types";
import { revalidatePath } from "next/cache";

export const bulkStatusUpdateCommand: ZedCommand = {
  id: "bulk.update_status",
  name: "Bulk Update Product Status",
  description: "Publish or draft multiple products at once (e.g. all out of stock products, or all products in a category).",
  category: "products",
  aliases: [
    "bulk publish",
    "bulk unpublish",
    "draft all out of stock",
    "bulk draft products",
    "publish all products",
  ],
  requiredPermissions: ["products.edit"],
  parameters: [
    {
      name: "status",
      type: "enum",
      description: "active or draft",
      required: true,
      enumValues: ["active", "draft"],
    },
    {
      name: "condition",
      type: "enum",
      description: "out_of_stock or all",
      required: false,
      defaultValue: "out_of_stock",
      enumValues: ["out_of_stock", "all"],
    },
  ],
  riskLevel: "high",
  requiresConfirmation: true,
  getConfirmationPrompt: (params) =>
    `Are you sure you want to set status to ${String(params.status).toUpperCase()} for ${params.condition === "out_of_stock" ? "all out-of-stock" : "ALL"} products? This operation affects multiple live catalog listings.`,
  handler: async (ctx, params) => {
    const targetStatus = params.status === "active" ? "active" : "draft";
    let query = ctx.client
      .from("products")
      .select("id, name, stock, status")
      .eq("store_id", ctx.storeId);

    if (params.condition === "out_of_stock") {
      query = query.lte("stock", 0);
    }

    const { data: matched, error: findError } = await query;
    if (findError) {
      return { success: false, message: `Failed to find matching products: ${findError.message}`, error: findError.message };
    }

    if (!matched || matched.length === 0) {
      return {
        success: true,
        data: [],
        message: `No products matched condition "${params.condition || "out_of_stock"}". No updates were made.`,
      };
    }

    const ids = matched.map((p) => p.id);
    const { error: updateError } = await ctx.client
      .from("products")
      .update({ status: targetStatus, updated_at: new Date().toISOString() })
      .in("id", ids)
      .eq("store_id", ctx.storeId);

    if (updateError) {
      return { success: false, message: `Bulk update failed: ${updateError.message}`, error: updateError.message };
    }

    revalidatePath("/dashboard/products");

    return {
      success: true,
      data: { updatedCount: ids.length, status: targetStatus },
      message: `✅ Successfully updated **${ids.length} product${ids.length > 1 ? "s" : ""}** to status **${targetStatus.toUpperCase()}**.`,
    };
  },
};

export const bulkPriceUpdateCommand: ZedCommand = {
  id: "bulk.update_prices",
  name: "Bulk Adjust Product Prices",
  description: "Adjust prices for products across the catalog by a percentage or fixed amount.",
  category: "products",
  aliases: [
    "bulk price change",
    "adjust all prices",
    "increase prices",
    "decrease prices",
    "bulk discount prices",
  ],
  requiredPermissions: ["products.edit"],
  parameters: [
    {
      name: "percentage",
      type: "number",
      description: "Percentage adjustment (e.g. 10 for +10%, -5 for -5%)",
      required: true,
    },
  ],
  riskLevel: "high",
  requiresConfirmation: true,
  getConfirmationPrompt: (params) =>
    `Are you sure you want to adjust prices by ${params.percentage > 0 ? "+" : ""}${params.percentage}% across the catalog? This is an irreversible price mutation.`,
  handler: async (ctx, params) => {
    const pct = parseFloat(params.percentage);
    if (isNaN(pct) || pct === 0) {
      return { success: false, message: "Valid non-zero percentage required." };
    }

    const multiplier = 1 + pct / 100;

    const { data: products, error: findError } = await ctx.client
      .from("products")
      .select("id, name, price")
      .eq("store_id", ctx.storeId);

    if (findError) {
      return { success: false, message: `Failed to fetch products: ${findError.message}`, error: findError.message };
    }

    if (!products || products.length === 0) {
      return { success: true, data: [], message: "No products found in the catalog to update." };
    }

    let updatedCount = 0;
    for (const p of products) {
      const currentPrice = Number(p.price);
      const newPrice = Math.max(1, Math.round(currentPrice * multiplier));
      const { error } = await ctx.client
        .from("products")
        .update({ price: newPrice, updated_at: new Date().toISOString() })
        .eq("id", p.id)
        .eq("store_id", ctx.storeId);

      if (!error) updatedCount++;
    }

    revalidatePath("/dashboard/products");

    return {
      success: true,
      data: { updatedCount, percentage: pct },
      message: `✅ Adjusted prices by **${pct > 0 ? "+" : ""}${pct}%** across **${updatedCount} products**.`,
    };
  },
};
