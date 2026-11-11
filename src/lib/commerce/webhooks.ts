import crypto from "crypto";
import { SupabaseClient } from "@supabase/supabase-js";

export interface WebhookPayload<T = any> {
  id: string;
  topic: string; // e.g. "orders/create", "orders/paid", "checkouts/create"
  storeId: string;
  createdAt: string;
  data: T;
}

/**
 * SHOPIFY-GRADE SECURE WEBHOOK ENGINE
 * 
 * Cryptographic HMAC-SHA256 signature generation, validation,
 * and reliable transactional outbox dispatching.
 */
export class WebhookEngine {
  /**
   * Generates a base64 HMAC-SHA256 signature for a webhook payload string
   */
  static signPayload(rawPayload: string, secret: string): string {
    return crypto
      .createHmac("sha256", secret)
      .update(rawPayload, "utf8")
      .digest("base64");
  }

  /**
   * Verifies an incoming webhook's HMAC-SHA256 signature using timing-safe comparison
   */
  static verifySignature(rawPayload: string, signature: string, secret: string): boolean {
    if (!rawPayload || !signature || !secret) return false;

    try {
      const calculated = this.signPayload(rawPayload, secret);
      const calculatedBuffer = Buffer.from(calculated, "utf8");
      const signatureBuffer = Buffer.from(signature, "utf8");

      if (calculatedBuffer.length !== signatureBuffer.length) {
        return false;
      }

      return crypto.timingSafeEqual(calculatedBuffer, signatureBuffer);
    } catch {
      return false;
    }
  }

  /**
   * Processes pending events from the transactional outbox table
   * and dispatches them to configured merchant webhook endpoints.
   */
  static async processOutboxBatch(
    supabase: SupabaseClient,
    limit = 20
  ): Promise<{ processed: number; succeeded: number; failed: number }> {
    const { data: pendingEvents, error } = await supabase
      .from("outbox_events")
      .select("id, store_id, event_type, payload, retry_count")
      .eq("status", "PENDING")
      .order("created_at", { ascending: true })
      .limit(limit);

    if (error || !pendingEvents || pendingEvents.length === 0) {
      return { processed: 0, succeeded: 0, failed: 0 };
    }

    let succeeded = 0;
    let failed = 0;

    for (const event of pendingEvents) {
      try {
        // Fetch active webhook subscriptions for this store and event
        const { data: webhooks } = await supabase
          .from("webhooks")
          .select("id, url, secret")
          .eq("store_id", event.store_id)
          .eq("is_active", true);

        if (webhooks && webhooks.length > 0) {
          const rawPayload = JSON.stringify(event.payload);

          for (const wh of webhooks) {
            const signature = wh.secret ? this.signPayload(rawPayload, wh.secret) : "";

            await fetch(wh.url, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-axeshub-topic": event.event_type,
                "x-axeshub-hmac-sha256": signature,
                "x-axeshub-store-id": event.store_id,
              },
              body: rawPayload,
              signal: AbortSignal.timeout(5000), // 5-second timeout
            }).catch((dispatchErr) => {
              console.warn(`Webhook dispatch failed for ${wh.url}:`, dispatchErr.message);
            });
          }
        }

        // Mark outbox event as published
        await supabase
          .from("outbox_events")
          .update({
            status: "PUBLISHED",
            published_at: new Date().toISOString(),
          })
          .eq("id", event.id);

        succeeded++;
      } catch (err) {
        console.error(`Failed to dispatch outbox event ${event.id}:`, err);

        const nextRetry = (event.retry_count || 0) + 1;
        await supabase
          .from("outbox_events")
          .update({
            retry_count: nextRetry,
            status: nextRetry >= 5 ? "FAILED" : "PENDING",
          })
          .eq("id", event.id);

        failed++;
      }
    }

    return {
      processed: pendingEvents.length,
      succeeded,
      failed,
    };
  }
}
