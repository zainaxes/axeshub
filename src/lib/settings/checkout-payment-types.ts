export type ContactMethod = "phone_or_email" | "email_only";
export type FieldBehavior = "dont_include" | "optional" | "required";
export type NameRequirement = "first_and_last_name" | "only_last_name";
export type PaymentCaptureMethod = "automatic" | "manual";
export type ManualPaymentType = "cod" | "bank_deposit" | "money_order" | "custom";
export type GiftCardExpirationType = "no_expiry" | "expires_after_months";

export interface CheckoutConfiguration {
  id: string;
  store_id: string;
  name: string;
  is_active: boolean;
  contact_method: ContactMethod;
  show_shop_tracking_link: boolean;
  require_signin: boolean;
  name_requirement: NameRequirement;
  company_name_behavior: FieldBehavior;
  address_line_2_behavior: FieldBehavior;
  shipping_phone_behavior: FieldBehavior;
  email_marketing_enabled: boolean;
  email_marketing_preselect: boolean;
  email_marketing_copy: string;
  sms_marketing_enabled: boolean;
  sms_marketing_copy: string;
  whatsapp_marketing_enabled: boolean;
  whatsapp_marketing_copy: string;
  tipping_enabled: boolean;
  tipping_percentages: number[];
  checkout_language: string;
  use_shipping_as_billing: boolean;
  add_to_cart_limit_enabled: boolean;
  max_cart_item_quantity: number;
  checkout_rules: CheckoutRuleItem[];
  created_at: string;
  updated_at: string;
}

export interface CheckoutRuleItem {
  id: string;
  type: "product_limit" | "age_verification" | "custom";
  name: string;
  is_active: boolean;
  config: Record<string, any>;
}

export interface StorePaymentGateway {
  id: string;
  store_id: string;
  provider_key: string;
  display_name: string;
  is_enabled: boolean;
  credentials?: Record<string, any>;
  transaction_fee_rate: number;
  created_at: string;
  updated_at: string;
}

export interface StoreManualPaymentMethod {
  id: string;
  store_id: string;
  type: ManualPaymentType;
  name: string;
  additional_details: string;
  payment_instructions: string;
  is_enabled: boolean;
  requires_approval_before_fulfillment: boolean;
  sort_order: number;
  bank_name?: string;
  account_title?: string;
  account_number?: string;
  iban?: string;
  raast_id?: string;
  branch_code?: string;
  created_at: string;
  updated_at: string;
}

export interface StorePaymentSettings {
  payment_capture_method: PaymentCaptureMethod;
  gift_card_expiration_type: GiftCardExpirationType;
  gift_card_expiration_months: number;
  apple_wallet_passes_enabled: boolean;
  apple_wallet_pass_type_id: string | null;
}

export interface CustomerAccountSettings {
  customer_accounts_sign_in_links_enabled: boolean;
  customer_accounts_version: "classic" | "new";
  customer_accounts_url: string;
  customer_accounts_self_serve_returns: boolean;
  customer_accounts_store_credit_visible: boolean;
}
