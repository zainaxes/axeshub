import type { ZedCommand } from "../types";

export const settingsGetCommand: ZedCommand = {
  id: "settings.get",
  name: "View Store Settings",
  description: "View store details, contact info, currency, payment options, and delivery configuration.",
  category: "settings",
  aliases: [
    "store settings",
    "view settings",
    "store info",
    "payment methods",
    "shipping settings",
  ],
  requiredPermissions: ["settings.view"],
  parameters: [],
  riskLevel: "low",
  handler: async (ctx) => {
    const { data: store } = await ctx.client
      .from("stores")
      .select("*")
      .eq("id", ctx.storeId)
      .single();

    if (!store) {
      return { success: false, message: "Store configuration could not be loaded." };
    }

    const { data: manualMethods } = await ctx.client
      .from("store_manual_payment_methods")
      .select("name, is_enabled")
      .eq("store_id", ctx.storeId);

    const activePayments = (manualMethods || [])
      .filter((m) => m.is_enabled)
      .map((m) => m.name)
      .join(", ") || "Cash on Delivery";

    return {
      success: true,
      data: { store, manualMethods },
      message:
        `🏪 **Store Settings: ${store.name}**\n` +
        `• Store Slug: \`${store.slug}\`\n` +
        `• Contact Phone: ${store.contact_number || store.whatsapp_number || "Not set"}\n` +
        `• Active Payment Options: ${activePayments}\n` +
        `• Currency: PKR (Rs.)\n` +
        `• Auto-Archive Orders: ${store.auto_archive_orders ? "Enabled" : "Disabled"}`,
    };
  },
};
