"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/types";
import { getStoreAndClient } from "@/lib/current-store";
import { canAddStaffAccount, getPlanEntitlements } from "@/lib/settings/entitlements";
import { logUserActivity, enforcePermission } from "@/lib/settings/rbac";
import {
  AutoFulfillMode,
  PlanTier,
  RoleScope,
  StaffStatus,
  UnitSystem,
  UserType,
  WeightUnit,
} from "@/lib/settings/types";

// ============================================================================
// 1. GENERAL STORE SETTINGS & DEFAULTS (Tasks 01, 02, 03, 04, 05, 06, 07)
// ============================================================================

export interface GeneralSettingsPayload {
  name: string;
  legalBusinessName?: string;
  businessCountryRegion?: string;
  businessTaxId?: string;
  contactEmail?: string;
  phoneNumber?: string;
  addressStreet?: string;
  addressCity?: string;
  addressState?: string;
  addressPostalCode?: string;
  addressCountry?: string;
  currency?: string;
  backupRegion?: string;
  unitSystem?: UnitSystem;
  weightUnit?: WeightUnit;
  storeTimezone?: string;
  orderIdPrefix?: string;
  orderIdSuffix?: string;
  autoFulfillMode?: AutoFulfillMode;
  autoArchiveOrders?: boolean;
  brandAssets?: {
    logo?: string | null;
    cover?: string | null;
    slogan?: string;
    shortDescription?: string;
    colors?: {
      primary: string;
      contrast: string;
    };
  };
  metafieldsConfig?: any[];
  customDomain?: string;
}

export async function updateGeneralSettings(
  data: GeneralSettingsPayload
): Promise<ActionResult> {
  try {
    if (!data.name || data.name.trim().length === 0) {
      return { success: false, error: "Store name is required." };
    }

    if (data.contactEmail && data.contactEmail.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(data.contactEmail.trim())) {
        return { success: false, error: "Please enter a valid store contact email." };
      }
    }

    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(storeId, userId, "settings.manage_receipt_settings");

    // Fetch existing theme_config to preserve other custom domain or settings
    const { data: storeData } = await supabase
      .from("stores")
      .select("theme_config, plan_tier")
      .eq("id", storeId)
      .single();

    const existingConfig = (storeData?.theme_config as Record<string, any>) || {};
    if (data.customDomain !== undefined) {
      existingConfig.custom_domain = data.customDomain
        ? data.customDomain.trim().toLowerCase().replace(/https?:\/\//, "").replace(/\/$/, "")
        : null;
    }

    const generalSettingsObj = {
      name: data.name.trim(),
      legal_business_name: data.legalBusinessName?.trim() || null,
      business_country_region: data.businessCountryRegion?.trim() || "Pakistan",
      business_tax_id: data.businessTaxId?.trim() || null,
      contact_email: data.contactEmail?.trim() || null,
      phone_number: data.phoneNumber?.trim() || null,
      address_street: data.addressStreet?.trim() || null,
      address_city: data.addressCity?.trim() || null,
      address_state: data.addressState?.trim() || null,
      address_postal_code: data.addressPostalCode?.trim() || null,
      address_country: data.addressCountry?.trim() || "Pakistan",
      currency: data.currency?.trim() || "PKR",
      backup_region: data.backupRegion?.trim() || "Pakistan",
      unit_system: data.unitSystem || "metric",
      weight_unit: data.weightUnit || "kg",
      store_timezone: data.storeTimezone || "Asia/Karachi",
      order_id_prefix: data.orderIdPrefix !== undefined ? data.orderIdPrefix.trim() : "#",
      order_id_suffix: data.orderIdSuffix !== undefined ? data.orderIdSuffix.trim() : "",
      auto_fulfill_mode: data.autoFulfillMode || "none",
      auto_archive_orders: data.autoArchiveOrders !== undefined ? Boolean(data.autoArchiveOrders) : true,
      brand_assets: data.brandAssets,
      metafields_config: data.metafieldsConfig,
      updated_at: new Date().toISOString(),
    };

    existingConfig.general_settings = generalSettingsObj;

    const updatePayload: Record<string, any> = {
      name: data.name.trim(),
      legal_business_name: data.legalBusinessName?.trim() || null,
      business_country_region: data.businessCountryRegion?.trim() || "Pakistan",
      business_tax_id: data.businessTaxId?.trim() || null,
      contact_email: data.contactEmail?.trim() || null,
      phone_number: data.phoneNumber?.trim() || null,
      address_street: data.addressStreet?.trim() || null,
      address_city: data.addressCity?.trim() || null,
      address_state: data.addressState?.trim() || null,
      address_postal_code: data.addressPostalCode?.trim() || null,
      address_country: data.addressCountry?.trim() || "Pakistan",
      currency: data.currency?.trim() || "PKR",
      backup_region: data.backupRegion?.trim() || "Pakistan",
      unit_system: data.unitSystem || "metric",
      weight_unit: data.weightUnit || "kg",
      store_timezone: data.storeTimezone || "Asia/Karachi",
      order_id_prefix: data.orderIdPrefix !== undefined ? data.orderIdPrefix.trim() : "#",
      order_id_suffix: data.orderIdSuffix !== undefined ? data.orderIdSuffix.trim() : "",
      auto_fulfill_mode: data.autoFulfillMode || "none",
      auto_archive_orders: data.autoArchiveOrders !== undefined ? Boolean(data.autoArchiveOrders) : true,
      theme_config: existingConfig,
      updated_at: new Date().toISOString(),
    };

    if (data.brandAssets) {
      updatePayload.brand_assets = data.brandAssets;
    }
    if (data.metafieldsConfig) {
      updatePayload.metafields_config = data.metafieldsConfig;
    }

    const { error } = await supabase
      .from("stores")
      .update(updatePayload)
      .eq("id", storeId);

    if (error) {
      // Graceful fallback: update verified columns and store extended config in theme_config
      const sanitizedPayload: Record<string, any> = {
        name: data.name.trim(),
        contact_number: data.phoneNumber?.trim() || null,
        theme_config: existingConfig,
        updated_at: new Date().toISOString(),
      };

      const { error: fallbackError } = await supabase
        .from("stores")
        .update(sanitizedPayload)
        .eq("id", storeId);

      if (fallbackError) {
        console.error("General settings fallback update error:", fallbackError);
        return { success: false, error: fallbackError.message || "Failed to save settings." };
      }
    }

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "store.settings_updated",
      description: "General store configuration and defaults updated.",
      scope: "Store",
    });

    revalidatePath("/dashboard/settings");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (err: any) {
    console.error("updateGeneralSettings error:", err);
    return { success: false, error: err.message || "Something went wrong." };
  }
}

// ============================================================================
// 2. PLAN & TRIAL MANAGEMENT (Tasks 08, 09)
// ============================================================================

export async function updateStorePlan(newTier: PlanTier): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    const plan = getPlanEntitlements(newTier);

    const { error } = await supabase
      .from("stores")
      .update({
        plan_tier: newTier,
        trial_status: "converted",
        updated_at: new Date().toISOString(),
      })
      .eq("id", storeId);

    if (error) {
      return { success: false, error: "Failed to switch plan." };
    }

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "plan.updated",
      description: `Early Access plan switched to ${plan.name} ($0 / Free).`,
      scope: "Organization",
    });

    revalidatePath("/dashboard/settings/plan");
    revalidatePath("/dashboard/settings");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Something went wrong." };
  }
}

export async function cancelStoreTrial(): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    const { error } = await supabase
      .from("stores")
      .update({
        trial_status: "cancelled",
        updated_at: new Date().toISOString(),
      })
      .eq("id", storeId);

    if (error) {
      return { success: false, error: "Failed to cancel trial." };
    }

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "trial.cancelled",
      description: "Store trial was cancelled by merchant.",
      scope: "Organization",
    });

    revalidatePath("/dashboard/settings/plan");
    revalidatePath("/dashboard/settings");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Something went wrong." };
  }
}

// ============================================================================
// 3. STAFF USERS & ACCESS CONTROL (Tasks 10, 11, 12)
// ============================================================================

export async function inviteStaffUser(data: {
  email: string;
  userType: UserType;
  roleId: string;
  secureSigninRequired: boolean;
}): Promise<ActionResult> {
  try {
    const cleanEmail = data.email?.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { success: false, error: "Please enter a valid email address." };
    }

    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(storeId, userId, "settings.switch_device_location");

    // 1. Check current plan limits for Admin users
    const { data: store } = await supabase
      .from("stores")
      .select("plan_tier")
      .eq("id", storeId)
      .single();

    const tier = (store?.plan_tier as PlanTier) || "basic";

    if (data.userType === "admin") {
      const { count: staffCount } = await supabase
        .from("store_staff")
        .select("id", { count: "exact", head: true })
        .eq("store_id", storeId)
        .eq("user_type", "admin");

      const check = canAddStaffAccount(staffCount || 0, tier);
      if (!check.allowed) {
        return {
          success: false,
          error: `Staff account limit reached (${check.limit} max on ${tier.toUpperCase()} plan). Upgrade your plan to add more admin users.`,
        };
      }
    }

    // 2. Verify Role scope compatibility
    const { data: role } = await supabase
      .from("store_roles")
      .select("id, name, scope")
      .eq("id", data.roleId)
      .single();

    if (!role) {
      return { success: false, error: "Selected role does not exist." };
    }

    if (data.userType === "pos" && role.scope !== "point_of_sale") {
      return {
        success: false,
        error: "Point of Sale users can only be assigned Point of Sale scoped roles.",
      };
    }

    // 3. Insert staff record
    const { error } = await supabase.from("store_staff").insert({
      store_id: storeId,
      email: cleanEmail,
      user_type: data.userType,
      role_id: data.roleId,
      secure_signin_required: Boolean(data.secureSigninRequired),
      status: "invited",
    });

    if (error) {
      if (error.code === "23505") {
        return { success: false, error: "A staff user with this email already exists." };
      }
      return { success: false, error: error.message || "Failed to add user." };
    }

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "staff.invited",
      description: `Invited ${cleanEmail} as ${data.userType.toUpperCase()} user with role "${role.name}".`,
      scope: role.scope,
    });

    const { sendTransactionalEmail } = await import("@/lib/email/otp-mailer");
    const emailRes = await sendTransactionalEmail({
      toEmail: cleanEmail,
      fromName: "Axes Hub Access",
      subject: `You have been invited as ${role.name}`,
      htmlContent: `
        <div style="font-family: sans-serif; max-width: 520px; padding: 20px; border: 1px solid #e4e2da; border-radius: 8px;">
          <h2 style="margin-top: 0;">Store Team Invitation</h2>
          <p><strong>${userEmail}</strong> invited you to join their store on <strong>Axes Hub</strong> as <strong>${role.name}</strong> (${data.userType.toUpperCase()}).</p>
          <p><a href="https://axeshub.zainaxes.com/login" style="display:inline-block;padding:10px 18px;background:#161513;color:#ffffff;text-decoration:none;border-radius:6px;">Accept Invitation</a></p>
        </div>
      `,
    });

    revalidatePath("/dashboard/settings/users");
    return {
      success: true,
      warning: emailRes.delivered
        ? undefined
        : "Staff record created, but email invitation was not dispatched because SMTP/Resend credentials are not configured.",
    };
  } catch (err: any) {
    return { success: false, error: err.message || "Something went wrong." };
  }
}

export async function removeStaffUser(staffId: string): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(storeId, userId, "settings.switch_device_location");

    const { data: staff } = await supabase
      .from("store_staff")
      .select("email, user_type")
      .eq("id", staffId)
      .eq("store_id", storeId)
      .single();

    if (!staff) {
      return { success: false, error: "Staff user not found." };
    }

    const { error } = await supabase
      .from("store_staff")
      .delete()
      .eq("id", staffId)
      .eq("store_id", storeId);

    if (error) {
      return { success: false, error: "Failed to remove staff user." };
    }

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "staff.removed",
      description: `Staff member ${staff.email} was removed from the store.`,
      scope: "Store",
    });

    revalidatePath("/dashboard/settings/users");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Something went wrong." };
  }
}

// ============================================================================
// 4. ROLES & PERMISSIONS MANAGEMENT (Tasks 13, 14, 15, 16, 17, 18, 19, 20)
// ============================================================================

export async function createStoreRole(data: {
  name: string;
  description: string;
  scope: RoleScope;
  grantManagerApproval: boolean;
  permissions: {
    permissionKey: string;
    requiresManagerApproval: boolean;
  }[];
}): Promise<ActionResult<{ roleId: string }>> {
  try {
    const cleanName = data.name?.trim();
    if (!cleanName || cleanName.length === 0) {
      return { success: false, error: "Role name is required." };
    }
    if (cleanName.length > 50) {
      return { success: false, error: "Role name cannot exceed 50 characters." };
    }
    if (data.description && data.description.length > 250) {
      return { success: false, error: "Description cannot exceed 250 characters." };
    }

    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(storeId, userId, "settings.switch_device_location");

    // 1. Insert Role
    const { data: role, error: roleError } = await supabase
      .from("store_roles")
      .insert({
        store_id: storeId,
        name: cleanName,
        description: data.description?.trim() || "",
        scope: data.scope,
        grant_manager_approval: Boolean(data.grantManagerApproval),
        is_system: false,
      })
      .select("id")
      .single();

    if (roleError) {
      if (roleError.code === "23505") {
        return { success: false, error: "A role with this name already exists in your store." };
      }
      return { success: false, error: roleError.message || "Failed to create role." };
    }

    // 2. Insert Permissions
    if (data.permissions && data.permissions.length > 0) {
      const permsRows = data.permissions.map((p) => ({
        role_id: role.id,
        permission_key: p.permissionKey,
        requires_manager_approval: Boolean(p.requiresManagerApproval),
      }));

      await supabase.from("store_role_permissions").insert(permsRows);
    }

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "role.created",
      description: `${cleanName} was created (${data.permissions.length} permissions assigned).`,
      scope: data.scope,
    });

    revalidatePath("/dashboard/settings/roles");
    return { success: true, data: { roleId: role.id } };
  } catch (err: any) {
    return { success: false, error: err.message || "Something went wrong." };
  }
}

export async function updateStoreRole(
  roleId: string,
  data: {
    name: string;
    description: string;
    scope: RoleScope;
    grantManagerApproval: boolean;
    permissions: {
      permissionKey: string;
      requiresManagerApproval: boolean;
    }[];
  }
): Promise<ActionResult> {
  try {
    const cleanName = data.name?.trim();
    if (!cleanName || cleanName.length === 0) {
      return { success: false, error: "Role name is required." };
    }

    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(storeId, userId, "settings.switch_device_location");

    const { error: roleError } = await supabase
      .from("store_roles")
      .update({
        name: cleanName,
        description: data.description?.trim() || "",
        scope: data.scope,
        grant_manager_approval: Boolean(data.grantManagerApproval),
        updated_at: new Date().toISOString(),
      })
      .eq("id", roleId)
      .eq("store_id", storeId);

    if (roleError) {
      return { success: false, error: roleError.message || "Failed to update role." };
    }

    // Replace permissions
    await supabase.from("store_role_permissions").delete().eq("role_id", roleId);

    if (data.permissions && data.permissions.length > 0) {
      const permsRows = data.permissions.map((p) => ({
        role_id: roleId,
        permission_key: p.permissionKey,
        requires_manager_approval: Boolean(p.requiresManagerApproval),
      }));

      await supabase.from("store_role_permissions").insert(permsRows);
    }

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "role.updated",
      description: `${cleanName} permissions were updated (${data.permissions.length} active).`,
      scope: data.scope,
    });

    revalidatePath("/dashboard/settings/roles");
    revalidatePath(`/dashboard/settings/roles/${roleId}`);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Something went wrong." };
  }
}

export async function deleteStoreRole(roleId: string): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(storeId, userId, "settings.switch_device_location");

    const { data: role } = await supabase
      .from("store_roles")
      .select("name, is_system")
      .eq("id", roleId)
      .eq("store_id", storeId)
      .single();

    if (!role) {
      return { success: false, error: "Role not found." };
    }

    if (role.is_system) {
      return { success: false, error: "System default roles cannot be deleted." };
    }

    // Check if staff members are using this role
    const { count } = await supabase
      .from("store_staff")
      .select("id", { count: "exact", head: true })
      .eq("role_id", roleId);

    if (count && count > 0) {
      return {
        success: false,
        error: `Cannot delete role: ${count} staff member(s) are currently assigned to this role.`,
      };
    }

    const { error } = await supabase
      .from("store_roles")
      .delete()
      .eq("id", roleId)
      .eq("store_id", storeId);

    if (error) {
      return { success: false, error: "Failed to delete role." };
    }

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "role.deleted",
      description: `Custom role "${role.name}" was deleted.`,
      scope: "Store",
    });

    revalidatePath("/dashboard/settings/roles");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Something went wrong." };
  }
}

// ============================================================================
// 5. COLLABORATORS (Tasks C6, 76, 78)
// ============================================================================

export async function generateCollaboratorCode(): Promise<ActionResult<{ code: string }>> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const newCode = `ZED-${randomSuffix}`;

    const { error } = await supabase
      .from("stores")
      .update({
        collaborator_code: newCode,
        collaborator_access_enabled: true,
        updated_at: new Date().toISOString(),
      })
      .eq("id", storeId);

    if (error) {
      return { success: false, error: "Failed to generate collaborator code." };
    }

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "collaborator.code_generated",
      description: `New 4-digit collaborator access code was generated (${newCode}).`,
      scope: "Organization",
    });

    revalidatePath("/dashboard/settings/users");
    return { success: true, data: { code: newCode } };
  } catch (err: any) {
    return { success: false, error: err.message || "Something went wrong." };
  }
}

export async function revokeCollaboratorCode(): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    const { error } = await supabase
      .from("stores")
      .update({
        collaborator_code: null,
        collaborator_access_enabled: false,
        updated_at: new Date().toISOString(),
      })
      .eq("id", storeId);

    if (error) {
      return { success: false, error: "Failed to revoke collaborator code." };
    }

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "collaborator.code_revoked",
      description: "Collaborator access code was revoked.",
      scope: "Organization",
    });

    revalidatePath("/dashboard/settings/users");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Something went wrong." };
  }
}

// ============================================================================
// 6. LEGACY SETTINGS ADAPTER (Preserves existing theme & shipping config)
// ============================================================================

export async function updateStoreSettings(data: {
  name: string;
  whatsappNumber: string;
  instagramUrl: string;
  contactNumber: string;
  customDomain?: string;
  shipping?: {
    deliveryFee: number;
    freeShippingEnabled: boolean;
    freeShippingThreshold: number | null;
    estimatedDays?: string;
  };
}): Promise<ActionResult> {
  try {
    const { storeId, client: supabase } = await getStoreAndClient();
    const { data: storeData } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single();

    const existingConfig = (storeData?.theme_config as Record<string, any>) || {};
    if (data.customDomain !== undefined) {
      existingConfig.custom_domain = data.customDomain
        ? data.customDomain.trim().toLowerCase().replace(/https?:\/\//, "").replace(/\/$/, "")
        : null;
    }
    if (data.shipping) {
      existingConfig.shipping = data.shipping;
    }

    const { error } = await supabase
      .from("stores")
      .update({
        name: data.name.trim(),
        whatsapp_number: data.whatsappNumber.trim() || null,
        instagram_url: data.instagramUrl.trim() || null,
        contact_number: data.contactNumber.trim() || null,
        theme_config: existingConfig,
        updated_at: new Date().toISOString(),
      })
      .eq("id", storeId);

    if (error) return { success: false, error: error.message };
    revalidatePath("/dashboard/settings");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Something went wrong." };
  }
}
