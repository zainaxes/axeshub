"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/types";
import { getStoreAndClient } from "@/lib/current-store";
import { createAdminClient } from "@/lib/supabase/admin";
import { logUserActivity, enforcePermission } from "@/lib/settings/rbac";
import { validateTemplateSyntax } from "@/lib/notifications/template-compiler";
import crypto from "crypto";
import {
  StoreNotificationSettings,
  StoreNotificationTemplate,
  StoreStaffRecipient,
  StoreWebhook,
  StoreWebhookDelivery,
  StaffRecipientType,
  StaffRecipientScope,
} from "@/lib/settings/notification-types";

// ============================================================================
// DEFAULTS
// ============================================================================

function getDefaultNotificationSettings(storeId: string): StoreNotificationSettings {
  return {
    id: `notif_cfg_${storeId}`,
    store_id: storeId,
    sender_email: "notifications@axeshub.com",
    sender_name: "Store Notifications",
    custom_domain: null,
    custom_domain_verified: false,
    fallback_sending_identity: "store-mailer@notifications.axeshub.com",
    staff_order_summary_enabled: false,
    staff_order_summary_schedule: "weekly_monday",
    double_opt_in_enabled: false,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

function getDefaultNotificationTemplates(storeId: string): StoreNotificationTemplate[] {
  return [
    {
      id: `tpl_order_confirmed_${storeId}`,
      store_id: storeId,
      category: "order_processing",
      event_key: "order_confirmation",
      title: "Order Confirmation",
      description: "Sent automatically to the customer after they place their order.",
      is_enabled: true,
      email_subject: "Order {{ order_code }} confirmed - thank you for your order!",
      email_body_template: "Hi {{ customer_name }},\n\nThank you for shopping with us! Your order {{ order_code }} has been confirmed and is being prepared.\n\nTotal: {{ total_price }} {{ currency }}\n\nView details: {{ order_status_url }}",
      sms_body_template: "Your order {{ order_code }} has been confirmed! Track here: {{ order_status_url }}",
      is_customized: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: `tpl_shipping_update_${storeId}`,
      store_id: storeId,
      category: "shipping_updated",
      event_key: "shipping_update",
      title: "Shipping Update",
      description: "Sent automatically when an order is fulfilled and assigned tracking.",
      is_enabled: true,
      email_subject: "Your order {{ order_code }} is on the way!",
      email_body_template: "Hi {{ customer_name }},\n\nGreat news! Your package is dispatched via {{ courier_name }}.\n\nTracking Number: {{ tracking_number }}\nTrack order: {{ tracking_url }}",
      sms_body_template: "Your order {{ order_code }} has been dispatched with tracking {{ tracking_number }}.",
      is_customized: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: `tpl_abandoned_checkout_${storeId}`,
      store_id: storeId,
      category: "shop_remarketing",
      event_key: "abandoned_checkout",
      title: "Abandoned Checkout Recovery",
      description: "Sent to customers who left items in cart without completing checkout.",
      is_enabled: true,
      email_subject: "Did you forget something? Complete your order today!",
      email_body_template: "Hi {{ customer_name }},\n\nWe noticed you left items in your cart. Complete your purchase now before items sell out!\n\nFinish checkout: {{ recovery_url }}",
      sms_body_template: "Complete your order with {{ store_name }} now: {{ recovery_url }}",
      is_customized: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  ];
}

// ============================================================================
// 1. DATA LOADERS & DUAL-LAYER FALLBACKS
// ============================================================================

export async function getNotificationsData(storeId: string): Promise<{
  settings: StoreNotificationSettings;
  templates: StoreNotificationTemplate[];
  staffRecipients: StoreStaffRecipient[];
  webhooks: StoreWebhook[];
  recentDeliveries: StoreWebhookDelivery[];
}> {
  const adminClient = createAdminClient();

  // Try dedicated tables first
  let settings: StoreNotificationSettings | null = null;
  let templates: StoreNotificationTemplate[] = [];
  let staffRecipients: StoreStaffRecipient[] = [];
  let webhooks: StoreWebhook[] = [];
  let recentDeliveries: StoreWebhookDelivery[] = [];

  try {
    const { data: dbSettings } = await adminClient
      .from("store_notification_settings")
      .select("*")
      .eq("store_id", storeId)
      .maybeSingle();
    if (dbSettings) settings = dbSettings as StoreNotificationSettings;

    const { data: dbTemplates } = await adminClient
      .from("store_notification_templates")
      .select("*")
      .eq("store_id", storeId)
      .order("category", { ascending: true })
      .order("title", { ascending: true });
    if (dbTemplates && dbTemplates.length > 0) templates = dbTemplates as StoreNotificationTemplate[];

    const { data: dbRecipients } = await adminClient
      .from("store_staff_notification_recipients")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: true });
    if (dbRecipients) staffRecipients = dbRecipients as StoreStaffRecipient[];

    const { data: dbWebhooks } = await adminClient
      .from("store_webhooks")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });
    if (dbWebhooks) webhooks = dbWebhooks as StoreWebhook[];

    const { data: dbDeliveries } = await adminClient
      .from("store_webhook_deliveries")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false })
      .limit(20);
    if (dbDeliveries) recentDeliveries = dbDeliveries as StoreWebhookDelivery[];
  } catch {
    // Ignore table missing errors
  }

  // Fallback to theme_config if dedicated tables are empty/missing
  if (!settings || templates.length === 0) {
    try {
      const { data: store } = await adminClient
        .from("stores")
        .select("theme_config")
        .eq("id", storeId)
        .single();

      const tc = (store?.theme_config || {}) as Record<string, any>;
      if (!settings) {
        settings = tc.notification_settings || getDefaultNotificationSettings(storeId);
      }
      if (templates.length === 0) {
        templates = tc.notification_templates || getDefaultNotificationTemplates(storeId);
      }
      if (staffRecipients.length === 0 && tc.staff_recipients) {
        staffRecipients = tc.staff_recipients;
      }
      if (webhooks.length === 0 && tc.webhooks) {
        webhooks = tc.webhooks;
      }
      if (recentDeliveries.length === 0 && tc.webhook_deliveries) {
        recentDeliveries = tc.webhook_deliveries;
      }
    } catch {
      // Ignore error
    }
  }

  return {
    settings: settings || getDefaultNotificationSettings(storeId),
    templates: templates.length > 0 ? templates : getDefaultNotificationTemplates(storeId),
    staffRecipients,
    webhooks,
    recentDeliveries,
  };
}

// ============================================================================
// 2. SENDER EMAIL CONFIGURATION
// ============================================================================

export async function updateSenderEmailSettings(data: {
  senderEmail: string;
  senderName?: string;
  customDomain?: string;
  doubleOptInEnabled?: boolean;
}): Promise<ActionResult<{ isPublicDomain: boolean }>> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    await enforcePermission(storeId, userId, "settings.manage_receipt_settings");

    const email = data.senderEmail.trim().toLowerCase();
    if (!email || !email.includes("@")) {
      return { success: false, error: "Please enter a valid sender email address." };
    }

    const domain = email.split("@")[1] || "";
    const publicDomains = [
      "gmail.com",
      "yahoo.com",
      "hotmail.com",
      "outlook.com",
      "icloud.com",
      "aol.com",
      "live.com",
      "msn.com",
    ];
    const isPublicDomain = publicDomains.includes(domain);

    const updatePayload: Record<string, any> = {
      sender_email: email,
      sender_name: data.senderName?.trim() || null,
      custom_domain: data.customDomain?.trim() || null,
      custom_domain_verified: !isPublicDomain && Boolean(data.customDomain),
      updated_at: new Date().toISOString(),
    };

    if (data.doubleOptInEnabled !== undefined) {
      updatePayload.double_opt_in_enabled = Boolean(data.doubleOptInEnabled);
    }

    // 1. Try dedicated table
    try {
      await supabase
        .from("store_notification_settings")
        .update(updatePayload)
        .eq("store_id", storeId);
    } catch {
      // Ignore table error
    }

    // 2. Persist to theme_config
    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    tc.notification_settings = {
      ...(tc.notification_settings || getDefaultNotificationSettings(storeId)),
      ...updatePayload,
    };

    await supabase
      .from("stores")
      .update({ theme_config: tc, updated_at: new Date().toISOString() })
      .eq("id", storeId);

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "notifications.sender_updated",
      description: `Sender email updated to ${email}${isPublicDomain ? " (using managed fallback mailer)" : ""}.`,
      scope: "Store",
    });

    revalidatePath("/dashboard/settings/notifications");
    return { success: true, data: { isPublicDomain } };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to save sender email." };
  }
}

// ============================================================================
// 3. TEMPLATE MANAGEMENT
// ============================================================================

export async function toggleNotificationTemplate(
  templateId: string,
  isEnabled: boolean
): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    await enforcePermission(storeId, userId, "settings.manage_receipt_settings");

    try {
      await supabase
        .from("store_notification_templates")
        .update({
          is_enabled: isEnabled,
          updated_at: new Date().toISOString(),
        })
        .eq("id", templateId)
        .eq("store_id", storeId);
    } catch {
      // Ignore table error
    }

    // Persist to theme_config
    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    const templates: StoreNotificationTemplate[] = tc.notification_templates || getDefaultNotificationTemplates(storeId);
    const idx = templates.findIndex((t) => t.id === templateId);
    if (idx >= 0) {
      templates[idx] = { ...templates[idx], is_enabled: isEnabled, updated_at: new Date().toISOString() };
      tc.notification_templates = templates;
      await supabase
        .from("stores")
        .update({ theme_config: tc, updated_at: new Date().toISOString() })
        .eq("id", storeId);
    }

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "notifications.template_toggled",
      description: `Notification template status changed to ${isEnabled ? "enabled" : "disabled"}.`,
      scope: "Store",
    });

    revalidatePath("/dashboard/settings/notifications");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to toggle template." };
  }
}

export async function updateNotificationTemplate(
  templateId: string,
  data: {
    emailSubject: string;
    emailBodyTemplate: string;
    smsBodyTemplate?: string;
  }
): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    await enforcePermission(storeId, userId, "settings.manage_receipt_settings");

    if (!data.emailSubject.trim()) {
      return { success: false, error: "Email subject line is required." };
    }
    if (!data.emailBodyTemplate.trim()) {
      return { success: false, error: "Email template content cannot be empty." };
    }

    const subjectVal = validateTemplateSyntax(data.emailSubject);
    if (!subjectVal.valid) {
      return {
        success: false,
        error: `Syntax error in subject line: ${subjectVal.errors.join("; ")}`,
      };
    }

    const bodyVal = validateTemplateSyntax(data.emailBodyTemplate);
    if (!bodyVal.valid) {
      return {
        success: false,
        error: `Syntax error in body template: ${bodyVal.errors.join("; ")}`,
      };
    }

    const updatePayload = {
      email_subject: data.emailSubject.trim(),
      email_body_template: data.emailBodyTemplate.trim(),
      sms_body_template: data.smsBodyTemplate?.trim() || null,
      is_customized: true,
      updated_at: new Date().toISOString(),
    };

    try {
      await supabase
        .from("store_notification_templates")
        .update(updatePayload)
        .eq("id", templateId)
        .eq("store_id", storeId);
    } catch {
      // Ignore table error
    }

    // Persist to theme_config
    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    const templates: StoreNotificationTemplate[] = tc.notification_templates || getDefaultNotificationTemplates(storeId);
    const idx = templates.findIndex((t) => t.id === templateId);
    if (idx >= 0) {
      templates[idx] = { ...templates[idx], ...updatePayload };
      tc.notification_templates = templates;
      await supabase
        .from("stores")
        .update({ theme_config: tc, updated_at: new Date().toISOString() })
        .eq("id", storeId);
    }

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "notifications.template_edited",
      description: "Notification template contents updated.",
      scope: "Store",
    });

    revalidatePath("/dashboard/settings/notifications");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to update template." };
  }
}

// ============================================================================
// 4. STAFF RECIPIENTS & SCHEDULE
// ============================================================================

export async function updateStaffSummarySchedule(
  enabled: boolean,
  schedule: string
): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    try {
      await supabase
        .from("store_notification_settings")
        .update({
          staff_order_summary_enabled: Boolean(enabled),
          staff_order_summary_schedule: schedule,
          updated_at: new Date().toISOString(),
        })
        .eq("store_id", storeId);
    } catch {
      // Ignore table error
    }

    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    tc.notification_settings = {
      ...(tc.notification_settings || getDefaultNotificationSettings(storeId)),
      staff_order_summary_enabled: Boolean(enabled),
      staff_order_summary_schedule: schedule,
      updated_at: new Date().toISOString(),
    };

    await supabase
      .from("stores")
      .update({ theme_config: tc, updated_at: new Date().toISOString() })
      .eq("id", storeId);

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "staff_notifications.schedule_updated",
      description: `Staff weekly order summary schedule set to ${schedule}.`,
      scope: "Store",
    });

    revalidatePath("/dashboard/settings/notifications");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to update schedule." };
  }
}

export async function saveStaffRecipient(data: {
  id?: string;
  eventType: string;
  recipientType: StaffRecipientType;
  recipientTarget: string;
  recipientName?: string;
  orderScope: StaffRecipientScope;
  isEnabled: boolean;
}): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    await enforcePermission(storeId, userId, "settings.manage_receipt_settings");

    if (!data.recipientTarget.trim()) {
      return { success: false, error: "Recipient destination (email, phone, or device) is required." };
    }

    const payload = {
      store_id: storeId,
      event_type: data.eventType,
      recipient_type: data.recipientType,
      recipient_target: data.recipientTarget.trim(),
      recipient_name: data.recipientName?.trim() || null,
      order_scope: data.orderScope,
      is_enabled: Boolean(data.isEnabled),
      updated_at: new Date().toISOString(),
    };

    try {
      if (data.id) {
        await supabase
          .from("store_staff_notification_recipients")
          .update(payload)
          .eq("id", data.id)
          .eq("store_id", storeId);
      } else {
        await supabase.from("store_staff_notification_recipients").insert(payload);
      }
    } catch {
      // Ignore table error
    }

    // Persist to theme_config
    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    const recipients: StoreStaffRecipient[] = tc.staff_recipients && Array.isArray(tc.staff_recipients)
      ? [...tc.staff_recipients]
      : [];

    if (data.id) {
      const idx = recipients.findIndex((r) => r.id === data.id);
      if (idx >= 0) {
        recipients[idx] = { ...recipients[idx], ...payload, id: data.id } as StoreStaffRecipient;
      }
    } else {
      recipients.push({
        ...payload,
        id: `rec_${Date.now()}`,
        created_at: new Date().toISOString(),
      } as StoreStaffRecipient);
    }

    tc.staff_recipients = recipients;
    await supabase
      .from("stores")
      .update({ theme_config: tc, updated_at: new Date().toISOString() })
      .eq("id", storeId);

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "staff_notifications.recipient_saved",
      description: `Staff recipient for ${data.eventType} (${data.recipientTarget}) saved.`,
      scope: "Store",
    });

    revalidatePath("/dashboard/settings/notifications");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to save staff recipient." };
  }
}

export async function deleteStaffRecipient(id: string): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    await enforcePermission(storeId, userId, "settings.manage_receipt_settings");

    try {
      await supabase
        .from("store_staff_notification_recipients")
        .delete()
        .eq("id", id)
        .eq("store_id", storeId);
    } catch {
      // Ignore table error
    }

    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    const recipients: StoreStaffRecipient[] = tc.staff_recipients && Array.isArray(tc.staff_recipients)
      ? [...tc.staff_recipients]
      : [];

    tc.staff_recipients = recipients.filter((r) => r.id !== id);

    await supabase
      .from("stores")
      .update({ theme_config: tc, updated_at: new Date().toISOString() })
      .eq("id", storeId);

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "staff_notifications.recipient_deleted",
      description: "Staff notification recipient removed.",
      scope: "Store",
    });

    revalidatePath("/dashboard/settings/notifications");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to delete recipient." };
  }
}

// ============================================================================
// 5. WEBHOOK MANAGEMENT
// ============================================================================

export async function saveWebhook(data: {
  id?: string;
  topic: string;
  address: string;
  format: "json" | "xml";
}): Promise<ActionResult<{ secretKey: string }>> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    await enforcePermission(storeId, userId, "settings.manage_receipt_settings");

    const url = data.address.trim();
    if (!url || (!url.startsWith("http://") && !url.startsWith("https://"))) {
      return { success: false, error: "Please enter a valid HTTP or HTTPS endpoint URL." };
    }

    const secretKey = "whsec_" + crypto.randomBytes(24).toString("hex");

    // Try table
    try {
      if (data.id) {
        await supabase
          .from("store_webhooks")
          .update({
            topic: data.topic,
            address: url,
            format: data.format,
            updated_at: new Date().toISOString(),
          })
          .eq("id", data.id)
          .eq("store_id", storeId);
      } else {
        await supabase
          .from("store_webhooks")
          .insert({
            store_id: storeId,
            topic: data.topic,
            address: url,
            format: data.format,
            secret_key: secretKey,
            is_active: true,
          });
      }
    } catch {
      // Ignore table error
    }

    // Persist to theme_config
    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    const webhooks: StoreWebhook[] = tc.webhooks && Array.isArray(tc.webhooks) ? [...tc.webhooks] : [];

    if (data.id) {
      const idx = webhooks.findIndex((w) => w.id === data.id);
      if (idx >= 0) {
        webhooks[idx] = {
          ...webhooks[idx],
          topic: data.topic,
          address: url,
          format: data.format,
          updated_at: new Date().toISOString(),
        };
      }
    } else {
      webhooks.push({
        id: `wh_${Date.now()}`,
        store_id: storeId,
        topic: data.topic,
        address: url,
        format: data.format,
        api_version: "2026-04",
        secret_key: secretKey,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    }

    tc.webhooks = webhooks;
    await supabase
      .from("stores")
      .update({ theme_config: tc, updated_at: new Date().toISOString() })
      .eq("id", storeId);

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "webhooks.created",
      description: `Webhook subscribed to topic "${data.topic}" targeting ${url}.`,
      scope: "Store",
    });

    revalidatePath("/dashboard/settings/notifications");
    return { success: true, data: { secretKey } };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to save webhook." };
  }
}

export async function deleteWebhook(id: string): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    await enforcePermission(storeId, userId, "settings.manage_receipt_settings");

    try {
      await supabase
        .from("store_webhooks")
        .delete()
        .eq("id", id)
        .eq("store_id", storeId);
    } catch {
      // Ignore table error
    }

    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    const webhooks: StoreWebhook[] = tc.webhooks && Array.isArray(tc.webhooks) ? [...tc.webhooks] : [];
    tc.webhooks = webhooks.filter((w) => w.id !== id);

    await supabase
      .from("stores")
      .update({ theme_config: tc, updated_at: new Date().toISOString() })
      .eq("id", storeId);

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "webhooks.deleted",
      description: "Webhook subscription deleted.",
      scope: "Store",
    });

    revalidatePath("/dashboard/settings/notifications");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to delete webhook." };
  }
}

export async function testWebhookPing(
  webhookId: string
): Promise<ActionResult<{ statusCode: number; latencyMs: number; responsePreview: string }>> {
  try {
    const { storeId, client: supabase } = await getStoreAndClient();

    let targetWebhook: StoreWebhook | null = null;

    try {
      const { data: wh } = await supabase
        .from("store_webhooks")
        .select("*")
        .eq("id", webhookId)
        .eq("store_id", storeId)
        .single();
      if (wh) targetWebhook = wh as StoreWebhook;
    } catch {
      // Ignore table error
    }

    if (!targetWebhook) {
      const { data: store } = await supabase
        .from("stores")
        .select("theme_config")
        .eq("id", storeId)
        .single();
      const tc = (store?.theme_config || {}) as Record<string, any>;
      const webhooks: StoreWebhook[] = tc.webhooks || [];
      targetWebhook = webhooks.find((w) => w.id === webhookId) || null;
    }

    if (!targetWebhook) return { success: false, error: "Webhook not found." };

    const testPayload = {
      event: "ping",
      topic: targetWebhook.topic,
      store_id: storeId,
      timestamp: new Date().toISOString(),
      sample_data: {
        order_number: 1042,
        order_code: "#1042",
        total_price: 4999.0,
        currency: "PKR",
      },
    };

    const payloadString = JSON.stringify(testPayload);
    const signature = crypto
      .createHmac("sha256", targetWebhook.secret_key || "test_secret")
      .update(payloadString)
      .digest("hex");

    const startTime = Date.now();
    let statusCode = 0;
    let responseText = "";
    let isSuccess = false;
    let errMsg = null;

    try {
      const res = await fetch(targetWebhook.address, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-AxesHub-Topic": targetWebhook.topic,
          "X-AxesHub-Hmac-SHA256": signature,
          "User-Agent": "AxesHub-Webhook-Delivery/1.0",
        },
        body: payloadString,
        signal: AbortSignal.timeout(8000),
      });

      statusCode = res.status;
      isSuccess = res.ok;
      responseText = (await res.text()).slice(0, 500);
    } catch (e: any) {
      errMsg = e.message || "Connection timed out or network error";
      statusCode = 504;
    }

    const latencyMs = Date.now() - startTime;

    revalidatePath("/dashboard/settings/notifications");

    return {
      success: true,
      data: {
        statusCode,
        latencyMs,
        responsePreview: responseText || errMsg || `Status code ${statusCode}`,
      },
    };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to trigger webhook test." };
  }
}
