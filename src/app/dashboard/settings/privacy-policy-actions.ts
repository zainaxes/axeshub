"use server";

import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { revalidatePath } from "next/cache";
import { enforcePermission } from "@/lib/settings/rbac";
import { dispatchDomainEvent } from "@/lib/events/domain-events";
import {
  StorePrivacySettings,
  StorePolicy,
  StorePolicyRule,
  StorePushPreferences,
  CollaboratorSecuritySettings,
  StoreCollaboratorRequest,
  PolicyType,
  PolicyStatus,
} from "@/lib/settings/privacy-policy-types";

// ==============================================================================
// AUDIT LOGGING HELPER (Task 79)
// ==============================================================================
async function logAuditActivity(
  supabase: any,
  storeId: string,
  actorName: string,
  actorEmail: string,
  eventType: string,
  description: string,
  scope: string = "Store",
  metadata: Record<string, any> = {}
) {
  try {
    await supabase.from("user_activity_logs").insert({
      store_id: storeId,
      actor_name: actorName || "Store Administrator",
      actor_email: actorEmail || "",
      event_type: eventType,
      description: description,
      scope: scope,
      metadata: metadata,
      created_at: new Date().toISOString(),
    });
  } catch (e) {
    console.error("Audit logging warning:", e);
  }
}

// ==============================================================================
// PRIVACY SETTINGS ACTIONS (Tasks 61-65)
// ==============================================================================

export async function getStorePrivacySettings(): Promise<{
  success: boolean;
  data?: StorePrivacySettings;
  error?: string;
}> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized access" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    // Fetch existing settings
    let { data, error } = await supabase
      .from("store_privacy_settings")
      .select("*")
      .eq("store_id", ctx.storeId)
      .maybeSingle();

    if (!data) {
      // Seed default store policies & privacy settings
      await supabase.rpc("seed_default_store_policies", { p_store_id: ctx.storeId });

      const res = await supabase
        .from("store_privacy_settings")
        .select("*")
        .eq("store_id", ctx.storeId)
        .maybeSingle();

      data = res.data;
    }

    if (!data) {
      // Fallback default structure
      data = {
        store_id: ctx.storeId,
        privacy_policy_status: "automated",
        cookie_banner_enabled: true,
        cookie_banner_status: "automated",
        cookie_banner_regions: ["EU", "EEA", "UK", "CA"],
        cookie_banner_position: "bottom",
        data_sharing_opt_out_enabled: true,
        data_sharing_opt_out_status: "automated",
        data_sharing_opt_out_regions: ["US-CA", "US-VA", "US-CO", "US-CT", "US-UT"],
        network_intelligence_enabled: true,
        marketing_email_checkout_enabled: true,
        marketing_sms_checkout_enabled: true,
        marketing_double_opt_in_enabled: false,
        marketing_consent_tracking_enabled: true,
      };
    }

    return { success: true, data };
  } catch (err: any) {
    console.error("getStorePrivacySettings error:", err);
    return { success: false, error: err?.message || "Failed to fetch privacy settings" };
  }
}

export async function updateStorePrivacySettings(
  updates: Partial<StorePrivacySettings>
): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized access" };

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(ctx.storeId, ctx.userId, "settings.manage_receipt_settings");

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const payload = {
      ...updates,
      store_id: ctx.storeId,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from("store_privacy_settings")
      .upsert(payload, { onConflict: "store_id" });

    if (error) throw error;

    // Also sync network intelligence flag to stores table
    if (typeof updates.network_intelligence_enabled === "boolean") {
      await supabase
        .from("stores")
        .update({ network_intelligence_enabled: updates.network_intelligence_enabled })
        .eq("id", ctx.storeId);
    }

    // Audit log (Task 79)
    await logAuditActivity(
      supabase,
      ctx.storeId,
      ctx.userEmail?.split("@")[0] || "Administrator",
      ctx.userEmail || "",
      "privacy_settings_updated",
      "Customer privacy and cookie compliance settings were updated.",
      "Store",
      { updates }
    );

    revalidatePath("/dashboard/settings/privacy");
    return { success: true };
  } catch (err: any) {
    console.error("updateStorePrivacySettings error:", err);
    return { success: false, error: err?.message || "Failed to update privacy settings" };
  }
}

// ==============================================================================
// WRITTEN POLICIES ACTIONS (Tasks 61, 67, 68)
// ==============================================================================

export async function getStorePolicies(): Promise<{
  success: boolean;
  data?: StorePolicy[];
  error?: string;
}> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized access" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    let { data, error } = await supabase
      .from("store_policies")
      .select("*")
      .eq("store_id", ctx.storeId)
      .order("created_at", { ascending: true });

    if (!data || data.length === 0) {
      await supabase.rpc("seed_default_store_policies", { p_store_id: ctx.storeId });

      const res = await supabase
        .from("store_policies")
        .select("*")
        .eq("store_id", ctx.storeId)
        .order("created_at", { ascending: true });

      data = res.data;
    }

    return { success: true, data: data || [] };
  } catch (err: any) {
    console.error("getStorePolicies error:", err);
    return { success: false, error: err?.message || "Failed to fetch store policies" };
  }
}

export async function saveStorePolicy(payload: {
  policy_type: PolicyType;
  title: string;
  content: string;
  status: PolicyStatus;
  is_automated: boolean;
  show_in_footer: boolean;
  show_at_checkout: boolean;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized access" };

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(ctx.storeId, ctx.userId, "settings.manage_receipt_settings");

    if (!payload.title?.trim()) {
      return { success: false, error: "Policy title cannot be empty" };
    }

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const { error } = await supabase
      .from("store_policies")
      .upsert(
        {
          store_id: ctx.storeId,
          policy_type: payload.policy_type,
          title: payload.title,
          content: payload.content || "",
          status: payload.status,
          is_automated: payload.is_automated,
          show_in_footer: payload.show_in_footer,
          show_at_checkout: payload.show_at_checkout,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "store_id,policy_type" }
      );

    if (error) throw error;

    // Task 83: Dispatch policies.published event if published
    if (payload.status === "published") {
      dispatchDomainEvent({
        storeId: ctx.storeId,
        topic: "policies.published",
        metadata: {
          policyType: payload.policy_type,
          title: payload.title,
        },
      }).catch(() => {});
    }

    // Audit log (Task 79)
    await logAuditActivity(
      supabase,
      ctx.storeId,
      ctx.userEmail?.split("@")[0] || "Administrator",
      ctx.userEmail || "",
      "policy_updated",
      `Policy "${payload.title}" status changed to ${payload.status.toUpperCase()}.`,
      "Store",
      { policy_type: payload.policy_type, status: payload.status }
    );

    revalidatePath("/dashboard/settings/policies");
    revalidatePath("/dashboard/settings/privacy");
    return { success: true };
  } catch (err: any) {
    console.error("saveStorePolicy error:", err);
    return { success: false, error: err?.message || "Failed to save policy" };
  }
}

export async function generatePolicyTemplate(
  policyType: PolicyType
): Promise<{ success: boolean; content?: string; error?: string }> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized access" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);
    const { data: store } = await supabase
      .from("stores")
      .select("name, contact_email, country")
      .eq("id", ctx.storeId)
      .single();

    const storeName = store?.name || "Our Store";
    const storeEmail = store?.contact_email || "support@example.com";
    const country = store?.country || "United States";

    let template = "";

    switch (policyType) {
      case "return_refund":
        template = `# Return & Refund Policy\n\n` +
          `We have a 30-day return policy, which means you have 30 days after receiving your item to request a return.\n\n` +
          `### Eligibility\n` +
          `- Items must be in original condition, unworn, unwashed, and in original packaging.\n` +
          `- Receipt or valid order number is required.\n\n` +
          `### Return Process\n` +
          `Initiate your self-service return directly through your customer account portal or email us at ${storeEmail}.\n\n` +
          `### Refunds\n` +
          `Approved refunds are credited to your original payment method or issued as store credit within 5-7 business days.`;
        break;

      case "privacy":
        template = `# Privacy Policy\n\n` +
          `This Privacy Policy describes how ${storeName} collects, uses, and protects your personal information when browsing or placing orders on our website.\n\n` +
          `### Information We Collect\n` +
          `We collect order details, shipping addresses, email addresses, and phone numbers exclusively to fulfill purchases, process transactions, and communicate order updates.\n\n` +
          `### Your Rights\n` +
          `You have the right to inspect, update, or request deletion of your personal data at any time by contacting ${storeEmail}.`;
        break;

      case "terms_of_service":
        template = `# Terms of Service\n\n` +
          `### Agreement\n` +
          `By accessing or shopping at ${storeName}, you agree to be bound by these Terms of Service.\n\n` +
          `### Product Availability & Pricing\n` +
          `Prices for our products are subject to change without notice. We reserve the right to limit sales quantities or cancel orders with inaccurate pricing.\n\n` +
          `### Governing Law\n` +
          `These Terms shall be governed by and construed in accordance with the laws of ${country}.`;
        break;

      case "shipping":
        template = `# Shipping Policy\n\n` +
          `### Order Processing\n` +
          `All orders are dispatched within 1-2 business days from confirmation.\n\n` +
          `### Delivery Timelines & Rates\n` +
          `- Standard Delivery: 3-5 business days.\n` +
          `- Express Courier: 1-2 business days.\n` +
          `Shipping fees are dynamically calculated and confirmed during checkout before payment capture.\n\n` +
          `### Tracking\n` +
          `You will receive an automated shipping notification with live courier tracking upon dispatch.`;
        break;

      case "contact_information":
        template = `# Contact Information\n\n` +
          `**Store Name:** ${storeName}\n` +
          `**Customer Inquiries:** ${storeEmail}\n` +
          `**Support Hours:** Monday to Friday, 9:00 AM - 6:00 PM\n` +
          `**Headquarters:** ${country}`;
        break;

      case "legal_notice":
        template = `# Legal Notice\n\n` +
          `All brand trademarks, trade names, visual logos, and copyright materials displayed on this site are the property of ${storeName}.\n` +
          `Unauthorized copying, distribution, or reverse-engineering of site assets is strictly prohibited under international copyright conventions.`;
        break;
    }

    return { success: true, content: template };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to generate policy template" };
  }
}

// ==============================================================================
// DEFAULT POLICY RULES ACTIONS (Task 66)
// ==============================================================================

export async function getStorePolicyRules(): Promise<{
  success: boolean;
  data?: StorePolicyRule[];
  error?: string;
}> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized access" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const { data, error } = await supabase
      .from("store_policy_rules")
      .select("*")
      .eq("store_id", ctx.storeId)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return { success: true, data: data || [] };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to fetch policy rules" };
  }
}

export async function saveStorePolicyRule(
  rule: Partial<StorePolicyRule>
): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized access" };

    if (!rule.rule_name?.trim()) {
      return { success: false, error: "Rule name is required" };
    }

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const payload = {
      store_id: ctx.storeId,
      rule_name: rule.rule_name.trim(),
      rule_type: rule.rule_type || "return_window",
      window_days: rule.window_days ?? 30,
      fee_type: rule.fee_type || "free",
      fee_amount: rule.fee_amount ?? 0,
      conditions: rule.conditions || {},
      is_active: rule.is_active ?? true,
      updated_at: new Date().toISOString(),
    };

    if (rule.id) {
      const { error } = await supabase
        .from("store_policy_rules")
        .update(payload)
        .eq("id", rule.id)
        .eq("store_id", ctx.storeId);
      if (error) throw error;
    } else {
      const { error } = await supabase.from("store_policy_rules").insert(payload);
      if (error) throw error;
    }

    // Audit log (Task 79)
    await logAuditActivity(
      supabase,
      ctx.storeId,
      ctx.userEmail?.split("@")[0] || "Administrator",
      ctx.userEmail || "",
      "policy_rule_saved",
      `Policy rule "${rule.rule_name}" was ${rule.id ? "updated" : "created"}.`,
      "Store"
    );

    revalidatePath("/dashboard/settings/policies");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to save policy rule" };
  }
}

export async function deleteStorePolicyRule(
  ruleId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized access" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const { error } = await supabase
      .from("store_policy_rules")
      .delete()
      .eq("id", ruleId)
      .eq("store_id", ctx.storeId);

    if (error) throw error;

    await logAuditActivity(
      supabase,
      ctx.storeId,
      ctx.userEmail?.split("@")[0] || "Administrator",
      ctx.userEmail || "",
      "policy_rule_deleted",
      `Policy rule ID ${ruleId} was removed.`,
      "Store"
    );

    revalidatePath("/dashboard/settings/policies");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to delete policy rule" };
  }
}

// ==============================================================================
// PUSH PREFERENCES & SOUNDS ACTIONS (Tasks 69-72)
// ==============================================================================

export async function getStorePushPreferences(): Promise<{
  success: boolean;
  data?: StorePushPreferences;
  error?: string;
}> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized access" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    let { data, error } = await supabase
      .from("store_push_preferences")
      .select("*")
      .eq("store_id", ctx.storeId)
      .maybeSingle();

    if (!data) {
      data = {
        store_id: ctx.storeId,
        critical_alerts_enabled: true,
        fulfillments_enabled: true,
        new_orders_enabled: true,
        setup_tips_enabled: true,
        timeline_mentions_enabled: true,
        sounds_installed: true,
        sound_package_name: "zedhub_chime",
        security_updates_enabled: true,
        mfa_notifications_enabled: true,
      };

      await supabase.from("store_push_preferences").insert(data);
    }

    return { success: true, data };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to fetch push preferences" };
  }
}

export async function updateStorePushPreferences(
  updates: Partial<StorePushPreferences>
): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized access" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const payload = {
      ...updates,
      store_id: ctx.storeId,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from("store_push_preferences")
      .upsert(payload, { onConflict: "store_id" });

    if (error) throw error;

    revalidatePath("/dashboard/settings/notifications");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to update push preferences" };
  }
}

// ==============================================================================
// COLLABORATOR CODES & ACCESS ACTIONS (Tasks 75-78)
// ==============================================================================

export async function getCollaboratorSettings(): Promise<{
  success: boolean;
  data?: CollaboratorSecuritySettings;
  error?: string;
}> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized access" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const { data: store, error } = await supabase
      .from("stores")
      .select("name, collaborator_request_code, collaborator_code_required, collaborator_requests_enabled")
      .eq("id", ctx.storeId)
      .single();

    if (error) throw error;

    let code = store?.collaborator_request_code;
    if (!code) {
      code = Math.floor(1000 + Math.random() * 9000).toString();
      await supabase
        .from("stores")
        .update({ collaborator_request_code: code })
        .eq("id", ctx.storeId);
    }

    return {
      success: true,
      data: {
        store_name: store?.name || "My Store",
        collaborator_request_code: code,
        collaborator_code_required: store?.collaborator_code_required ?? true,
        collaborator_requests_enabled: store?.collaborator_requests_enabled ?? true,
      },
    };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to fetch collaborator settings" };
  }
}

export async function generateCollaboratorCode(): Promise<{
  success: boolean;
  code?: string;
  error?: string;
}> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized access" };

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(ctx.storeId, ctx.userId, "settings.switch_device_location");

    const newCode = Math.floor(1000 + Math.random() * 9000).toString();

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const { error } = await supabase
      .from("stores")
      .update({
        collaborator_request_code: newCode,
        collaborator_requests_enabled: true,
      })
      .eq("id", ctx.storeId);

    if (error) throw error;

    await logAuditActivity(
      supabase,
      ctx.storeId,
      ctx.userEmail?.split("@")[0] || "Administrator",
      ctx.userEmail || "",
      "collaborator_code_regenerated",
      `New 4-digit collaborator access code was generated (${newCode}).`,
      "Security"
    );

    revalidatePath("/dashboard/settings/security");
    return { success: true, code: newCode };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to generate collaborator code" };
  }
}

export async function deleteCollaboratorCode(): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized access" };

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(ctx.storeId, ctx.userId, "settings.switch_device_location");

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const { error } = await supabase
      .from("stores")
      .update({
        collaborator_request_code: "",
        collaborator_requests_enabled: false,
      })
      .eq("id", ctx.storeId);

    if (error) throw error;

    await logAuditActivity(
      supabase,
      ctx.storeId,
      ctx.userEmail?.split("@")[0] || "Administrator",
      ctx.userEmail || "",
      "collaborator_code_invalidated",
      "Collaborator access code was invalidated and partner requests disabled.",
      "Security"
    );

    revalidatePath("/dashboard/settings/security");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to invalidate collaborator code" };
  }
}

export async function getCollaboratorRequests(): Promise<{
  success: boolean;
  data?: StoreCollaboratorRequest[];
  error?: string;
}> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized access" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const { data, error } = await supabase
      .from("store_collaborator_requests")
      .select("*")
      .eq("store_id", ctx.storeId)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return { success: true, data: data || [] };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to fetch collaborator requests" };
  }
}

export async function reviewCollaboratorRequest(
  requestId: string,
  decision: "approved" | "rejected" | "revoked"
): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized access" };

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(ctx.storeId, ctx.userId, "settings.switch_device_location");

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    // Retrieve request
    const { data: request, error: reqErr } = await supabase
      .from("store_collaborator_requests")
      .select("*")
      .eq("id", requestId)
      .eq("store_id", ctx.storeId)
      .single();

    if (reqErr || !request) return { success: false, error: "Request not found" };

    // Update status
    const { error: updErr } = await supabase
      .from("store_collaborator_requests")
      .update({
        status: decision,
        reviewed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", requestId);

    if (updErr) throw updErr;

    // If approved, create or link a staff record with the collaborator flag!
    if (decision === "approved") {
      // Find role matching requested_roles[0] or default to Online store editor
      const roleName = request.requested_roles?.[0] || "Online store editor";
      const { data: role } = await supabase
        .from("store_roles")
        .select("id")
        .eq("store_id", ctx.storeId)
        .ilike("name", `%${roleName}%`)
        .maybeSingle();

      await supabase.from("store_staff").insert({
        store_id: ctx.storeId,
        display_name: request.applicant_name,
        email: request.applicant_email,
        staff_type: "admin",
        role_id: role?.id || null,
        is_active: true,
      });
    } else if (decision === "revoked") {
      // Deactivate staff record associated with this collaborator email
      await supabase
        .from("store_staff")
        .update({ is_active: false })
        .eq("store_id", ctx.storeId)
        .eq("email", request.applicant_email);
    }

    // Audit log (Task 79)
    await logAuditActivity(
      supabase,
      ctx.storeId,
      ctx.userEmail?.split("@")[0] || "Administrator",
      ctx.userEmail || "",
      `collaborator_${decision}`,
      `Collaborator request from ${request.applicant_email} (${request.applicant_name}) was ${decision}.`,
      "Security",
      { applicant_email: request.applicant_email, decision }
    );

    revalidatePath("/dashboard/settings/security");
    revalidatePath("/dashboard/settings/users");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to update collaborator request" };
  }
}
