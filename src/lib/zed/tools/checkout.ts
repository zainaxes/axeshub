import type { ZedCommand } from "../types";
import { getCheckoutConfiguration, updateCheckoutConfiguration } from "@/app/dashboard/settings/checkout-actions";
import { revalidatePath } from "next/cache";

export const checkoutGetCommand: ZedCommand = {
  id: "checkout.get",
  name: "View Checkout & Payment Settings",
  description: "View customer login requirements, phone/email contact requirements, and tipping settings.",
  category: "settings",
  aliases: ["checkout settings", "view checkout", "checkout rules", "customer login requirement"],
  requiredPermissions: ["settings.view"],
  parameters: [],
  riskLevel: "low",
  handler: async (ctx) => {
    const config = await getCheckoutConfiguration(ctx.storeId);

    return {
      success: true,
      data: config,
      message:
        `🛒 **Checkout Configuration**\n` +
        `• Customer Sign-in: **${config.require_signin ? "Required before checkout" : "Optional (Guest checkout enabled)"}**\n` +
        `• Contact Method: **${config.contact_method.replace(/_/g, " ").toUpperCase()}**\n` +
        `• Shipping Phone: **${config.shipping_phone_behavior.toUpperCase()}**\n` +
        `• Tipping: **${config.tipping_enabled ? `Enabled (${config.tipping_percentages.join("%, ")}%)` : "Disabled"}**\n` +
        `• Marketing Consent: WhatsApp (${config.whatsapp_marketing_enabled ? "Active" : "Off"}), Email (${config.email_marketing_enabled ? "Active" : "Off"})`,
    };
  },
};

export const checkoutUpdateCommand: ZedCommand = {
  id: "checkout.update",
  name: "Update Checkout Policy",
  description: "Toggle customer login requirement or contact information requirements at checkout.",
  category: "settings",
  aliases: [
    "require customer login",
    "disable guest checkout",
    "enable guest checkout",
    "allow guest checkout",
  ],
  requiredPermissions: ["settings.manage_receipt_settings"],
  parameters: [
    {
      name: "requireSignin",
      type: "boolean",
      description: "Require customer account before checkout (true/false)",
      required: true,
    },
  ],
  riskLevel: "medium",
  requiresConfirmation: false,
  handler: async (ctx, params) => {
    const config = await getCheckoutConfiguration(ctx.storeId);

    const res = await updateCheckoutConfiguration(config.id, {
      require_signin: params.requireSignin,
    });

    if (!res.success) {
      return { success: false, message: `Could not update checkout: ${res.error}` };
    }

    return {
      success: true,
      message: `Checkout policy updated: Customer login is now **${params.requireSignin ? "REQUIRED before checkout" : "OPTIONAL (Guest checkout allowed)"}**.`,
    };
  },
};

export const paymentToggleMethodCommand: ZedCommand = {
  id: "payments.toggle",
  name: "Toggle Payment Method",
  description: "Enable or disable manual payment methods (e.g. Cash on Delivery or Bank Deposit).",
  category: "settings",
  aliases: [
    "enable cod",
    "disable cod",
    "enable bank transfer",
    "disable bank transfer",
    "toggle cod",
  ],
  requiredPermissions: ["settings.manage_other_payments"],
  parameters: [
    {
      name: "methodType",
      type: "string",
      description: "cod, bank_deposit, or money_order",
      required: true,
    },
    {
      name: "enabled",
      type: "boolean",
      description: "true to enable, false to disable",
      required: true,
    },
  ],
  riskLevel: "high",
  requiresConfirmation: (params) => params.enabled === false,
  getConfirmationPrompt: (params) =>
    `Are you sure you want to disable ${params.methodType.toUpperCase()} payments for all customers?`,
  handler: async (ctx, params) => {
    const { data: method } = await ctx.client
      .from("store_manual_payment_methods")
      .select("id, name, is_enabled")
      .eq("store_id", ctx.storeId)
      .eq("type", params.methodType.toLowerCase())
      .maybeSingle();

    if (!method) {
      return { success: false, message: `Payment method "${params.methodType}" not configured for this store.` };
    }

    const { error } = await ctx.client
      .from("store_manual_payment_methods")
      .update({ is_enabled: params.enabled, updated_at: new Date().toISOString() })
      .eq("id", method.id)
      .eq("store_id", ctx.storeId);

    if (error) {
      return { success: false, message: `Failed to update payment method: ${error.message}` };
    }

    revalidatePath("/dashboard/settings/payments");

    return {
      success: true,
      affectedEntity: { type: "payment_method", id: method.id, name: method.name },
      message: `Payment method **${method.name}** is now **${params.enabled ? "ENABLED" : "DISABLED"}**.`,
    };
  },
};
