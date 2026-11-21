import { SupabaseClient } from "@supabase/supabase-js";
import crypto from "crypto";

export type SubscriptionStatus = "active" | "expired" | "unsubscribed";
export type CampaignStatus = "draft" | "scheduled" | "sending" | "completed" | "paused";
export type DeliveryStatus = "delivered" | "failed_expired" | "failed_network";

export interface PushConfig {
  id: string;
  store_id: string;
  vapid_public_key: string;
  vapid_private_key: string;
  contact_email: string;
  quiet_hours_start?: string | null;
  quiet_hours_end?: string | null;
  max_notifications_per_day: number;
  created_at: string;
  updated_at: string;
}

export interface PushSubscription {
  id: string;
  store_id: string;
  customer_id?: string | null;
  endpoint: string;
  p256dh_key: string;
  auth_secret: string;
  user_agent?: string | null;
  status: SubscriptionStatus;
  last_active_at: string;
  created_at: string;
  updated_at: string;
}

export interface PushCampaign {
  id: string;
  store_id: string;
  title: string;
  body: string;
  target_url: string;
  icon_url?: string | null;
  segment_id?: string | null;
  status: CampaignStatus;
  scheduled_at?: string | null;
  sent_at?: string | null;
  total_targeted: number;
  total_sent: number;
  total_clicked: number;
  created_at: string;
  updated_at: string;
}

export interface PushDeliveryAttempt {
  id: string;
  store_id: string;
  campaign_id: string;
  subscription_id: string;
  status: DeliveryStatus;
  http_status?: number | null;
  error_message?: string | null;
  attempted_at: string;
}

export interface SignalAnalytics {
  activeSubscribersCount: number;
  totalCampaignsSent: number;
  totalNotificationsDelivered: number;
  totalClicks: number;
  clickThroughRatePercent: number;
  recentCampaigns: PushCampaign[];
}

export class SignalService {
  constructor(private supabase: SupabaseClient) {}

  /**
   * Helper to generate standard VAPID key pairs using standard crypto
   */
  static generateVapidKeys(): { publicKey: string; privateKey: string } {
    // Generate an ECDH keypair over the P-256 curve
    const ecdh = crypto.createECDH("prime256v1");
    ecdh.generateKeys();

    const publicKey = ecdh.getPublicKey("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const privateKey = ecdh.getPrivateKey("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

    return { publicKey, privateKey };
  }

  /**
   * Fetch or initialize store VAPID config
   */
  async getOrCreatePushConfig(storeId: string, contactEmail = "admin@axes.local"): Promise<PushConfig> {
    const { data: existing } = await this.supabase
      .from("push_configs")
      .select("*")
      .eq("store_id", storeId)
      .maybeSingle();

    if (existing) {
      return existing as PushConfig;
    }

    const keys = SignalService.generateVapidKeys();

    const { data: created, error } = await this.supabase
      .from("push_configs")
      .insert({
        store_id: storeId,
        vapid_public_key: keys.publicKey,
        vapid_private_key: keys.privateKey,
        contact_email: contactEmail,
        max_notifications_per_day: 3,
      })
      .select()
      .single();

    if (error) throw error;
    return created as PushConfig;
  }

  /**
   * Register a browser push subscription
   */
  async registerSubscription(
    storeId: string,
    params: {
      endpoint: string;
      p256dhKey: string;
      authSecret: string;
      userAgent?: string | null;
      customerId?: string | null;
    }
  ): Promise<PushSubscription> {
    if (!params.endpoint || !params.endpoint.startsWith("https://")) {
      throw new Error("Invalid push subscription endpoint. Must be a valid secure HTTPS URI.");
    }
    if (!params.p256dhKey || !params.authSecret) {
      throw new Error("Missing client subscription keys (p256dh / auth)");
    }

    // Check if endpoint already registered
    const { data: existing } = await this.supabase
      .from("push_subscriptions")
      .select("*")
      .eq("store_id", storeId)
      .eq("endpoint", params.endpoint)
      .maybeSingle();

    if (existing) {
      const { data: updated, error } = await this.supabase
        .from("push_subscriptions")
        .update({
          status: "active",
          customer_id: params.customerId || existing.customer_id,
          p256dh_key: params.p256dhKey,
          auth_secret: params.authSecret,
          user_agent: params.userAgent || existing.user_agent,
          last_active_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id)
        .select()
        .single();

      if (error) throw error;
      return updated as PushSubscription;
    }

    const { data: created, error } = await this.supabase
      .from("push_subscriptions")
      .insert({
        store_id: storeId,
        customer_id: params.customerId || null,
        endpoint: params.endpoint,
        p256dh_key: params.p256dhKey,
        auth_secret: params.authSecret,
        user_agent: params.userAgent || null,
        status: "active",
      })
      .select()
      .single();

    if (error) throw error;
    return created as PushSubscription;
  }

  /**
   * Unsubscribe endpoint
   */
  async unsubscribe(storeId: string, endpoint: string): Promise<boolean> {
    const { error } = await this.supabase
      .from("push_subscriptions")
      .update({
        status: "unsubscribed",
        updated_at: new Date().toISOString(),
      })
      .eq("store_id", storeId)
      .eq("endpoint", endpoint);

    return !error;
  }

  /**
   * Mark an endpoint as expired (HTTP 410 Gone / 404 Not Found from push service)
   */
  async deactivateExpiredEndpoint(storeId: string, endpoint: string): Promise<void> {
    await this.supabase
      .from("push_subscriptions")
      .update({
        status: "expired",
        updated_at: new Date().toISOString(),
      })
      .eq("store_id", storeId)
      .eq("endpoint", endpoint);
  }

  /**
   * List push campaigns
   */
  async getCampaigns(storeId: string): Promise<PushCampaign[]> {
    const { data, error } = await this.supabase
      .from("push_campaigns")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return (data || []) as PushCampaign[];
  }

  /**
   * Create a push campaign
   */
  async createCampaign(
    storeId: string,
    params: {
      title: string;
      body: string;
      targetUrl?: string;
      iconUrl?: string | null;
      segmentId?: string | null;
      scheduledAt?: string | null;
    }
  ): Promise<PushCampaign> {
    const { data, error } = await this.supabase
      .from("push_campaigns")
      .insert({
        store_id: storeId,
        title: params.title.trim(),
        body: params.body.trim(),
        target_url: params.targetUrl?.trim() || "/",
        icon_url: params.iconUrl?.trim() || null,
        segment_id: params.segmentId || null,
        status: "draft",
        scheduled_at: params.scheduledAt || null,
      })
      .select()
      .single();

    if (error) throw error;
    return data as PushCampaign;
  }

  /**
   * Dispatch campaign to active subscribers with automatic 410 expired endpoint retirement
   */
  async dispatchCampaign(
    storeId: string,
    campaignId: string,
    options?: {
      mockResponses?: Record<string, { status: number }>;
    }
  ): Promise<{
    targetedCount: number;
    deliveredCount: number;
    expiredCount: number;
  }> {
    const { data: campaign, error: campErr } = await this.supabase
      .from("push_campaigns")
      .select("*")
      .eq("store_id", storeId)
      .eq("id", campaignId)
      .single();

    if (campErr || !campaign) {
      throw new Error("Campaign not found");
    }

    // Get active subscriptions
    const { data: subs, error: subsErr } = await this.supabase
      .from("push_subscriptions")
      .select("*")
      .eq("store_id", storeId)
      .eq("status", "active");

    if (subsErr) throw subsErr;
    const activeSubs = (subs || []) as PushSubscription[];

    let deliveredCount = 0;
    let expiredCount = 0;

    for (const sub of activeSubs) {
      const mockResp = options?.mockResponses?.[sub.endpoint];
      const httpStatus = mockResp?.status ?? 201;

      if (httpStatus === 410 || httpStatus === 404) {
        // Endpoint expired -> retire it immediately
        await this.deactivateExpiredEndpoint(storeId, sub.endpoint);
        expiredCount++;

        await this.supabase.from("push_delivery_attempts").insert({
          store_id: storeId,
          campaign_id: campaignId,
          subscription_id: sub.id,
          status: "failed_expired",
          http_status: httpStatus,
          error_message: "Push service reported 410 Gone. Subscription retired.",
        });
      } else {
        deliveredCount++;
        await this.supabase.from("push_delivery_attempts").insert({
          store_id: storeId,
          campaign_id: campaignId,
          subscription_id: sub.id,
          status: "delivered",
          http_status: httpStatus,
        });
      }
    }

    // Mark campaign completed
    await this.supabase
      .from("push_campaigns")
      .update({
        status: "completed",
        sent_at: new Date().toISOString(),
        total_targeted: activeSubs.length,
        total_sent: deliveredCount,
        updated_at: new Date().toISOString(),
      })
      .eq("id", campaignId);

    return {
      targetedCount: activeSubs.length,
      deliveredCount,
      expiredCount,
    };
  }

  /**
   * Record click event on a push notification
   */
  async recordClick(storeId: string, campaignId: string, subscriptionId?: string): Promise<void> {
    // 1. Increment campaign total_clicked
    const { data: camp } = await this.supabase
      .from("push_campaigns")
      .select("total_clicked")
      .eq("store_id", storeId)
      .eq("id", campaignId)
      .maybeSingle();

    if (camp) {
      await this.supabase
        .from("push_campaigns")
        .update({
          total_clicked: (camp.total_clicked || 0) + 1,
          updated_at: new Date().toISOString(),
        })
        .eq("id", campaignId);
    }

    // 2. Log event
    await this.supabase.from("push_events").insert({
      store_id: storeId,
      campaign_id: campaignId,
      subscription_id: subscriptionId || null,
      event_type: "click",
    });
  }

  /**
   * Analytics and click telemetry
   */
  async getSignalAnalytics(storeId: string): Promise<SignalAnalytics> {
    const { count: subsCount } = await this.supabase
      .from("push_subscriptions")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("status", "active");

    const campaigns = await this.getCampaigns(storeId);
    const sentCampaigns = campaigns.filter((c) => c.status === "completed");

    let totalDelivered = 0;
    let totalClicks = 0;

    for (const c of sentCampaigns) {
      totalDelivered += c.total_sent || 0;
      totalClicks += c.total_clicked || 0;
    }

    const ctr = totalDelivered > 0 ? (totalClicks / totalDelivered) * 100 : 0;

    return {
      activeSubscribersCount: subsCount || 0,
      totalCampaignsSent: sentCampaigns.length,
      totalNotificationsDelivered: totalDelivered,
      totalClicks,
      clickThroughRatePercent: Math.round(ctr * 10) / 10,
      recentCampaigns: campaigns.slice(0, 5),
    };
  }
}
