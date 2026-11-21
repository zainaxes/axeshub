import { SupabaseClient } from "@supabase/supabase-js";
import crypto from "crypto";

export interface RestockSubscription {
  id: string;
  store_id: string;
  product_id: string;
  variant_id?: string | null;
  customer_id?: string | null;
  email: string;
  channel: "email" | "sms";
  status: "pending" | "notified" | "unsubscribed";
  unsubscribe_token: string;
  created_at: string;
  updated_at: string;
  product?: {
    id: string;
    title: string;
    thumbnail?: string;
  };
}

export interface RestockCycle {
  id: string;
  store_id: string;
  product_id: string;
  variant_id?: string | null;
  inventory_level: number;
  subscribers_notified: number;
  created_at: string;
}

export interface RestockAnalytics {
  activeSubscribers: number;
  totalNotified: number;
  totalCycles: number;
  topDemandedProducts: Array<{
    productId: string;
    title: string;
    waitingCount: number;
  }>;
}

export class RestockService {
  constructor(private supabase: SupabaseClient) {}

  /**
   * Subscribe customer to variant restock alerts
   */
  async subscribe(
    storeId: string,
    params: {
      productId: string;
      variantId?: string | null;
      customerId?: string | null;
      email: string;
      channel?: "email" | "sms";
    }
  ): Promise<RestockSubscription> {
    const emailNormalized = params.email.trim().toLowerCase();
    if (!emailNormalized || !emailNormalized.includes("@")) {
      throw new Error("Valid email address is required");
    }

    // Check existing subscription
    let query = this.supabase
      .from("restock_subscriptions")
      .select("*")
      .eq("store_id", storeId)
      .eq("product_id", params.productId)
      .eq("email", emailNormalized);

    if (params.variantId) {
      query = query.eq("variant_id", params.variantId);
    } else {
      query = query.is("variant_id", null);
    }

    const { data: existing } = await query.maybeSingle();
    if (existing) {
      // If was previously unsubscribed, reactivate
      if (existing.status === "unsubscribed") {
        const { data: reactivated, error } = await this.supabase
          .from("restock_subscriptions")
          .update({ status: "pending", updated_at: new Date().toISOString() })
          .eq("id", existing.id)
          .select()
          .single();
        if (error) throw error;
        return reactivated as RestockSubscription;
      }
      return existing as RestockSubscription;
    }

    const unsubscribeToken = crypto.randomBytes(24).toString("base64url");

    const { data: created, error: insertError } = await this.supabase
      .from("restock_subscriptions")
      .insert({
        store_id: storeId,
        product_id: params.productId,
        variant_id: params.variantId || null,
        customer_id: params.customerId || null,
        email: emailNormalized,
        channel: params.channel || "email",
        status: "pending",
        unsubscribe_token: unsubscribeToken,
      })
      .select()
      .single();

    if (insertError) throw insertError;
    return created as RestockSubscription;
  }

  /**
   * Unsubscribe from restock notifications
   */
  async unsubscribe(token: string): Promise<boolean> {
    const { data: sub, error } = await this.supabase
      .from("restock_subscriptions")
      .update({ status: "unsubscribed", updated_at: new Date().toISOString() })
      .eq("unsubscribe_token", token)
      .select()
      .maybeSingle();

    if (error || !sub) return false;
    return true;
  }

  /**
   * Execute Restock Notification Cycle
   * Checks real inventory count (> 0 required)
   * Finds all pending subscriptions and transitions them to 'notified'
   * Guaranteed idempotent across duplicate webhook deliveries
   */
  async triggerRestockCycle(
    storeId: string,
    productId: string,
    variantId: string | null,
    inventoryCount: number
  ): Promise<{ cycleId: string | null; notifiedCount: number }> {
    if (inventoryCount <= 0) {
      return { cycleId: null, notifiedCount: 0 };
    }

    let query = this.supabase
      .from("restock_subscriptions")
      .select("id, email")
      .eq("store_id", storeId)
      .eq("product_id", productId)
      .eq("status", "pending");

    if (variantId) {
      query = query.eq("variant_id", variantId);
    } else {
      query = query.is("variant_id", null);
    }

    const { data: pendingSubs, error } = await query;
    if (error || !pendingSubs || pendingSubs.length === 0) {
      return { cycleId: null, notifiedCount: 0 };
    }

    // Record cycle
    const { data: cycle, error: cycleErr } = await this.supabase
      .from("restock_cycles")
      .insert({
        store_id: storeId,
        product_id: productId,
        variant_id: variantId || null,
        inventory_level: inventoryCount,
        subscribers_notified: pendingSubs.length,
      })
      .select()
      .single();

    if (cycleErr) throw cycleErr;

    // Transition pending subscribers to notified
    const subIds = pendingSubs.map((s) => s.id);
    await this.supabase
      .from("restock_subscriptions")
      .update({
        status: "notified",
        updated_at: new Date().toISOString(),
      })
      .in("id", subIds);

    return {
      cycleId: cycle.id,
      notifiedCount: pendingSubs.length,
    };
  }

  /**
   * Fetch store waitlist
   */
  async getWaitlist(
    storeId: string,
    options?: { productId?: string; status?: string }
  ): Promise<RestockSubscription[]> {
    let query = this.supabase
      .from("restock_subscriptions")
      .select(`
        *,
        product:products (
          id,
          title,
          thumbnail
        )
      `)
      .eq("store_id", storeId);

    if (options?.productId) {
      query = query.eq("product_id", options.productId);
    }
    if (options?.status) {
      query = query.eq("status", options.status);
    }

    query = query.order("created_at", { ascending: false });

    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as RestockSubscription[];
  }

  /**
   * Restock Analytics & Demand Signals
   */
  async getRestockAnalytics(storeId: string): Promise<RestockAnalytics> {
    const { count: activeCount } = await this.supabase
      .from("restock_subscriptions")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("status", "pending");

    const { count: notifiedCount } = await this.supabase
      .from("restock_subscriptions")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("status", "notified");

    const { count: cycleCount } = await this.supabase
      .from("restock_cycles")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId);

    // Group pending subscriptions by product to identify unfulfilled demand
    const { data: allPending } = await this.supabase
      .from("restock_subscriptions")
      .select("product_id, products(id, title)")
      .eq("store_id", storeId)
      .eq("status", "pending");

    const productDemand: Record<string, { title: string; count: number }> = {};
    for (const sub of allPending || []) {
      const pId = sub.product_id;
      const title = (sub as any).products?.title || "Product " + pId.slice(0, 8);
      if (!productDemand[pId]) {
        productDemand[pId] = { title, count: 0 };
      }
      productDemand[pId].count += 1;
    }

    const topDemandedProducts = Object.entries(productDemand)
      .map(([productId, data]) => ({
        productId,
        title: data.title,
        waitingCount: data.count,
      }))
      .sort((a, b) => b.waitingCount - a.waitingCount)
      .slice(0, 5);

    return {
      activeSubscribers: activeCount || 0,
      totalNotified: notifiedCount || 0,
      totalCycles: cycleCount || 0,
      topDemandedProducts,
    };
  }
}
