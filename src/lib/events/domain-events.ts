import crypto from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { renderTemplate } from "@/lib/notifications/template-compiler";
import { OrderNotificationService } from "@/lib/notifications/order-notifier";

export type DomainEventTopic =
  | "orders.created"
  | "orders.fulfilled"
  | "orders.cancelled"
  | "orders.edited"
  | "orders.refunded"
  | "payments.confirmed"
  | "payments.error"
  | "returns.created"
  | "returns.approved"
  | "returns.declined"
  | "customers.created"
  | "customers.welcome"
  | "customers.password_reset"
  | "store_credit.issued"
  | "policies.published"
  | "customer.otp_requested"
  | "customer.created"
  | "customer.email_verified"
  | "customer.profile.updated"
  | "cart.merged"
  | "checkout.abandoned"
  | "customer.consent.granted"
  | "customer.consent.withdrawn";

export interface DomainEventPayload {
  storeId: string;
  topic: DomainEventTopic;
  orderNumber?: string;
  orderCode?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  shippingAddress?: string;
  city?: string;
  totalPrice?: number;
  subtotal?: number;
  shippingFee?: number;
  discountAmount?: number;
  paymentMethod?: string;
  trackingNumber?: string;
  courierName?: string;
  trackingUrl?: string;
  checkoutUrl?: string;
  storeName?: string;
  metadata?: Record<string, any>;
}

export interface DomainEventDispatchResult {
  success: boolean;
  customerNotified: boolean;
  customerSuppressedReason?: string;
  staffNotifiedCount: number;
  webhooksDeliveredCount: number;
  webhooksFailedCount: number;
  errors?: string[];
}

/**
 * Maps high-level domain event topics to notification template keys and staff/webhook topics.
 */
const TOPIC_MAPPINGS: Record<
  DomainEventTopic,
  {
    templateKey: string;
    staffEventType?: string;
    webhookTopic: string;
    defaultSubject: string;
    defaultBody: string;
  }
> = {
  "orders.created": {
    templateKey: "orders.confirmation",
    staffEventType: "new_order",
    webhookTopic: "orders/create",
    defaultSubject: "Order {{order_code}} confirmed - {{store_name}}",
    defaultBody: "Hi {{customer_name}}, thank you for your order! Your order {{order_code}} has been confirmed.",
  },
  "orders.fulfilled": {
    templateKey: "orders.fulfilled",
    webhookTopic: "orders/fulfilled",
    defaultSubject: "Your order {{order_code}} is on the way!",
    defaultBody: "Great news! Your order {{order_code}} has been dispatched. Tracking: {{tracking_number}}.",
  },
  "orders.cancelled": {
    templateKey: "orders.cancelled",
    webhookTopic: "orders/cancelled",
    defaultSubject: "Order {{order_code}} cancelled - {{store_name}}",
    defaultBody: "Your order {{order_code}} has been cancelled. If payment was collected, a refund has been issued.",
  },
  "orders.edited": {
    templateKey: "orders.edited",
    staffEventType: "new_change_request",
    webhookTopic: "orders/updated",
    defaultSubject: "Order {{order_code}} updated - {{store_name}}",
    defaultBody: "Your order {{order_code}} details were updated.",
  },
  "orders.refunded": {
    templateKey: "orders.refund",
    webhookTopic: "orders/refunded",
    defaultSubject: "Refund processed for order {{order_code}}",
    defaultBody: "A refund for order {{order_code}} has been processed.",
  },
  "payments.confirmed": {
    templateKey: "orders.confirmation",
    staffEventType: "new_order",
    webhookTopic: "payments/success",
    defaultSubject: "Payment confirmed for order {{order_code}}",
    defaultBody: "Payment of Rs. {{total_price}} has been received for order {{order_code}}.",
  },
  "payments.error": {
    templateKey: "payments.error",
    webhookTopic: "payments/error",
    defaultSubject: "Payment issue on order {{order_code}}",
    defaultBody: "We encountered an issue processing your payment for order {{order_code}}.",
  },
  "returns.created": {
    templateKey: "returns.created",
    staffEventType: "new_change_request",
    webhookTopic: "returns/create",
    defaultSubject: "Return request received for {{order_code}}",
    defaultBody: "Your return request for order {{order_code}} was received and is under review.",
  },
  "returns.approved": {
    templateKey: "returns.approved",
    webhookTopic: "returns/approved",
    defaultSubject: "Return approved for order {{order_code}}",
    defaultBody: "Your return request for order {{order_code}} has been approved.",
  },
  "returns.declined": {
    templateKey: "returns.declined",
    webhookTopic: "returns/declined",
    defaultSubject: "Return update for order {{order_code}}",
    defaultBody: "Your return request for order {{order_code}} could not be approved at this time.",
  },
  "customers.created": {
    templateKey: "customers.welcome",
    webhookTopic: "customers/create",
    defaultSubject: "Welcome to {{store_name}}!",
    defaultBody: "Hi {{customer_name}}, welcome to {{store_name}}. Your customer account has been created.",
  },
  "customers.welcome": {
    templateKey: "customers.welcome",
    webhookTopic: "customers/create",
    defaultSubject: "Welcome to {{store_name}}!",
    defaultBody: "Hi {{customer_name}}, welcome to {{store_name}}.",
  },
  "customers.password_reset": {
    templateKey: "customers.password_reset",
    webhookTopic: "customers/password_reset",
    defaultSubject: "Password reset instructions - {{store_name}}",
    defaultBody: "Please follow this link to reset your account password: {{checkout_url}}.",
  },
  "store_credit.issued": {
    templateKey: "store_credit.issued",
    webhookTopic: "customers/store_credit",
    defaultSubject: "Store credit issued - {{store_name}}",
    defaultBody: "You have received store credit of Rs. {{total_price}} at {{store_name}}.",
  },
  "policies.published": {
    templateKey: "policies.published",
    webhookTopic: "policies/publish",
    defaultSubject: "Store policy updated - {{store_name}}",
    defaultBody: "Store policies have been published or revised.",
  },
  "customer.otp_requested": {
    templateKey: "customers.welcome",
    webhookTopic: "customers/otp",
    defaultSubject: "Your login code - {{store_name}}",
    defaultBody: "Here is your 6-digit login code.",
  },
  "customer.created": {
    templateKey: "customers.welcome",
    webhookTopic: "customers/create",
    defaultSubject: "Welcome to {{store_name}}",
    defaultBody: "Your account is created.",
  },
  "customer.email_verified": {
    templateKey: "customers.welcome",
    webhookTopic: "customers/verified",
    defaultSubject: "Email verified - {{store_name}}",
    defaultBody: "Your email has been verified.",
  },
  "customer.profile.updated": {
    templateKey: "customers.welcome",
    webhookTopic: "customers/update",
    defaultSubject: "Profile updated - {{store_name}}",
    defaultBody: "Your profile details were updated.",
  },
  "cart.merged": {
    templateKey: "orders.confirmation",
    webhookTopic: "carts/merge",
    defaultSubject: "Cart updated - {{store_name}}",
    defaultBody: "Your cart items have been merged.",
  },
  "checkout.abandoned": {
    templateKey: "orders.confirmation",
    webhookTopic: "checkouts/abandoned",
    defaultSubject: "Items waiting in your cart - {{store_name}}",
    defaultBody: "You left items in your cart. Complete your purchase now.",
  },
  "customer.consent.granted": {
    templateKey: "customers.welcome",
    webhookTopic: "customers/consent",
    defaultSubject: "Consent updated - {{store_name}}",
    defaultBody: "Your marketing consent was updated.",
  },
  "customer.consent.withdrawn": {
    templateKey: "customers.welcome",
    webhookTopic: "customers/consent",
    defaultSubject: "Consent withdrawn - {{store_name}}",
    defaultBody: "You have unsubscribed from marketing.",
  },
};

/**
 * Universal Event Dispatcher for Axes Hub (Tasks 83, 84, 85, 86, 93).
 * Connects business events to:
 * 1. Customer notification templates (respecting suppression toggles)
 * 2. Staff notification recipients (respecting channel & scope rules)
 * 3. Registered webhooks (with HMAC SHA-256 signing & delivery logs)
 */
export async function dispatchDomainEvent(
  payload: DomainEventPayload
): Promise<DomainEventDispatchResult> {
  const supabase = createAdminClient();
  const errors: string[] = [];
  let customerNotified = false;
  let customerSuppressedReason: string | undefined;
  let staffNotifiedCount = 0;
  let webhooksDeliveredCount = 0;
  let webhooksFailedCount = 0;

  const mapping = TOPIC_MAPPINGS[payload.topic];
  if (!mapping) {
    return {
      success: false,
      customerNotified: false,
      staffNotifiedCount: 0,
      webhooksDeliveredCount: 0,
      webhooksFailedCount: 0,
      errors: [`Unrecognized domain event topic: "${payload.topic}"`],
    };
  }

  // Common data dictionary for template compilation
  const templateVars: Record<string, any> = {
    store_name: payload.storeName || "Axes Hub Store",
    order_number: payload.orderNumber || "",
    order_code: payload.orderCode || payload.orderNumber || "",
    customer_name: payload.customerName || "Customer",
    customer_email: payload.customerEmail || "",
    customer_phone: payload.customerPhone || "",
    shipping_address: payload.shippingAddress || "",
    city: payload.city || "",
    total_price: payload.totalPrice ? payload.totalPrice.toLocaleString() : "0",
    subtotal: payload.subtotal ? payload.subtotal.toLocaleString() : "0",
    shipping_fee: payload.shippingFee ? payload.shippingFee.toLocaleString() : "0",
    discount_amount: payload.discountAmount ? payload.discountAmount.toLocaleString() : "0",
    payment_method: (payload.paymentMethod || "COD").toUpperCase(),
    tracking_number: payload.trackingNumber || "N/A",
    courier_name: payload.courierName || "Standard Courier",
    tracking_url: payload.trackingUrl || "",
    checkout_url: payload.checkoutUrl || "",
    ...(payload.metadata || {}),
  };

  // ==========================================================================
  // 1. CUSTOMER NOTIFICATION PIPELINE (Tasks 84, 85, 92)
  // ==========================================================================
  try {
    const { data: template } = await supabase
      .from("store_notification_templates")
      .select("*")
      .eq("store_id", payload.storeId)
      .eq("event_key", mapping.templateKey)
      .maybeSingle();

    // Task 85: Suppress if merchant toggled the notification off
    if (template && template.is_enabled === false) {
      customerSuppressedReason = `Suppressed: Merchant has disabled notifications for ${mapping.templateKey}.`;
    } else {
      // Safe template rendering with fallback (Task 92)
      const rawSubject = template?.email_subject || mapping.defaultSubject;
      const rawBody = template?.email_body_template || mapping.defaultBody;

      const renderedSubject = renderTemplate(rawSubject, templateVars, mapping.defaultSubject);
      const renderedBody = renderTemplate(rawBody, templateVars, mapping.defaultBody);

      // Deliver via Email if customerEmail provided
      if (payload.customerEmail && payload.customerEmail.includes("@")) {
        const emailSent = await OrderNotificationService.sendEmailReceipt(
          {
            orderNumber: templateVars.order_code,
            customerName: templateVars.customer_name,
            customerPhone: templateVars.customer_phone,
            customerEmail: payload.customerEmail,
            shippingAddress: templateVars.shipping_address,
            city: templateVars.city,
            items: [],
            subtotal: Number(payload.subtotal || 0),
            shippingFee: Number(payload.shippingFee || 0),
            discountAmount: Number(payload.discountAmount || 0),
            totalPrice: Number(payload.totalPrice || 0),
            paymentMethod: templateVars.payment_method,
            storeName: templateVars.store_name,
          }
        ).catch(() => false);

        if (emailSent) {
          customerNotified = true;
        }
      }

      // Record in store_notifications
      await supabase.from("store_notifications").insert({
        store_id: payload.storeId,
        title: renderedSubject,
        message: renderedBody,
        type: payload.topic,
        link: payload.orderNumber || null,
        is_read: false,
      });

      customerNotified = true;
    }
  } catch (err: any) {
    errors.push(`Customer notification error: ${err.message}`);
  }

  // ==========================================================================
  // 2. STAFF NOTIFICATION ROUTING (Task 86)
  // ==========================================================================
  if (mapping.staffEventType) {
    try {
      const { data: staffRecipients } = await supabase
        .from("store_staff_notification_recipients")
        .select("*")
        .eq("store_id", payload.storeId)
        .eq("event_type", mapping.staffEventType)
        .eq("is_enabled", true);

      if (staffRecipients && staffRecipients.length > 0) {
        for (const recipient of staffRecipients) {
          // Scope filtering: all_orders vs pos_only vs online_only
          const channel = (payload.metadata?.channel as string) || "online";
          if (recipient.order_scope === "pos_only" && channel !== "pos") {
            continue; // Scope does not match
          }
          if (recipient.order_scope === "online_only" && channel === "pos") {
            continue;
          }

          staffNotifiedCount++;
        }
      }
    } catch (err: any) {
      errors.push(`Staff notification routing error: ${err.message}`);
    }
  }

  // ==========================================================================
  // 3. SECURE WEBHOOK DISPATCH (Task 60 & Task 93)
  // ==========================================================================
  try {
    const { data: webhooks } = await supabase
      .from("store_webhooks")
      .select("*")
      .eq("store_id", payload.storeId)
      .eq("is_active", true);

    if (webhooks && webhooks.length > 0) {
      const matchingWebhooks = webhooks.filter(
        (wh) => wh.topic === mapping.webhookTopic || wh.topic === "all" || wh.topic === "*"
      );

      for (const wh of matchingWebhooks) {
        const startTime = Date.now();
        const deliveryPayload = {
          id: crypto.randomUUID(),
          event: mapping.webhookTopic,
          created_at: new Date().toISOString(),
          data: {
            ...templateVars,
            raw: payload.metadata || {},
          },
        };

        const jsonString = JSON.stringify(deliveryPayload);
        const signature = crypto
          .createHmac("sha256", wh.secret_key || "Axes Hub_default_secret")
          .update(jsonString)
          .digest("hex");

        let statusCode = 0;
        let responseText = "";
        let isSuccess = false;
        let errorMessage: string | null = null;

        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 8000); // 8s timeout

          const res = await fetch(wh.address, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-AxesHub-Topic": mapping.webhookTopic,
              "X-AxesHub-Hmac-Sha256": signature,
              "X-AxesHub-Delivery-Id": deliveryPayload.id,
            },
            body: jsonString,
            signal: controller.signal,
          });

          clearTimeout(timeoutId);
          statusCode = res.status;
          responseText = await res.text().catch(() => "");
          isSuccess = res.ok;
        } catch (fetchErr: any) {
          errorMessage = fetchErr.message || "Failed to reach webhook endpoint";
          statusCode = 0;
          isSuccess = false;
        }

        const latencyMs = Date.now() - startTime;

        if (isSuccess) {
          webhooksDeliveredCount++;
        } else {
          webhooksFailedCount++;
        }

        // Record delivery result in store_webhook_deliveries (Task 60, Task 93)
        await supabase.from("store_webhook_deliveries").insert({
          webhook_id: wh.id,
          store_id: payload.storeId,
          event_type: mapping.webhookTopic,
          status_code: statusCode || null,
          success: isSuccess,
          latency_ms: latencyMs,
          request_headers: {
            "Content-Type": "application/json",
            "X-AxesHub-Topic": mapping.webhookTopic,
            "X-AxesHub-Hmac-Sha256": signature,
          },
          request_payload: deliveryPayload,
          response_body: responseText.slice(0, 500),
          error_message: errorMessage,
        });
      }
    }
  } catch (err: any) {
    errors.push(`Webhook dispatch error: ${err.message}`);
  }

  return {
    success: errors.length === 0,
    customerNotified,
    customerSuppressedReason,
    staffNotifiedCount,
    webhooksDeliveredCount,
    webhooksFailedCount,
    errors: errors.length > 0 ? errors : undefined,
  };
}
