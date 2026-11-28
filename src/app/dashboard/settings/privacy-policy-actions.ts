"use server";

import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { deleteManyStorageFiles } from "@/lib/storage";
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
// AUDIT LOGGING HELPER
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
  } catch {
    // Non-fatal audit log warning
  }
}

function getDefaultPrivacySettings(storeId: string): StorePrivacySettings {
  return {
    store_id: storeId,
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

// ==============================================================================
// PRIVACY SETTINGS ACTIONS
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

    // 1. Try dedicated table first
    try {
      const { data, error } = await supabase
        .from("store_privacy_settings")
        .select("*")
        .eq("store_id", ctx.storeId)
        .maybeSingle();

      if (!error && data) {
        return { success: true, data: data as StorePrivacySettings };
      }
    } catch {
      // Ignore table error
    }

    // 2. Fallback to stores.theme_config.privacy_settings
    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    const settings = tc.privacy_settings || getDefaultPrivacySettings(ctx.storeId);

    return { success: true, data: settings };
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

    await enforcePermission(ctx.storeId, ctx.userId, "settings.manage_receipt_settings");

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    // Try dedicated table
    try {
      const payload = {
        ...updates,
        store_id: ctx.storeId,
        updated_at: new Date().toISOString(),
      };
      await supabase
        .from("store_privacy_settings")
        .upsert(payload, { onConflict: "store_id" });
    } catch {
      // Ignore table error
    }

    // Persist to theme_config
    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    tc.privacy_settings = {
      ...(tc.privacy_settings || getDefaultPrivacySettings(ctx.storeId)),
      ...updates,
      updated_at: new Date().toISOString(),
    };

    await supabase
      .from("stores")
      .update({ theme_config: tc, updated_at: new Date().toISOString() })
      .eq("id", ctx.storeId);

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
// WRITTEN POLICIES ACTIONS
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

    // 1. Try dedicated table
    try {
      const { data, error } = await supabase
        .from("store_policies")
        .select("*")
        .eq("store_id", ctx.storeId)
        .order("created_at", { ascending: true });

      if (!error && data && data.length > 0) {
        return { success: true, data: data as StorePolicy[] };
      }
    } catch {
      // Ignore table error
    }

    // 2. Fallback to stores.theme_config.policies
    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    const policies: StorePolicy[] = tc.policies || [];

    return { success: true, data: policies };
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

    await enforcePermission(ctx.storeId, ctx.userId, "settings.manage_receipt_settings");

    if (!payload.title?.trim()) {
      return { success: false, error: "Policy title cannot be empty" };
    }

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    // 1. Try dedicated table
    try {
      await supabase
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
    } catch {
      // Ignore table error
    }

    // 2. Persist to theme_config.policies
    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    const policies: StorePolicy[] = tc.policies && Array.isArray(tc.policies) ? [...tc.policies] : [];

    const existingIdx = policies.findIndex((p) => p.policy_type === payload.policy_type);
    const updatedPolicy: StorePolicy = {
      id: existingIdx >= 0 ? policies[existingIdx].id : `pol_${payload.policy_type}_${ctx.storeId}`,
      store_id: ctx.storeId,
      policy_type: payload.policy_type,
      title: payload.title,
      content: payload.content || "",
      status: payload.status,
      is_automated: payload.is_automated,
      show_in_footer: payload.show_in_footer,
      show_at_checkout: payload.show_at_checkout,
      created_at: existingIdx >= 0 ? policies[existingIdx].created_at : new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (existingIdx >= 0) {
      policies[existingIdx] = updatedPolicy;
    } else {
      policies.push(updatedPolicy);
    }

    tc.policies = policies;
    await supabase
      .from("stores")
      .update({ theme_config: tc, updated_at: new Date().toISOString() })
      .eq("id", ctx.storeId);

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
  policyType: PolicyType,
  overrideStoreId?: string
): Promise<{ success: boolean; content?: string; error?: string }> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized access" };
    if (overrideStoreId && !ctx.isSuperAdmin && overrideStoreId !== ctx.storeId) {
      return { success: false, error: "Unauthorized access to target store" };
    }
    const storeId = (ctx.isSuperAdmin && overrideStoreId) ? overrideStoreId : ctx.storeId;
    if (!storeId) return { success: false, error: "Unauthorized access" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);
    const { data: store } = await supabase
      .from("stores")
      .select("id, name, theme_config")
      .eq("id", storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    const general = tc.general_settings || {};
    const storeName = store?.name || general.store_name || "Our Store";
    const storeEmail = general.support_email || general.billing_email || "support@example.com";
    const country = general.country_region || "Pakistan";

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
// DEFAULT POLICY RULES ACTIONS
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

    try {
      const { data, error } = await supabase
        .from("store_policy_rules")
        .select("*")
        .eq("store_id", ctx.storeId)
        .order("created_at", { ascending: false });

      if (!error && data) return { success: true, data: data as StorePolicyRule[] };
    } catch {
      // Ignore table error
    }

    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    return { success: true, data: tc.policy_rules || [] };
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

    try {
      if (rule.id) {
        await supabase
          .from("store_policy_rules")
          .update(payload)
          .eq("id", rule.id)
          .eq("store_id", ctx.storeId);
      } else {
        await supabase.from("store_policy_rules").insert(payload);
      }
    } catch {
      // Ignore table error
    }

    // Persist to theme_config
    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    const rules: StorePolicyRule[] = tc.policy_rules && Array.isArray(tc.policy_rules) ? [...tc.policy_rules] : [];

    if (rule.id) {
      const idx = rules.findIndex((r) => r.id === rule.id);
      if (idx >= 0) {
        rules[idx] = { ...rules[idx], ...payload, id: rule.id } as StorePolicyRule;
      }
    } else {
      rules.push({
        ...payload,
        id: `rule_${Date.now()}`,
        created_at: new Date().toISOString(),
      } as StorePolicyRule);
    }

    tc.policy_rules = rules;
    await supabase
      .from("stores")
      .update({ theme_config: tc, updated_at: new Date().toISOString() })
      .eq("id", ctx.storeId);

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

    try {
      await supabase
        .from("store_policy_rules")
        .delete()
        .eq("id", ruleId)
        .eq("store_id", ctx.storeId);
    } catch {
      // Ignore table error
    }

    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    const rules: StorePolicyRule[] = tc.policy_rules && Array.isArray(tc.policy_rules) ? [...tc.policy_rules] : [];
    tc.policy_rules = rules.filter((r) => r.id !== ruleId);

    await supabase
      .from("stores")
      .update({ theme_config: tc, updated_at: new Date().toISOString() })
      .eq("id", ctx.storeId);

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
// PUSH PREFERENCES ACTIONS
// ==============================================================================

export async function getStorePushPreferences(
  overrideStoreId?: string
): Promise<{
  success: boolean;
  data?: StorePushPreferences;
  error?: string;
}> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized access" };
    if (overrideStoreId && !ctx.isSuperAdmin && overrideStoreId !== ctx.storeId) {
      return { success: false, error: "Unauthorized access to target store" };
    }
    const storeId = (ctx.isSuperAdmin && overrideStoreId) ? overrideStoreId : ctx.storeId;
    if (!storeId) return { success: false, error: "Unauthorized access" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    try {
      const { data, error } = await supabase
        .from("store_push_preferences")
        .select("*")
        .eq("store_id", storeId)
        .maybeSingle();

      if (!error && data) return { success: true, data: data as StorePushPreferences };
    } catch {
      // Ignore table error
    }

    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    const prefs: StorePushPreferences = tc.push_preferences || {
      store_id: storeId,
      critical_alerts_enabled: true,
      fulfillments_enabled: true,
      new_orders_enabled: true,
      setup_tips_enabled: true,
      timeline_mentions_enabled: true,
      sounds_installed: true,
      sound_package_name: "zedot_chime",
      security_updates_enabled: true,
      mfa_notifications_enabled: true,
    };

    return { success: true, data: prefs };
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

    try {
      const payload = {
        ...updates,
        store_id: ctx.storeId,
        updated_at: new Date().toISOString(),
      };
      await supabase
        .from("store_push_preferences")
        .upsert(payload, { onConflict: "store_id" });
    } catch {
      // Ignore table error
    }

    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    tc.push_preferences = {
      ...(tc.push_preferences || {}),
      ...updates,
      updated_at: new Date().toISOString(),
    };

    await supabase
      .from("stores")
      .update({ theme_config: tc, updated_at: new Date().toISOString() })
      .eq("id", ctx.storeId);

    revalidatePath("/dashboard/settings/notifications");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to update push preferences" };
  }
}

// ==============================================================================
// COLLABORATOR CODES & ACCESS ACTIONS
// ==============================================================================

export async function getCollaboratorSettings(
  overrideStoreId?: string
): Promise<{
  success: boolean;
  data?: CollaboratorSecuritySettings;
  error?: string;
}> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) return { success: false, error: "Unauthorized access" };
    if (overrideStoreId && !ctx.isSuperAdmin && overrideStoreId !== ctx.storeId) {
      return { success: false, error: "Unauthorized access to target store" };
    }
    const storeId = (ctx.isSuperAdmin && overrideStoreId) ? overrideStoreId : ctx.storeId;
    if (!storeId) return { success: false, error: "Unauthorized access" };

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const { data: store } = await supabase
      .from("stores")
      .select("id, name, theme_config")
      .eq("id", storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    const collab = tc.collaborator_settings || {};
    const code = collab.collaborator_request_code || tc.collaborator_code || "5004";

    return {
      success: true,
      data: {
        store_name: store?.name || "My Store",
        collaborator_request_code: code,
        collaborator_code_required: collab.collaborator_code_required ?? true,
        collaborator_requests_enabled: collab.collaborator_requests_enabled ?? true,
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

    await enforcePermission(ctx.storeId, ctx.userId, "settings.switch_device_location");

    const newCode = Math.floor(1000 + Math.random() * 9000).toString();
    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    tc.collaborator_settings = {
      ...(tc.collaborator_settings || {}),
      collaborator_request_code: newCode,
      collaborator_requests_enabled: true,
      updated_at: new Date().toISOString(),
    };
    tc.collaborator_code = newCode;

    await supabase
      .from("stores")
      .update({ theme_config: tc, updated_at: new Date().toISOString() })
      .eq("id", ctx.storeId);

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

    await enforcePermission(ctx.storeId, ctx.userId, "settings.switch_device_location");

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    tc.collaborator_settings = {
      ...(tc.collaborator_settings || {}),
      collaborator_request_code: "",
      collaborator_requests_enabled: false,
      updated_at: new Date().toISOString(),
    };
    tc.collaborator_code = "";
    tc.collaborator_access_enabled = false;

    await supabase
      .from("stores")
      .update({ theme_config: tc, updated_at: new Date().toISOString() })
      .eq("id", ctx.storeId);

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

    try {
      const { data, error } = await supabase
        .from("store_collaborator_requests")
        .select("*")
        .eq("store_id", ctx.storeId)
        .order("created_at", { ascending: false });

      if (!error && data) return { success: true, data: data as StoreCollaboratorRequest[] };
    } catch {
      // Ignore table error
    }

    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    return { success: true, data: tc.collaborator_requests || [] };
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

    await enforcePermission(ctx.storeId, ctx.userId, "settings.switch_device_location");

    const supabase = await getScopedClient(ctx.isSuperAdmin);

    // Try dedicated table
    try {
      await supabase
        .from("store_collaborator_requests")
        .update({
          status: decision,
          reviewed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", requestId);
    } catch {
      // Ignore table error
    }

    // Persist to theme_config
    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    const requests: StoreCollaboratorRequest[] = tc.collaborator_requests && Array.isArray(tc.collaborator_requests)
      ? [...tc.collaborator_requests]
      : [];

    const idx = requests.findIndex((r) => r.id === requestId);
    if (idx >= 0) {
      requests[idx] = {
        ...requests[idx],
        status: decision,
        reviewed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      tc.collaborator_requests = requests;
      await supabase
        .from("stores")
        .update({ theme_config: tc, updated_at: new Date().toISOString() })
        .eq("id", ctx.storeId);
    }

    await logAuditActivity(
      supabase,
      ctx.storeId,
      ctx.userEmail?.split("@")[0] || "Administrator",
      ctx.userEmail || "",
      `collaborator_${decision}`,
      `Collaborator request was marked as ${decision}.`,
      "Security",
      { requestId, decision }
    );

    revalidatePath("/dashboard/settings/security");
    revalidatePath("/dashboard/settings/users");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to update collaborator request" };
  }
}

// ==============================================================================
// SELF-SERVICE ACCOUNT DELETION
// ==============================================================================

export async function deleteOwnAccount(
  confirmationText: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx) {
      return { success: false, error: "Unauthorized access." };
    }

    if (ctx.isSuperAdmin) {
      return {
        success: false,
        error: "Super Admin accounts cannot be deleted from store security settings.",
      };
    }

    if (confirmationText.trim().toUpperCase() !== "DELETE") {
      return {
        success: false,
        error: 'Please type "DELETE" to confirm permanent account deletion.',
      };
    }

    const adminClient = createAdminClient();

    // Check if user is the store owner in profiles
    const { data: ownerProfile } = await adminClient
      .from("profiles")
      .select("user_id, store_id")
      .eq("user_id", ctx.userId)
      .maybeSingle();

    if (ownerProfile?.store_id && ownerProfile.store_id === ctx.storeId) {
      // Store owner: clean up storage objects and delete the store (cascades store records)
      const { data: images } = await adminClient
        .from("product_images")
        .select("storage_path")
        .eq("store_id", ctx.storeId);

      if (images && images.length > 0) {
        const paths = images.map((img: { storage_path: string }) => img.storage_path).filter(Boolean);
        if (paths.length > 0) {
          await deleteManyStorageFiles(paths, adminClient);
        }
      }

      const { error: storeDeleteErr } = await adminClient
        .from("stores")
        .delete()
        .eq("id", ctx.storeId);

      if (storeDeleteErr) {
        return {
          success: false,
          error: `Failed to delete store data: ${storeDeleteErr.message}`,
        };
      }
    } else {
      // Staff member: remove only their staff membership, preserve the store
      await adminClient
        .from("store_staff")
        .delete()
        .eq("user_id", ctx.userId)
        .eq("store_id", ctx.storeId);
    }

    // Delete auth user and sign out active session
    const { error: authDeleteErr } = await adminClient.auth.admin.deleteUser(ctx.userId);
    if (authDeleteErr) {
      return {
        success: false,
        error: `Failed to delete authentication account: ${authDeleteErr.message}`,
      };
    }

    try {
      const sessionClient = await createClient();
      await sessionClient.auth.signOut();
    } catch {
      // Session already invalidated by user deletion
    }

    return { success: true };
  } catch (err: any) {
    console.error("deleteOwnAccount error:", err);
    return {
      success: false,
      error: err?.message || "Failed to delete account.",
    };
  }
}
