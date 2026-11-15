import crypto from "crypto";
import { z } from "zod";
import { dispatchDomainEvent } from "@/lib/events/domain-events";
import { formatRecordsForModel } from "./helpers";
import type { AgentToolDefinition } from "../../types";

export function createCustomerTools(): AgentToolDefinition<any>[] {
  const searchCustomersSchema = z.object({
    search: z.string().optional(),
    limit: z.number().int().min(1).max(100).optional(),
  });
  const searchCustomers: AgentToolDefinition<typeof searchCustomersSchema> = {
    name: "customers.search",
    fnName: "customers_search",
    namespace: "commerce.customers",
    description: "Search and list customer profiles for the active store by name, email, or phone.",
    inputSchema: searchCustomersSchema,
    requiredPermissions: ["customers.view_details"],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 8000,
    auditPolicy: "none",
    keywords: ["customers", "search", "crm", "profiles", "directory"],
    handler: async (args, ctx) => {
      let query = ctx.client
        .from("customer_profiles")
        .select("id, name, email, phone, shipping_address, last_active_at, created_at")
        .eq("store_id", ctx.actor.storeId)
        .order("created_at", { ascending: false })
        .limit(args.limit ?? 30);

      if (args.search) {
        query = query.or(`name.ilike.%${args.search}%,email.ilike.%${args.search}%,phone.ilike.%${args.search}%`);
      }
      const { data, error } = await query;
      if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
      return { success: true, message: `Found ${(data || []).length} customer profiles.`, data: formatRecordsForModel(data || [], "customers") };
    },
  };

  const getCustomerProfileSchema = z.object({
    customerId: z.string().uuid().optional(),
    email: z.string().email().optional(),
  });
  const getCustomerProfile: AgentToolDefinition<typeof getCustomerProfileSchema> = {
    name: "customers.get_profile",
    fnName: "customers_get_profile",
    namespace: "commerce.customers",
    description: "Read a customer's complete profile, saved addresses, order history, and loyalty history.",
    inputSchema: getCustomerProfileSchema,
    requiredPermissions: ["customers.view_details"],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 8000,
    auditPolicy: "none",
    keywords: ["customer profile", "order history", "addresses", "loyalty"],
    handler: async (args, ctx) => {
      if (!args.customerId && !args.email) {
        return { success: false, errorCode: "VALIDATION_ERROR", message: "customerId or email is required." };
      }
      let q = ctx.client
        .from("customer_profiles")
        .select("id, name, email, phone, shipping_address, created_at, last_active_at")
        .eq("store_id", ctx.actor.storeId);
      q = args.customerId ? q.eq("id", args.customerId) : q.eq("email", args.email);
      const { data: customer, error } = await q.maybeSingle();
      if (error || !customer) return { success: false, errorCode: "NOT_FOUND", message: "Customer not found." };

      const [ordersRes, addressesRes] = await Promise.all([
        ctx.client
          .from("orders")
          .select("id, order_code, status, total_price, created_at")
          .eq("store_id", ctx.actor.storeId)
          .or(`customer_email.eq.${customer.email},customer_profile_id.eq.${customer.id}`)
          .order("created_at", { ascending: false })
          .limit(20),
        ctx.client
          .from("customer_addresses")
          .select("*")
          .eq("customer_profile_id", customer.id),
      ]);

      return {
        success: true,
        message: `Loaded customer "${customer.name}" with ${(ordersRes.data || []).length} orders.`,
        data: {
          customer,
          orders: ordersRes.data || [],
          addresses: addressesRes.data || [],
        },
      };
    },
  };

  const manageCustomerSchema = z.object({
    action: z.enum(["create", "update", "issue_store_credit"]),
    customerId: z.string().uuid().optional(),
    name: z.string().min(1).optional(),
    email: z.string().email().optional(),
    phone: z.string().optional(),
    shippingAddress: z.string().optional(),
    creditAmount: z.number().min(0.01).optional(),
    reason: z.string().max(300).optional(),
  });
  const manageCustomer: AgentToolDefinition<typeof manageCustomerSchema> = {
    name: "customers.manage",
    fnName: "customers_manage",
    namespace: "commerce.customers",
    description: "Create a customer profile, update customer contact details, or issue loyalty/store credit.",
    inputSchema: manageCustomerSchema,
    requiredPermissions: ["customers.edit_details"],
    riskLevel: "high",
    idempotent: false,
    timeoutMs: 10000,
    auditPolicy: "always",
    keywords: ["create customer", "update customer", "store credit", "loyalty credit"],
    handler: async (args, ctx) => {
      if (args.action === "create") {
        if (!args.name || !args.email) {
          return { success: false, errorCode: "VALIDATION_ERROR", message: "name and email are required." };
        }
        const salt = crypto.randomBytes(16).toString("hex");
        const passwordHash = crypto.scryptSync(crypto.randomBytes(24).toString("hex"), salt, 32).toString("hex");
        const { data, error } = await ctx.client
          .from("customer_profiles")
          .insert({
            store_id: ctx.actor.storeId,
            name: args.name,
            email: args.email.toLowerCase(),
            phone: args.phone || null,
            shipping_address: args.shippingAddress || null,
            password_hash: passwordHash,
            salt,
          })
          .select("id, name, email, phone")
          .single();

        if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
        await dispatchDomainEvent({
          storeId: ctx.actor.storeId,
          storeName: ctx.actor.storeName,
          topic: "customers.created",
          customerName: data.name,
          customerEmail: data.email,
        }).catch(() => {});
        return { success: true, mutated: true, affectedEntity: { type: "customer", id: data.id, name: data.name }, message: `Created customer "${data.name}".`, data };
      }

      if (!args.customerId) return { success: false, errorCode: "VALIDATION_ERROR", message: "customerId is required." };

      if (args.action === "update") {
        const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
        if (args.name) patch.name = args.name;
        if (args.phone !== undefined) patch.phone = args.phone;
        if (args.shippingAddress !== undefined) patch.shipping_address = args.shippingAddress;
        const { data, error } = await ctx.client
          .from("customer_profiles")
          .update(patch)
          .eq("id", args.customerId)
          .eq("store_id", ctx.actor.storeId)
          .select("id, name, email, phone, shipping_address")
          .maybeSingle();
        if (error || !data) return { success: false, errorCode: "NOT_FOUND", message: error?.message || "Customer not found." };
        return { success: true, mutated: true, affectedEntity: { type: "customer", id: data.id, name: data.name }, message: `Updated customer "${data.name}".`, data };
      }

      if (!args.creditAmount) return { success: false, errorCode: "VALIDATION_ERROR", message: "creditAmount is required." };
      const { data: cust } = await ctx.client
        .from("customer_profiles")
        .select("id, name, email")
        .eq("id", args.customerId)
        .eq("store_id", ctx.actor.storeId)
        .maybeSingle();
      if (!cust) return { success: false, errorCode: "NOT_FOUND", message: "Customer not found." };

      await ctx.client.from("loyalty_transactions").insert({
        store_id: ctx.actor.storeId,
        customer_profile_id: cust.id,
        points: Math.round(args.creditAmount),
        transaction_type: "credit_adjustment",
        description: args.reason || "Issued via Axes Agent",
      }).catch(() => {});

      await dispatchDomainEvent({
        storeId: ctx.actor.storeId,
        storeName: ctx.actor.storeName,
        topic: "store_credit.issued",
        customerName: cust.name,
        customerEmail: cust.email,
        totalPrice: args.creditAmount,
      }).catch(() => {});

      return {
        success: true,
        mutated: true,
        affectedEntity: { type: "customer", id: cust.id, name: cust.name },
        message: `Issued ${args.creditAmount} store credit to "${cust.name}".`,
        data: { customerId: cust.id, creditAmount: args.creditAmount },
      };
    },
  };

  const supportTicketsSchema = z.object({
    action: z.enum(["list", "respond"]),
    ticketId: z.string().uuid().optional(),
    status: z.enum(["open", "in_progress", "resolved", "closed"]).optional(),
    merchantNotes: z.string().max(4000).optional(),
  });
  const supportTickets: AgentToolDefinition<typeof supportTicketsSchema> = {
    name: "customers.support_tickets",
    fnName: "customers_support_tickets",
    namespace: "commerce.customers",
    description: "List customer support tickets and update merchant responses or resolution status.",
    inputSchema: supportTicketsSchema,
    requiredPermissions: ["customers.view_details"],
    riskLevel: "medium",
    idempotent: true,
    timeoutMs: 8000,
    auditPolicy: "mutations_only",
    keywords: ["support", "tickets", "helpdesk", "customer service", "reply"],
    handler: async (args, ctx) => {
      if (args.action === "list") {
        let q = ctx.client
          .from("support_tickets")
          .select("*")
          .eq("store_id", ctx.actor.storeId)
          .order("created_at", { ascending: false })
          .limit(30);
        if (args.status) q = q.eq("status", args.status);
        const { data, error } = await q;
        if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
        return { success: true, message: `Loaded ${(data || []).length} support tickets.`, data: { tickets: data || [] } };
      }

      if (!args.ticketId) return { success: false, errorCode: "VALIDATION_ERROR", message: "ticketId is required." };
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (args.status) {
        patch.status = args.status;
        if (args.status === "resolved" || args.status === "closed") patch.resolved_at = new Date().toISOString();
      }
      if (args.merchantNotes !== undefined) patch.merchant_notes = args.merchantNotes;

      const { data, error } = await ctx.client
        .from("support_tickets")
        .update(patch)
        .eq("id", args.ticketId)
        .eq("store_id", ctx.actor.storeId)
        .select("*")
        .maybeSingle();

      if (error || !data) return { success: false, errorCode: "NOT_FOUND", message: error?.message || "Ticket not found." };
      return { success: true, mutated: true, affectedEntity: { type: "support_ticket", id: data.id }, message: `Updated support ticket #${data.ticket_number || data.id}.`, data };
    },
  };

  const privacyRequestsSchema = z.object({
    action: z.enum(["list_opt_outs", "export_customer_data", "record_opt_out"]),
    customerEmail: z.string().email().optional(),
  });
  const privacyRequests: AgentToolDefinition<typeof privacyRequestsSchema> = {
    name: "customers.privacy_requests",
    fnName: "customers_privacy_requests",
    namespace: "commerce.customers",
    description: "Inspect store privacy opt-outs, record customer privacy opt-outs, or generate GDPR/CCPA customer data exports.",
    inputSchema: privacyRequestsSchema,
    requiredPermissions: ["customers.view_details"],
    riskLevel: "medium",
    idempotent: true,
    timeoutMs: 10000,
    auditPolicy: "always",
    keywords: ["privacy", "gdpr", "ccpa", "opt out", "consent", "dsr"],
    handler: async (args, ctx) => {
      if (args.action === "list_opt_outs") {
        const { data, error } = await ctx.client
          .from("customer_privacy_opt_outs")
          .select("*")
          .eq("store_id", ctx.actor.storeId)
          .limit(50);
        if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
        return { success: true, message: `Loaded ${(data || []).length} privacy opt-out records.`, data: { optOuts: data || [] } };
      }

      if (!args.customerEmail) return { success: false, errorCode: "VALIDATION_ERROR", message: "customerEmail is required." };
      const email = args.customerEmail.toLowerCase();

      if (args.action === "record_opt_out") {
        const { data, error } = await ctx.client
          .from("customer_privacy_opt_outs")
          .insert({ store_id: ctx.actor.storeId, email })
          .select("*")
          .single();
        if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
        return { success: true, mutated: true, message: `Recorded privacy opt-out for ${email}.`, data };
      }

      const [profileRes, ordersRes] = await Promise.all([
        ctx.client
          .from("customer_profiles")
          .select("id, name, email, phone, shipping_address, created_at")
          .eq("store_id", ctx.actor.storeId)
          .eq("email", email)
          .maybeSingle(),
        ctx.client
          .from("orders")
          .select("id, order_code, status, total_price, shipping_address, city, created_at")
          .eq("store_id", ctx.actor.storeId)
          .eq("customer_email", email),
      ]);

      return {
        success: true,
        message: `Prepared privacy data export for ${email}.`,
        data: { email, profile: profileRes.data || null, orders: ordersRes.data || [] },
      };
    },
  };

  return [searchCustomers, getCustomerProfile, manageCustomer, supportTickets, privacyRequests];
}
