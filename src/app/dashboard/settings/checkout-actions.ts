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
// DEFAULT OBJECT GENERATORS
// ============================================================================

function getDefaultCheckoutConfig(storeId: string): CheckoutConfiguration {
  return {
    id: `cfg_${storeId}`,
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
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

function getDefaultGateways(storeId: string): StorePaymentGateway[] {
  return [
    {
      id: `gw_jazzcash_${storeId}`,
      store_id: storeId,
      provider_key: "jazzcash",
      display_name: "JazzCash Mobile Account & Card",
      is_enabled: false,
      transaction_fee_rate: 2.5,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: `gw_easypaisa_${storeId}`,
      store_id: storeId,
      provider_key: "easypaisa",
      display_name: "Easypaisa Mobile Wallet",
      is_enabled: false,
      transaction_fee_rate: 2.5,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: `gw_payfast_${storeId}`,
      store_id: storeId,
      provider_key: "payfast",
      display_name: "PayFast Online Debit/Credit Cards",
      is_enabled: false,
      transaction_fee_rate: 2.9,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: `gw_stripe_${storeId}`,
      store_id: storeId,
      provider_key: "stripe",
      display_name: "Stripe (International Cards & Apple Pay)",
      is_enabled: false,
      transaction_fee_rate: 3.4,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  ];
}

function getDefaultManualMethods(storeId: string): StoreManualPaymentMethod[] {
  return [
    {
      id: `man_cod_${storeId}`,
      store_id: storeId,
      type: "cod",
      name: "Cash on Delivery (COD)",
      additional_details: "Pay in cash upon doorstep delivery anywhere across Pakistan.",
      payment_instructions: "Please keep exact cash ready for courier representative at delivery.",
      is_enabled: true,
      requires_approval_before_fulfillment: true,
      sort_order: 1,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: `man_bank_${storeId}`,
      store_id: storeId,
      type: "bank_deposit",
      name: "Bank Deposit / Raast / IBFT",
      additional_details: "Direct electronic transfer to official store bank account or Raast ID.",
      payment_instructions: "Configure your business bank account title, bank name, and IBAN / Raast ID in payment settings before enabling.",
      is_enabled: true,
      requires_approval_before_fulfillment: true,
      sort_order: 2,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: `man_mo_${storeId}`,
      store_id: storeId,
      type: "money_order",
      name: "Money Order",
      additional_details: "Postal money order or cashier cheque.",
      payment_instructions: "Mail cashier cheque payable to store head office before order picking starts.",
      is_enabled: false,
      requires_approval_before_fulfillment: true,
      sort_order: 3,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  ];
}

// ============================================================================
// DATA LOADERS & DUAL-LAYER FALLBACKS
// ============================================================================

export async function getCheckoutConfiguration(storeId: string): Promise<CheckoutConfiguration> {
  const adminClient = createAdminClient();

  // 1. Try dedicated table first
  try {
    const { data: existing, error } = await adminClient
      .from("checkout_configurations")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!error && existing) {
      return existing as CheckoutConfiguration;
    }
  } catch {
    // Graceful table fallback
  }

  // 2. Fallback to stores.theme_config.checkout_config
  try {
    const { data: store } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    if (tc.checkout_config) {
      return {
        ...getDefaultCheckoutConfig(storeId),
        ...tc.checkout_config,
      };
    }
  } catch {
    // Ignore error
  }

  return getDefaultCheckoutConfig(storeId);
}

export async function getPaymentSettingsData(storeId: string): Promise<{
  settings: StorePaymentSettings;
  gateways: StorePaymentGateway[];
  manualMethods: StoreManualPaymentMethod[];
}> {
  const adminClient = createAdminClient();

  // 1. Fetch store level payment settings from theme_config
  let themeConfig: Record<string, any> = {};
  try {
    const { data: store } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single();

    themeConfig = (store?.theme_config || {}) as Record<string, any>;
  } catch {
    // Fallback
  }

  const savedPaymentSettings = themeConfig.payment_settings || {};

  const settings: StorePaymentSettings = {
    payment_capture_method: (savedPaymentSettings.payment_capture_method as PaymentCaptureMethod) || "automatic",
    gift_card_expiration_type: (savedPaymentSettings.gift_card_expiration_type as GiftCardExpirationType) || "no_expiry",
    gift_card_expiration_months: savedPaymentSettings.gift_card_expiration_months || 12,
    apple_wallet_passes_enabled: Boolean(savedPaymentSettings.apple_wallet_passes_enabled),
    apple_wallet_pass_type_id: savedPaymentSettings.apple_wallet_pass_type_id || null,
  };

  // 2. Fetch gateways (dedicated table -> theme_config -> defaults)
  let gateways: StorePaymentGateway[] = [];
  try {
    const { data: dbGateways, error } = await adminClient
      .from("store_payment_gateways")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: true });

    if (!error && dbGateways && dbGateways.length > 0) {
      gateways = dbGateways as StorePaymentGateway[];
    }
  } catch {
    // Ignore error
  }

  if (gateways.length === 0 && themeConfig.gateways && Array.isArray(themeConfig.gateways) && themeConfig.gateways.length > 0) {
    gateways = themeConfig.gateways;
  } else if (gateways.length === 0) {
    gateways = getDefaultGateways(storeId);
  }

  // 3. Fetch manual methods (dedicated table -> theme_config -> defaults)
  let manualMethods: StoreManualPaymentMethod[] = [];
  try {
    const { data: dbManual, error } = await adminClient
      .from("store_manual_payment_methods")
      .select("*")
      .eq("store_id", storeId)
      .order("sort_order", { ascending: true });

    if (!error && dbManual && dbManual.length > 0) {
      manualMethods = dbManual as StoreManualPaymentMethod[];
    }
  } catch {
    // Ignore error
  }

  if (manualMethods.length === 0 && themeConfig.manual_methods && Array.isArray(themeConfig.manual_methods) && themeConfig.manual_methods.length > 0) {
    manualMethods = themeConfig.manual_methods;
  } else if (manualMethods.length === 0) {
    manualMethods = getDefaultManualMethods(storeId);
  }

  return {
    settings,
    gateways,
    manualMethods,
  };
}

export async function getCustomerAccountSettingsData(
  storeId: string
): Promise<CustomerAccountSettings> {
  const adminClient = createAdminClient();
  let themeConfig: Record<string, any> = {};

  try {
    const { data: store } = await adminClient
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single();

    themeConfig = (store?.theme_config || {}) as Record<string, any>;
  } catch {
    // Fallback
  }

  const savedAccounts = themeConfig.customer_accounts || {};

  return {
    customer_accounts_sign_in_links_enabled: savedAccounts.customer_accounts_sign_in_links_enabled ?? true,
    customer_accounts_version: (savedAccounts.customer_accounts_version as "classic" | "new") || "new",
    customer_accounts_url: savedAccounts.customer_accounts_url || "/account",
    customer_accounts_self_serve_returns: savedAccounts.customer_accounts_self_serve_returns ?? true,
    customer_accounts_store_credit_visible: savedAccounts.customer_accounts_store_credit_visible ?? true,
  };
}

// ============================================================================
// 1. CHECKOUT CONFIGURATIONS
// ============================================================================

export async function updateCheckoutConfiguration(
  configId: string,
  data: Partial<CheckoutConfiguration>
): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    await enforcePermission(storeId, userId, "settings.manage_required_checkout_info");

    const updatePayload: Record<string, any> = {
      ...data,
      updated_at: new Date().toISOString(),
    };

    // 1. Try updating dedicated table
    let savedToTable = false;
    try {
      const { error } = await supabase
        .from("checkout_configurations")
        .update(updatePayload)
        .eq("id", configId)
        .eq("store_id", storeId);

      if (!error) savedToTable = true;
    } catch {
      // Ignore error
    }

    // 2. Always persist to stores.theme_config.checkout_config as dual-layer guarantee
    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    tc.checkout_config = {
      ...(tc.checkout_config || getDefaultCheckoutConfig(storeId)),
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
// 2. PAYMENT CONFIGURATIONS & PROVIDERS
// ============================================================================

export async function updatePaymentCaptureMethod(
  method: PaymentCaptureMethod
): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    await enforcePermission(storeId, userId, "settings.manage_other_payments");

    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    tc.payment_settings = {
      ...(tc.payment_settings || {}),
      payment_capture_method: method,
    };

    const { error } = await supabase
      .from("stores")
      .update({ theme_config: tc, updated_at: new Date().toISOString() })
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

    await enforcePermission(storeId, userId, "settings.manage_other_payments");

    const unimplementedGateways = new Set(["jazzcash", "easypaisa", "payfast", "stripe"]);
    if (isEnabled && unimplementedGateways.has(providerKey.toLowerCase())) {
      return {
        success: false,
        error: `Live checkout processing for ${providerKey} is not yet available. Use Cash on Delivery (COD) or Manual Bank Transfer / Raast / IBFT.`,
      };
    }

    // Dual-layer persistence
    try {
      const updatePayload: Record<string, any> = {
        is_enabled: isEnabled,
        updated_at: new Date().toISOString(),
      };
      if (credentials) updatePayload.credentials = credentials;

      await supabase
        .from("store_payment_gateways")
        .update(updatePayload)
        .eq("store_id", storeId)
        .eq("provider_key", providerKey);
    } catch {
      // Ignore table error
    }

    // Persist in theme_config
    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    const gateways: StorePaymentGateway[] = tc.gateways && Array.isArray(tc.gateways)
      ? [...tc.gateways]
      : getDefaultGateways(storeId);

    const idx = gateways.findIndex((g) => g.provider_key === providerKey);
    if (idx >= 0) {
      gateways[idx] = {
        ...gateways[idx],
        is_enabled: isEnabled,
        credentials: credentials || gateways[idx].credentials,
        updated_at: new Date().toISOString(),
      };
    } else {
      gateways.push({
        id: `gw_${providerKey}_${storeId}`,
        store_id: storeId,
        provider_key: providerKey,
        display_name: providerKey,
        is_enabled: isEnabled,
        transaction_fee_rate: 2.5,
        credentials,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    }

    tc.gateways = gateways;
    await supabase
      .from("stores")
      .update({ theme_config: tc, updated_at: new Date().toISOString() })
      .eq("id", storeId);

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
  bankName?: string;
  accountTitle?: string;
  accountNumber?: string;
  iban?: string;
  raastId?: string;
  branchCode?: string;
}): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    await enforcePermission(storeId, userId, "settings.manage_other_payments");

    if (!data.name || data.name.trim().length === 0) {
      return { success: false, error: "Payment method name is required." };
    }

    // Dual-layer persistence
    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    const manualMethods: StoreManualPaymentMethod[] = tc.manual_methods && Array.isArray(tc.manual_methods)
      ? [...tc.manual_methods]
      : getDefaultManualMethods(storeId);

    if (data.id) {
      const idx = manualMethods.findIndex((m) => m.id === data.id);
      if (idx >= 0) {
        manualMethods[idx] = {
          ...manualMethods[idx],
          name: data.name.trim(),
          additional_details: data.additionalDetails?.trim() || "",
          payment_instructions: data.paymentInstructions?.trim() || "",
          is_enabled: Boolean(data.isEnabled),
          bank_name: data.bankName?.trim() || undefined,
          account_title: data.accountTitle?.trim() || undefined,
          account_number: data.accountNumber?.trim() || undefined,
          iban: data.iban?.trim() || undefined,
          raast_id: data.raastId?.trim() || undefined,
          branch_code: data.branchCode?.trim() || undefined,
          updated_at: new Date().toISOString(),
        };
      }
    } else {
      manualMethods.push({
        id: `man_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        store_id: storeId,
        type: data.type,
        name: data.name.trim(),
        additional_details: data.additionalDetails?.trim() || "",
        payment_instructions: data.paymentInstructions?.trim() || "",
        is_enabled: Boolean(data.isEnabled),
        requires_approval_before_fulfillment: true,
        sort_order: manualMethods.length + 1,
        bank_name: data.bankName?.trim() || undefined,
        account_title: data.accountTitle?.trim() || undefined,
        account_number: data.accountNumber?.trim() || undefined,
        iban: data.iban?.trim() || undefined,
        raast_id: data.raastId?.trim() || undefined,
        branch_code: data.branchCode?.trim() || undefined,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    }

    tc.manual_methods = manualMethods;
    await supabase
      .from("stores")
      .update({ theme_config: tc, updated_at: new Date().toISOString() })
      .eq("id", storeId);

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

    await enforcePermission(storeId, userId, "settings.manage_other_payments");

    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    const manualMethods: StoreManualPaymentMethod[] = tc.manual_methods && Array.isArray(tc.manual_methods)
      ? [...tc.manual_methods]
      : getDefaultManualMethods(storeId);

    tc.manual_methods = manualMethods.filter((m) => m.id !== id);

    await supabase
      .from("stores")
      .update({ theme_config: tc, updated_at: new Date().toISOString() })
      .eq("id", storeId);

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

    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    tc.payment_settings = {
      ...(tc.payment_settings || {}),
      gift_card_expiration_type: type,
      gift_card_expiration_months: months || 12,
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

    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    tc.payment_settings = {
      ...(tc.payment_settings || {}),
      apple_wallet_passes_enabled: enabled,
      apple_wallet_pass_type_id: passTypeId || null,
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
// 3. CUSTOMER ACCOUNTS
// ============================================================================

export async function updateCustomerAccountSettings(
  data: Partial<CustomerAccountSettings>
): Promise<ActionResult> {
  try {
    const { storeId, client: supabase, userId, userEmail } = await getStoreAndClient();

    await enforcePermission(storeId, userId, "settings.manage_required_checkout_info");

    const { data: store } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .single();

    const tc = (store?.theme_config || {}) as Record<string, any>;
    tc.customer_accounts = {
      ...(tc.customer_accounts || {}),
      ...data,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from("stores")
      .update({ theme_config: tc, updated_at: new Date().toISOString() })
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
