"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/types";
import { getStoreAndClient } from "@/lib/current-store";
import { createAdminClient } from "@/lib/supabase/admin";
import { logUserActivity, enforcePermission } from "@/lib/settings/rbac";
import {
  CheckoutConfiguration,
  CustomerAccountSettings,
  GiftCardExpirationType,
  ManualPaymentType,
  PaymentCaptureMethod,
  StorePaymentGateway,
  StoreManualPaymentMethod,
  StorePaymentSettings,
} from "@/lib/settings/checkout-payment-types";

// ============================================================================
// DATA LOADERS & PROACTIVE SEEDERS (Tasks 21, 32, 35, 40)
// ============================================================================

export async function getCheckoutConfiguration(storeId: string): Promise<CheckoutConfiguration> {
  const adminClient = createAdminClient();
  const { data: existing } = await adminClient
    .from("checkout_configurations")
    .select("*")
    .eq("store_id", storeId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existing) {
    return existing as CheckoutConfiguration;
  }

  // Insert default row if none exists
  const { data: created, error } = await adminClient
    .from("checkout_configurations")
    .insert({
      store_id: storeId,
      name: "Default Checkout",
      is_active: true,
      contact_method: "phone_or_email",
      show_shop_tracking_link: true,
      require_signin: false,
      name_requirement: "first_and_last_name",
      company_name_behavior: "optional",
      address_line_2_behavior: "optional",
      shipping_phone_behavior: "required",
      email_marketing_enabled: true,
      email_marketing_preselect: false,
      email_marketing_copy: "Email me with news and offers",
      sms_marketing_enabled: false,
      sms_marketing_copy: "Send me news and offers via SMS",
      whatsapp_marketing_enabled: true,
      whatsapp_marketing_copy: "Send me order updates and exclusive deals via WhatsApp",
      tipping_enabled: false,
      tipping_percentages: [5, 10, 15],
      checkout_language: "en",
      use_shipping_as_billing: true,
      add_to_cart_limit_enabled: true,
      max_cart_item_quantity: 10,
      checkout_rules: [],
    })
    .select("*")
    .single();

  if (created) return created as CheckoutConfiguration;
  throw new Error(error?.message || "Failed to initialize checkout configuration");
}

export async function getPaymentSettingsData(storeId: string): Promise<{
  settings: StorePaymentSettings;
  gateways: StorePaymentGateway[];
  manualMethods: StoreManualPaymentMethod[];
}> {
  const adminClient = createAdminClient();

  // 1. Fetch store level payment settings
  const { data: store } = await adminClient
    .from("stores")
    .select(
      "payment_capture_method, gift_card_expiration_type, gift_card_expiration_months, apple_wallet_passes_enabled, apple_wallet_pass_type_id"
    )
    .eq("id", storeId)
    .single();

  const settings: StorePaymentSettings = {
    payment_capture_method: (store?.payment_capture_method as PaymentCaptureMethod) || "automatic",
    gift_card_expiration_type:
      (store?.gift_card_expiration_type as GiftCardExpirationType) || "no_expiry",
    gift_card_expiration_months: store?.gift_card_expiration_months || 12,
    apple_wallet_passes_enabled: Boolean(store?.apple_wallet_passes_enabled),
    apple_wallet_pass_type_id: store?.apple_wallet_pass_type_id || null,
  };

  // 2. Fetch gateways, seeding defaults if empty
  let { data: gateways } = await adminClient
    .from("store_payment_gateways")
    .select("*")
    .eq("store_id", storeId)
    .order("created_at", { ascending: true });

  if (!gateways || gateways.length === 0) {
    const defaultGateways = [
      {
        store_id: storeId,
        provider_key: "jazzcash",
        display_name: "JazzCash Mobile Account & Card",
        is_enabled: false,
        transaction_fee_rate: 2.5,
      },
      {
        store_id: storeId,
        provider_key: "easypaisa",
        display_name: "Easypaisa Mobile Wallet",
        is_enabled: false,
        transaction_fee_rate: 2.5,
      },
      {
        store_id: storeId,
        provider_key: "payfast",
        display_name: "PayFast Online Debit/Credit Cards",
        is_enabled: false,
        transaction_fee_rate: 2.9,
      },
      {
        store_id: storeId,
        provider_key: "stripe",
        display_name: "Stripe (International Cards & Apple Pay)",
        is_enabled: false,
        transaction_fee_rate: 3.4,
      },
    ];
    await adminClient.from("store_payment_gateways").insert(defaultGateways);
    const { data: seeded } = await adminClient
      .from("store_payment_gateways")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: true });
    gateways = seeded || [];
  }

  // 3. Fetch manual methods, seeding defaults if empty
  let { data: manualMethods } = await adminClient
    .from("store_manual_payment_methods")
    .select("*")
    .eq("store_id", storeId)
    .order("sort_order", { ascending: true });

  if (!manualMethods || manualMethods.length === 0) {
    const defaultManual = [
      {
        store_id: storeId,
        type: "cod",
        name: "Cash on Delivery (COD)",
        additional_details: "Pay in cash upon doorstep delivery anywhere across Pakistan.",
        payment_instructions:
          "Please keep exact cash ready for the courier representative at the time of delivery.",
        is_enabled: true,
        requires_approval_before_fulfillment: true,
        sort_order: 1,
      },
      {
        store_id: storeId,
        type: "bank_deposit",
        name: "Bank Deposit / Raast / IBFT",
        additional_details: "Direct electronic transfer to our official bank account or Raast ID.",
        payment_instructions:
          "Transfer funds to Account Title: Zedwix Commerce, IBAN: PK36MEZN0000000000000000. Send receipt screenshot via WhatsApp to confirm dispatch.",
        is_enabled: true,
        requires_approval_before_fulfillment: true,
        sort_order: 2,
      },
      {
        store_id: storeId,
        type: "money_order",
        name: "Money Order",
        additional_details: "Postal money order or cashier cheque.",
        payment_instructions:
          "Mail cashier cheque payable to store head office before order picking starts.",
        is_enabled: false,
        requires_approval_before_fulfillment: true,
        sort_order: 3,
      },
    ];
    await adminClient.from("store_manual_payment_methods").insert(defaultManual);
    const { data: seededManual } = await adminClient
      .from("store_manual_payment_methods")
      .select("*")
      .eq("store_id", storeId)
      .order("sort_order", { ascending: true });
    manualMethods = seededManual || [];
  }

  return {
    settings,
    gateways: (gateways || []) as StorePaymentGateway[],
    manualMethods: (manualMethods || []) as StoreManualPaymentMethod[],
  };
}

export async function getCustomerAccountSettingsData(
  storeId: string
): Promise<CustomerAccountSettings> {
  const adminClient = createAdminClient();
  const { data: store } = await adminClient
    .from("stores")
    .select(
      "customer_accounts_sign_in_links_enabled, customer_accounts_version, customer_accounts_url, customer_accounts_self_serve_returns, customer_accounts_store_credit_visible"
    )
    .eq("id", storeId)
    .single();

  return {
    customer_accounts_sign_in_links_enabled: store?.customer_accounts_sign_in_links_enabled ?? true,
    customer_accounts_version:
      (store?.customer_accounts_version as "classic" | "new") || "new",
    customer_accounts_url: store?.customer_accounts_url || "/account",
    customer_accounts_self_serve_returns: store?.customer_accounts_self_serve_returns ?? true,
    customer_accounts_store_credit_visible:
      store?.customer_accounts_store_credit_visible ?? true,
  };
}

// ============================================================================
// 1. CHECKOUT CONFIGURATIONS (Tasks 21 - 31)
// ============================================================================

export async function updateCheckoutConfiguration(
  configId: string,
  data: Partial<CheckoutConfiguration>
): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(storeId, userId, "settings.manage_required_checkout_info");

    const updatePayload: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (data.name !== undefined) updatePayload.name = data.name.trim();
    if (data.contact_method !== undefined) updatePayload.contact_method = data.contact_method;
    if (data.show_shop_tracking_link !== undefined) updatePayload.show_shop_tracking_link = Boolean(data.show_shop_tracking_link);
    if (data.require_signin !== undefined) updatePayload.require_signin = Boolean(data.require_signin);
    if (data.name_requirement !== undefined) updatePayload.name_requirement = data.name_requirement;
    if (data.company_name_behavior !== undefined) updatePayload.company_name_behavior = data.company_name_behavior;
    if (data.address_line_2_behavior !== undefined) updatePayload.address_line_2_behavior = data.address_line_2_behavior;
    if (data.shipping_phone_behavior !== undefined) updatePayload.shipping_phone_behavior = data.shipping_phone_behavior;
    if (data.email_marketing_enabled !== undefined) updatePayload.email_marketing_enabled = Boolean(data.email_marketing_enabled);
    if (data.email_marketing_preselect !== undefined) updatePayload.email_marketing_preselect = Boolean(data.email_marketing_preselect);
    if (data.email_marketing_copy !== undefined) updatePayload.email_marketing_copy = data.email_marketing_copy.trim();
    if (data.sms_marketing_enabled !== undefined) updatePayload.sms_marketing_enabled = Boolean(data.sms_marketing_enabled);
    if (data.sms_marketing_copy !== undefined) updatePayload.sms_marketing_copy = data.sms_marketing_copy.trim();
    if (data.whatsapp_marketing_enabled !== undefined) updatePayload.whatsapp_marketing_enabled = Boolean(data.whatsapp_marketing_enabled);
    if (data.whatsapp_marketing_copy !== undefined) updatePayload.whatsapp_marketing_copy = data.whatsapp_marketing_copy.trim();
    if (data.tipping_enabled !== undefined) updatePayload.tipping_enabled = Boolean(data.tipping_enabled);
    if (data.tipping_percentages !== undefined) updatePayload.tipping_percentages = data.tipping_percentages;
    if (data.checkout_language !== undefined) updatePayload.checkout_language = data.checkout_language.trim();
    if (data.use_shipping_as_billing !== undefined) updatePayload.use_shipping_as_billing = Boolean(data.use_shipping_as_billing);
    if (data.add_to_cart_limit_enabled !== undefined) updatePayload.add_to_cart_limit_enabled = Boolean(data.add_to_cart_limit_enabled);
    if (data.max_cart_item_quantity !== undefined) updatePayload.max_cart_item_quantity = Math.max(1, Number(data.max_cart_item_quantity) || 10);
    if (data.checkout_rules !== undefined) updatePayload.checkout_rules = data.checkout_rules;

    const { error } = await supabase
      .from("checkout_configurations")
      .update(updatePayload)
      .eq("id", configId)
      .eq("store_id", storeId);

    if (error) {
      return { success: false, error: error.message || "Failed to update checkout settings." };
    }

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "checkout.configuration_updated",
      description: "Checkout configuration and customer form preferences updated.",
      scope: "Store",
    });

    revalidatePath("/dashboard/settings/checkout");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Something went wrong." };
  }
}

// ============================================================================
// 2. PAYMENT CONFIGURATIONS & PROVIDERS (Tasks 32 - 37)
// ============================================================================

export async function updatePaymentCaptureMethod(
  method: PaymentCaptureMethod
): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(storeId, userId, "settings.manage_other_payments");

    const { error } = await supabase
      .from("stores")
      .update({
        payment_capture_method: method,
        updated_at: new Date().toISOString(),
      })
      .eq("id", storeId);

    if (error) return { success: false, error: error.message };

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "payments.capture_method_updated",
      description: `Payment capture method set to ${method.toUpperCase()}.`,
      scope: "Store",
    });

    revalidatePath("/dashboard/settings/payments");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Something went wrong." };
  }
}

export async function togglePaymentGateway(
  providerKey: string,
  isEnabled: boolean,
  credentials?: Record<string, any>
): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(storeId, userId, "settings.manage_other_payments");

    const updatePayload: Record<string, any> = {
      is_enabled: isEnabled,
      updated_at: new Date().toISOString(),
    };
    if (credentials) updatePayload.credentials = credentials;

    const { error } = await supabase
      .from("store_payment_gateways")
      .update(updatePayload)
      .eq("store_id", storeId)
      .eq("provider_key", providerKey);

    if (error) return { success: false, error: error.message };

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "payments.gateway_toggled",
      description: `Payment provider ${providerKey} ${isEnabled ? "enabled" : "disabled"}.`,
      scope: "Store",
    });

    revalidatePath("/dashboard/settings/payments");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Something went wrong." };
  }
}

export async function saveManualPaymentMethod(data: {
  id?: string;
  type: ManualPaymentType;
  name: string;
  additionalDetails: string;
  paymentInstructions: string;
  isEnabled: boolean;
}): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(storeId, userId, "settings.manage_other_payments");

    if (!data.name || data.name.trim().length === 0) {
      return { success: false, error: "Payment method name is required." };
    }

    if (data.id) {
      const { error } = await supabase
        .from("store_manual_payment_methods")
        .update({
          name: data.name.trim(),
          additional_details: data.additionalDetails?.trim() || "",
          payment_instructions: data.paymentInstructions?.trim() || "",
          is_enabled: Boolean(data.isEnabled),
          requires_approval_before_fulfillment: true,
          updated_at: new Date().toISOString(),
        })
        .eq("id", data.id)
        .eq("store_id", storeId);

      if (error) return { success: false, error: error.message };
    } else {
      const { error } = await supabase
        .from("store_manual_payment_methods")
        .insert({
          store_id: storeId,
          type: data.type,
          name: data.name.trim(),
          additional_details: data.additionalDetails?.trim() || "",
          payment_instructions: data.paymentInstructions?.trim() || "",
          is_enabled: Boolean(data.isEnabled),
          requires_approval_before_fulfillment: true,
          sort_order: 10,
        });

      if (error) return { success: false, error: error.message };
    }

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "payments.manual_method_saved",
      description: `Manual payment method "${data.name}" saved.`,
      scope: "Store",
    });

    revalidatePath("/dashboard/settings/payments");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Something went wrong." };
  }
}

export async function deleteManualPaymentMethod(id: string): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(storeId, userId, "settings.manage_other_payments");

    const { error } = await supabase
      .from("store_manual_payment_methods")
      .delete()
      .eq("id", id)
      .eq("store_id", storeId);

    if (error) return { success: false, error: error.message };

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "payments.manual_method_deleted",
      description: "Manual payment method deleted.",
      scope: "Store",
    });

    revalidatePath("/dashboard/settings/payments");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Something went wrong." };
  }
}

export async function updateGiftCardExpiration(
  type: GiftCardExpirationType,
  months?: number
): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    const { error } = await supabase
      .from("stores")
      .update({
        gift_card_expiration_type: type,
        gift_card_expiration_months: months || 12,
        updated_at: new Date().toISOString(),
      })
      .eq("id", storeId);

    if (error) return { success: false, error: error.message };

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "gift_cards.expiration_updated",
      description: `Gift card policy set to ${type}.`,
      scope: "Store",
    });

    revalidatePath("/dashboard/settings/payments");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Something went wrong." };
  }
}

export async function toggleAppleWalletPasses(
  enabled: boolean,
  passTypeId?: string
): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    const { error } = await supabase
      .from("stores")
      .update({
        apple_wallet_passes_enabled: enabled,
        apple_wallet_pass_type_id: passTypeId || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", storeId);

    if (error) return { success: false, error: error.message };

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "apple_wallet.toggled",
      description: `Apple Wallet passes ${enabled ? "enabled" : "disabled"}.`,
      scope: "Store",
    });

    revalidatePath("/dashboard/settings/payments");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Something went wrong." };
  }
}

// ============================================================================
// 3. CUSTOMER ACCOUNTS (Task 40)
// ============================================================================

export async function updateCustomerAccountSettings(
  data: Partial<CustomerAccountSettings>
): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    // Task 81: Enforce RBAC permission server-side
    await enforcePermission(storeId, userId, "settings.manage_required_checkout_info");

    const updatePayload: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (data.customer_accounts_sign_in_links_enabled !== undefined) {
      updatePayload.customer_accounts_sign_in_links_enabled = Boolean(data.customer_accounts_sign_in_links_enabled);
    }
    if (data.customer_accounts_version !== undefined) {
      updatePayload.customer_accounts_version = data.customer_accounts_version;
    }
    if (data.customer_accounts_url !== undefined) {
      updatePayload.customer_accounts_url = data.customer_accounts_url.trim();
    }
    if (data.customer_accounts_self_serve_returns !== undefined) {
      updatePayload.customer_accounts_self_serve_returns = Boolean(data.customer_accounts_self_serve_returns);
    }
    if (data.customer_accounts_store_credit_visible !== undefined) {
      updatePayload.customer_accounts_store_credit_visible = Boolean(data.customer_accounts_store_credit_visible);
    }

    const { error } = await supabase
      .from("stores")
      .update(updatePayload)
      .eq("id", storeId);

    if (error) return { success: false, error: error.message };

    await logUserActivity({
      storeId,
      actorId: userId,
      actorName: "Store Owner",
      actorEmail: userEmail,
      eventType: "customer_accounts.updated",
      description: "Customer accounts settings and authentication rules updated.",
      scope: "Store",
    });

    revalidatePath("/dashboard/settings/customer-accounts");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Something went wrong." };
  }
}
