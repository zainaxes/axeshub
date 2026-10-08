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
// 1. DATA LOADERS & PROACTIVE SEEDERS (Tasks 43 - 60)
// ============================================================================

export async function getNotificationsData(storeId: string): Promise<{
  settings: StoreNotificationSettings;
  templates: StoreNotificationTemplate[];
  staffRecipients: StoreStaffRecipient[];
  webhooks: StoreWebhook[];
  recentDeliveries: StoreWebhookDelivery[];
}> {
  const adminClient = createAdminClient();

  // Proactively run seeder if templates are missing
  const { count } = await adminClient
    .from("store_notification_templates")
    .select("id", { count: "exact", head: true })
    .eq("store_id", storeId);

  if (!count || count === 0) {
    try {
      await adminClient.rpc("seed_default_notifications_and_templates", {
        p_store_id: storeId,
      });
    } catch (e) {
      console.warn("Could not call seed_default_notifications_and_templates rpc:", e);
    }
  }

  // 1. Fetch settings
  let { data: settings } = await adminClient
    .from("store_notification_settings")
    .select("*")
    .eq("store_id", storeId)
    .maybeSingle();

  if (!settings) {
    const { data: created } = await adminClient
      .from("store_notification_settings")
      .insert({
        store_id: storeId,
        sender_email: "notifications@zedhub.com",
        fallback_sending_identity: "store-mailer@notifications.zedhub.com",
      })
      .select("*")
      .single();
    settings = created;
  }

  // 2. Fetch templates
  const { data: templates } = await adminClient
    .from("store_notification_templates")
    .select("*")
    .eq("store_id", storeId)
    .order("category", { ascending: true })
    .order("title", { ascending: true });

  // 3. Fetch staff recipients
  const { data: staffRecipients } = await adminClient
    .from("store_staff_notification_recipients")
    .select("*")
    .eq("store_id", storeId)
    .order("created_at", { ascending: true });

  // 4. Fetch webhooks
  const { data: webhooks } = await adminClient
    .from("store_webhooks")
    .select("*")
    .eq("store_id", storeId)
    .order("created_at", { ascending: false });

  // 5. Fetch recent webhook deliveries
  const { data: recentDeliveries } = await adminClient
    .from("store_webhook_deliveries")
    .select("*")
    .eq("store_id", storeId)
    .order("created_at", { ascending: false })
    .limit(20);

  return {
    settings: settings as StoreNotificationSettings,
    templates: (templates || []) as StoreNotificationTemplate[],
    staffRecipients: (staffRecipients || []) as StoreStaffRecipient[],
    webhooks: (webhooks || []) as StoreWebhook[],
    recentDeliveries: (recentDeliveries || []) as StoreWebhookDelivery[],
  };
}

// ============================================================================
// 2. SENDER EMAIL CONFIGURATION (Task 43)
// ============================================================================

export async function updateSenderEmailSettings(data: {
  senderEmail: string;
  senderName?: string;
  customDomain?: string;
  doubleOptInEnabled?: boolean;
}): Promise<ActionResult<{ isPublicDomain: boolean }>> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    // Task 81: Enforce RBAC permission server-side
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

    const { error } = await supabase
      .from("store_notification_settings")
      .update(updatePayload)
      .eq("store_id", storeId);

    if (error) return { success: false, error: error.message };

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
// 3. TEMPLATE MANAGEMENT (Tasks 45 - 56, 59)
// ============================================================================

export async function toggleNotificationTemplate(
  templateId: string,
  isEnabled: boolean
): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(storeId, userId, "settings.manage_receipt_settings");

    const { data: tpl, error } = await supabase
      .from("store_notification_templates")
      .update({
        is_enabled: isEnabled,
        updated_at: new Date().toISOString(),
      })
      .eq("id", templateId)
      .eq("store_id", storeId)
      .select("title")
      .single();

    if (error) return { success: false, error: error.message };

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "notifications.template_toggled",
      description: `Notification "${tpl?.title}" ${isEnabled ? "enabled" : "disabled"}.`,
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

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(storeId, userId, "settings.manage_receipt_settings");

    if (!data.emailSubject.trim()) {
      return { success: false, error: "Email subject line is required." };
    }
    if (!data.emailBodyTemplate.trim()) {
      return { success: false, error: "Email template content cannot be empty." };
    }

    // Task 92: Notification editor safety - validate bracket syntax and placeholder health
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

    const { data: tpl, error } = await supabase
      .from("store_notification_templates")
      .update({
        email_subject: data.emailSubject.trim(),
        email_body_template: data.emailBodyTemplate.trim(),
        sms_body_template: data.smsBodyTemplate?.trim() || null,
        is_customized: true,
        updated_at: new Date().toISOString(),
      })
      .eq("id", templateId)
      .eq("store_id", storeId)
      .select("title")
      .single();

    if (error) return { success: false, error: error.message };

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "notifications.template_edited",
      description: `Notification template "${tpl?.title}" updated.`,
      scope: "Store",
    });

    revalidatePath("/dashboard/settings/notifications");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to update template." };
  }
}

// ============================================================================
// 4. STAFF RECIPIENTS & SCHEDULE (Tasks 57, 58)
// ============================================================================

export async function updateStaffSummarySchedule(
  enabled: boolean,
  schedule: string
): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    const { error } = await supabase
      .from("store_notification_settings")
      .update({
        staff_order_summary_enabled: Boolean(enabled),
        staff_order_summary_schedule: schedule,
        updated_at: new Date().toISOString(),
      })
      .eq("store_id", storeId);

    if (error) return { success: false, error: error.message };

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

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(storeId, userId, "settings.manage_receipt_settings");

    if (!data.recipientTarget.trim()) {
      return { success: false, error: "Recipient destination (email, phone, or device) is required." };
    }

    if (data.id) {
      const { error } = await supabase
        .from("store_staff_notification_recipients")
        .update({
          event_type: data.eventType,
          recipient_type: data.recipientType,
          recipient_target: data.recipientTarget.trim(),
          recipient_name: data.recipientName?.trim() || null,
          order_scope: data.orderScope,
          is_enabled: Boolean(data.isEnabled),
          updated_at: new Date().toISOString(),
        })
        .eq("id", data.id)
        .eq("store_id", storeId);

      if (error) return { success: false, error: error.message };
    } else {
      const { error } = await supabase
        .from("store_staff_notification_recipients")
        .insert({
          store_id: storeId,
          event_type: data.eventType,
          recipient_type: data.recipientType,
          recipient_target: data.recipientTarget.trim(),
          recipient_name: data.recipientName?.trim() || null,
          order_scope: data.orderScope,
          is_enabled: Boolean(data.isEnabled),
        });

      if (error) return { success: false, error: error.message };
    }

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

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(storeId, userId, "settings.manage_receipt_settings");

    const { error } = await supabase
      .from("store_staff_notification_recipients")
      .delete()
      .eq("id", id)
      .eq("store_id", storeId);

    if (error) return { success: false, error: error.message };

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
// 5. WEBHOOK MANAGEMENT (Task 60)
// ============================================================================

export async function saveWebhook(data: {
  id?: string;
  topic: string;
  address: string;
  format: "json" | "xml";
}): Promise<ActionResult<{ secretKey: string }>> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(storeId, userId, "settings.manage_receipt_settings");

    const url = data.address.trim();
    if (!url || (!url.startsWith("http://") && !url.startsWith("https://"))) {
      return { success: false, error: "Please enter a valid HTTP or HTTPS endpoint URL." };
    }

    if (data.id) {
      const { data: updated, error } = await supabase
        .from("store_webhooks")
        .update({
          topic: data.topic,
          address: url,
          format: data.format,
          updated_at: new Date().toISOString(),
        })
        .eq("id", data.id)
        .eq("store_id", storeId)
        .select("secret_key")
        .single();

      if (error) return { success: false, error: error.message };

      revalidatePath("/dashboard/settings/notifications");
      return { success: true, data: { secretKey: updated.secret_key } };
    } else {
      const secretKey = "whsec_" + crypto.randomBytes(24).toString("hex");

      const { data: created, error } = await supabase
        .from("store_webhooks")
        .insert({
          store_id: storeId,
          topic: data.topic,
          address: url,
          format: data.format,
          secret_key: secretKey,
          is_active: true,
        })
        .select("secret_key")
        .single();

      if (error) return { success: false, error: error.message };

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
      return { success: true, data: { secretKey: created.secret_key } };
    }
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to save webhook." };
  }
}

export async function deleteWebhook(id: string): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(storeId, userId, "settings.manage_receipt_settings");

    const { error } = await supabase
      .from("store_webhooks")
      .delete()
      .eq("id", id)
      .eq("store_id", storeId);

    if (error) return { success: false, error: error.message };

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

    const { data: wh } = await supabase
      .from("store_webhooks")
      .select("*")
      .eq("id", webhookId)
      .eq("store_id", storeId)
      .single();

    if (!wh) return { success: false, error: "Webhook not found." };

    const testPayload = {
      event: "ping",
      topic: wh.topic,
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
      .createHmac("sha256", wh.secret_key)
      .update(payloadString)
      .digest("hex");

    const startTime = Date.now();
    let statusCode = 0;
    let responseText = "";
    let isSuccess = false;
    let errMsg = null;

    try {
      const res = await fetch(wh.address, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-ZedHub-Topic": wh.topic,
          "X-ZedHub-Hmac-SHA256": signature,
          "User-Agent": "ZedHub-Webhook-Delivery/1.0",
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

    // Log delivery
    await supabase.from("store_webhook_deliveries").insert({
      webhook_id: wh.id,
      store_id: storeId,
      event_type: "ping",
      status_code: statusCode,
      success: isSuccess,
      latency_ms: latencyMs,
      response_body: responseText || errMsg,
      error_message: errMsg,
    });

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
