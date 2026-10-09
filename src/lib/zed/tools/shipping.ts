import type { ZedCommand } from "../types";
import { revalidatePath } from "next/cache";

export const shippingGetCommand: ZedCommand = {
  id: "shipping.get",
  name: "View Shipping Settings",
  description: "View current doorstep delivery rates and free shipping threshold.",
  category: "settings",
  aliases: ["show shipping", "shipping rates", "delivery fee", "free shipping threshold"],
  requiredPermissions: ["settings.view"],
  parameters: [],
  riskLevel: "low",
  handler: async (ctx) => {
    const { data: store } = await ctx.client
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const config = (store?.theme_config as any)?.shipping || {
      deliveryFee: 200,
      freeShippingEnabled: false,
      freeShippingThreshold: null,
    };

    const thresholdText = config.freeShippingEnabled && config.freeShippingThreshold
      ? `Free on orders above Rs. ${Number(config.freeShippingThreshold).toLocaleString()}`
      : "Free shipping disabled";

    return {
      success: true,
      data: config,
      message:
        `🚚 **Storefront Delivery Settings**\n` +
        `• Standard Delivery Fee: **Rs. ${Number(config.deliveryFee || 0).toLocaleString()}**\n` +
        `• Free Shipping: **${thresholdText}**\n` +
        `• Estimated Transit: ${config.estimatedDays || "2-4 business days"}`,
    };
  },
};

export const shippingUpdateCommand: ZedCommand = {
  id: "shipping.update",
  name: "Update Shipping Rates",
  description: "Configure delivery charges or set free shipping thresholds.",
  category: "settings",
  aliases: [
    "set delivery fee",
    "enable free shipping",
    "change shipping rate",
    "free shipping above",
  ],
  requiredPermissions: ["settings.manage_receipt_settings"],
  parameters: [
    {
      name: "deliveryFee",
      type: "number",
      description: "Standard delivery fee in PKR",
      required: false,
    },
    {
      name: "freeShippingThreshold",
      type: "number",
      description: "Minimum order amount for free delivery in PKR",
      required: false,
    },
    {
      name: "freeShippingEnabled",
      type: "boolean",
      description: "Enable or disable free shipping threshold",
      required: false,
    },
  ],
  riskLevel: "medium",
  requiresConfirmation: false,
  handler: async (ctx, params) => {
    const { data: store } = await ctx.client
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const currentTheme = (store?.theme_config as any) || {};
    const currentShipping = currentTheme.shipping || {
      deliveryFee: 200,
      freeShippingEnabled: false,
      freeShippingThreshold: null,
    };

    const updatedShipping = {
      ...currentShipping,
      ...(params.deliveryFee !== undefined && { deliveryFee: Number(params.deliveryFee) }),
      ...(params.freeShippingThreshold !== undefined && {
        freeShippingThreshold: Number(params.freeShippingThreshold),
        freeShippingEnabled: true,
      }),
      ...(params.freeShippingEnabled !== undefined && { freeShippingEnabled: params.freeShippingEnabled }),
    };

    const updatedTheme = {
      ...currentTheme,
      shipping: updatedShipping,
    };

    const { error } = await ctx.client
      .from("stores")
      .update({ theme_config: updatedTheme })
      .eq("id", ctx.storeId);

    if (error) {
      return { success: false, message: `Failed to update shipping: ${error.message}` };
    }

    revalidatePath("/dashboard/settings");

    const feeDesc = updatedShipping.deliveryFee ? `Delivery fee: Rs. ${updatedShipping.deliveryFee}. ` : "";
    const freeDesc = updatedShipping.freeShippingEnabled && updatedShipping.freeShippingThreshold
      ? `Free shipping active for orders over Rs. ${updatedShipping.freeShippingThreshold.toLocaleString()}.`
      : "";

    return {
      success: true,
      message: `Shipping configuration updated! ${feeDesc}${freeDesc}`,
    };
  },
};
