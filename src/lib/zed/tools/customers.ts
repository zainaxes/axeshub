import type { ZedCommand } from "../types";
import { ZedEntityResolver } from "../entity-resolver";

export const customerSearchCommand: ZedCommand = {
  id: "customers.search",
  name: "Search Customers",
  description: "Find customers by name, phone number, email address, or VIP status.",
  category: "customers",
  aliases: ["find customer", "search customers", "list customers", "show customers"],
  requiredPermissions: ["customers.view"],
  parameters: [
    {
      name: "query",
      type: "string",
      description: "Customer name, phone, or email",
      required: false,
    },
    {
      name: "vipTier",
      type: "enum",
      description: "Filter by tier: Bronze, Silver, Gold, VIP",
      required: false,
      enumValues: ["Bronze", "Silver", "Gold", "VIP"],
    },
    {
      name: "limit",
      type: "number",
      description: "Limit results count",
      required: false,
      defaultValue: 5,
    },
  ],
  riskLevel: "low",
  handler: async (ctx, params) => {
    let query = ctx.client
      .from("customer_profiles")
      .select("id, name, email, phone, shipping_address, created_at")
      .eq("store_id", ctx.storeId)
      .order("created_at", { ascending: false });

    if (params.query) {
      query = query.or(
        `name.ilike.%${params.query}%,email.ilike.%${params.query}%,phone.ilike.%${params.query}%`
      );
    }

    const limit = Math.min(params.limit || 5, 15);
    const { data: customers, error } = await query.limit(limit);

    if (error) {
      return { success: false, message: "Failed to search customers.", error: error.message };
    }

    if (!customers || customers.length === 0) {
      return {
        success: true,
        data: [],
        message: params.query
          ? `No customers found matching "${params.query}".`
          : "No customer profiles found in your store.",
      };
    }

    const lines = customers.map(
      (c) =>
        `• **${c.name}** — ${c.phone || c.email} | Address: ${c.shipping_address || "None"} | Joined: ${new Date(c.created_at).toLocaleDateString()}`
    );

    return {
      success: true,
      data: customers,
      message: `Found ${customers.length} customer${customers.length > 1 ? "s" : ""}:\n${lines.join("\n")}`,
    };
  },
};

export const customerGetProfileCommand: ZedCommand = {
  id: "customers.get_profile",
  name: "View Customer Profile",
  description: "View comprehensive profile, total spend, address, and recent order history for a customer.",
  category: "customers",
  aliases: ["customer profile", "view customer", "customer history", "open customer"],
  requiredPermissions: ["customers.view"],
  parameters: [
    {
      name: "identifier",
      type: "string",
      description: "Customer name, phone, email, or ID",
      required: true,
    },
  ],
  riskLevel: "low",
  handler: async (ctx, params) => {
    const resolver = new ZedEntityResolver(ctx.client, ctx.storeId);
    const resolved = await resolver.resolveCustomer(params.identifier);

    if (resolved.status === "not_found") {
      return { success: false, message: `Could not find customer matching "${params.identifier}".` };
    }
    if (resolved.status === "ambiguous") {
      return {
        success: false,
        message: `Multiple customers matched "${params.identifier}". Please pick one.`,
        data: resolved.ambiguous,
      };
    }

    const { data: customer } = await ctx.client
      .from("customer_profiles")
      .select("*")
      .eq("store_id", ctx.storeId)
      .eq("id", resolved.entity.id)
      .single();

    if (!customer) {
      return { success: false, message: "Customer profile could not be loaded." };
    }

    // Fetch recent orders by this customer phone or email
    const { data: recentOrders } = await ctx.client
      .from("orders")
      .select("id, order_code, total_price, payment_status, fulfillment_status, created_at")
      .eq("store_id", ctx.storeId)
      .or(`customer_phone.eq.${customer.phone},customer_email.eq.${customer.email}`)
      .order("created_at", { ascending: false })
      .limit(3);

    const ordersSummary =
      recentOrders && recentOrders.length > 0
        ? "\n**Recent Orders:**\n" +
          recentOrders
            .map(
              (o) =>
                `  • Order ${o.order_code} — Rs. ${Number(o.total_price).toLocaleString()} (${o.fulfillment_status})`
            )
            .join("\n")
        : "\n• No prior orders recorded.";

    const totalSpent = (recentOrders || []).reduce(
      (sum, o) => sum + (Number(o.total_price) || 0),
      0
    );

    return {
      success: true,
      data: { customer, recentOrders },
      affectedEntity: { type: "customer", id: customer.id, name: customer.name },
      message:
        `**${customer.name}**\n` +
        `• Contact: ${customer.phone || "No phone"} | ${customer.email || "No email"}\n` +
        `• Address: ${customer.shipping_address || "None saved"}\n` +
        `• Registered: ${new Date(customer.created_at).toLocaleDateString()}\n` +
        ordersSummary,
    };
  },
};
