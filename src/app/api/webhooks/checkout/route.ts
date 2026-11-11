import { NextResponse } from "next/server";
import { WebhookEngine } from "@/lib/commerce/webhooks";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * POST /api/webhooks/checkout
 * Secure webhook receiver for checkout and payment events with HMAC signature validation.
 */
export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature =
      req.headers.get("x-axeshub-hmac-sha256") ||
      req.headers.get("x-zedot-hmac-sha256") ||
      req.headers.get("x-shopify-hmac-sha256") ||
      "";
    const storeId =
      req.headers.get("x-axeshub-store-id") ||
      req.headers.get("x-zedot-store-id") ||
      req.headers.get("x-store-id");
    const topic =
      req.headers.get("x-axeshub-topic") ||
      req.headers.get("x-zedot-topic") ||
      "checkouts/update";

    if (!storeId) {
      return NextResponse.json({ error: "Missing store identifier header." }, { status: 400 });
    }

    const supabase = createAdminClient();

    // Fail closed: require a configured active webhook secret and a valid HMAC signature
    const { data: storeWebhook } = await supabase
      .from("webhooks")
      .select("secret")
      .eq("store_id", storeId)
      .eq("is_active", true)
      .maybeSingle();

    if (!storeWebhook?.secret) {
      return NextResponse.json(
        { error: "Unauthorized: No active webhook secret configured for this store." },
        { status: 401 }
      );
    }

    const isValid = WebhookEngine.verifySignature(rawBody, signature, storeWebhook.secret);
    if (!isValid) {
      return NextResponse.json({ error: "Unauthorized: Invalid HMAC signature." }, { status: 401 });
    }

    const payload = JSON.parse(rawBody);

    // Record verified webhook event in timeline
    if (payload.orderId) {
      await supabase.from("order_events").insert({
        order_id: payload.orderId,
        event_type: topic,
        actor_type: "SYSTEM",
        actor_name: "Webhook Delivery Service",
        message: `Webhook event "${topic}" delivered and processed successfully.`,
        metadata: { topic, timestamp: new Date().toISOString() },
      });
    }

    return NextResponse.json({
      received: true,
      topic,
      processedAt: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error("Webhook processing error:", err);
    return NextResponse.json({ error: err.message || "Failed to process webhook." }, { status: 500 });
  }
}
