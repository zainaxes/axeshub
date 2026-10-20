/**
 * Medusa 2 — Complete Functional Data Models & Types
 * Conforms strictly to Medusa 2 architecture and interfaces.
 */

// ─── 1. Product & Variants ───────────────────────────────────────────────────
export interface MedusaProductOptionValue {
  id: string;
  value: string;
  metadata?: Record<string, unknown>;
}

export interface MedusaProductOption {
  id: string;
  title: string; // e.g. "Size", "Color"
  product_id: string;
  values: MedusaProductOptionValue[];
}

export interface MedusaMoneyAmount {
  id: string;
  currency_code: string; // e.g. "pkr", "usd"
  amount: number;
  min_quantity?: number;
  max_quantity?: number;
  price_list_id?: string;
}

export interface MedusaProductVariant {
  id: string;
  title: string;
  sku?: string;
  barcode?: string;
  product_id: string;
  prices: MedusaMoneyAmount[];
  options: { option_id: string; value: string }[];
  inventory_quantity: number;
  manage_inventory: boolean;
  allow_backorder: boolean;
  weight?: number;
  metadata?: Record<string, unknown>;
}

export interface MedusaProductCategory {
  id: string;
  name: string;
  handle: string;
  parent_category_id?: string;
  category_children?: MedusaProductCategory[];
}

export interface MedusaProductCollection {
  id: string;
  title: string;
  handle: string;
}

export interface MedusaProduct {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  handle: string;
  status: "draft" | "proposed" | "published" | "rejected";
  thumbnail?: string;
  images: { id: string; url: string }[];
  options: MedusaProductOption[];
  variants: MedusaProductVariant[];
  categories?: MedusaProductCategory[];
  collection?: MedusaProductCollection;
  tags?: { id: string; value: string }[];
  sales_channels?: { id: string; name: string }[];
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

// ─── 2. Inventory & Stock Locations ──────────────────────────────────────────
export interface MedusaStockLocation {
  id: string;
  name: string;
  address?: {
    address_1: string;
    city: string;
    province?: string;
    postal_code?: string;
    country_code: string;
    phone?: string;
  };
  metadata?: Record<string, unknown>;
}

export interface MedusaInventoryLevel {
  id: string;
  inventory_item_id: string;
  location_id: string;
  stocked_quantity: number;
  reserved_quantity: number;
  available_quantity: number;
}

export interface MedusaInventoryItem {
  id: string;
  sku: string;
  title?: string;
  location_levels: MedusaInventoryLevel[];
  reserved_quantity: number;
  stocked_quantity: number;
}

// ─── 3. Cart & Line Items ────────────────────────────────────────────────────
export interface MedusaCartItem {
  id: string;
  cart_id: string;
  product_id: string;
  variant_id: string;
  title: string;
  variant_title?: string;
  thumbnail?: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
  discount_total: number;
  total: number;
  metadata?: Record<string, unknown>;
}

export interface MedusaAddress {
  first_name: string;
  last_name?: string;
  phone: string;
  address_1: string;
  address_2?: string;
  city: string;
  province?: string;
  postal_code?: string;
  country_code: string;
}

export interface MedusaShippingMethod {
  id: string;
  shipping_option_id: string;
  name: string;
  price: number;
  data?: Record<string, unknown>;
}

export interface MedusaCart {
  id: string;
  email?: string;
  customer_id?: string;
  sales_channel_id?: string;
  region_id: string;
  currency_code: string;
  items: MedusaCartItem[];
  shipping_address?: MedusaAddress;
  billing_address?: MedusaAddress;
  shipping_methods: MedusaShippingMethod[];
  subtotal: number;
  discount_total: number;
  shipping_total: number;
  tax_total: number;
  total: number;
  promotions: string[];
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

// ─── 4. Orders & Draft Orders ────────────────────────────────────────────────
export type MedusaOrderStatus =
  | "pending"
  | "completed"
  | "archived"
  | "canceled"
  | "requires_action";

export type MedusaFulfillmentStatus =
  | "not_fulfilled"
  | "partially_fulfilled"
  | "fulfilled"
  | "partially_shipped"
  | "shipped"
  | "partially_returned"
  | "returned"
  | "canceled"
  | "requires_action";

export type MedusaPaymentStatus =
  | "not_paid"
  | "awaiting"
  | "authorized"
  | "partially_authorized"
  | "captured"
  | "partially_captured"
  | "refunded"
  | "partially_refunded"
  | "canceled"
  | "requires_action";

export interface MedusaOrder {
  id: string;
  display_id: number;
  status: MedusaOrderStatus;
  fulfillment_status: MedusaFulfillmentStatus;
  payment_status: MedusaPaymentStatus;
  currency_code: string;
  email: string;
  customer_id?: string;
  items: MedusaCartItem[];
  shipping_address: MedusaAddress;
  billing_address?: MedusaAddress;
  shipping_methods: MedusaShippingMethod[];
  subtotal: number;
  discount_total: number;
  shipping_total: number;
  tax_total: number;
  total: number;
  paid_total: number;
  refunded_total: number;
  sales_channel_id?: string;
  is_draft?: boolean;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

// ─── 5. Promotions & Campaigns ───────────────────────────────────────────────
export type MedusaPromotionType = "standard" | "buy_get";
export type MedusaApplicationMethodType = "fixed" | "percentage";
export type MedusaAllocationType = "across" | "each";

export interface MedusaPromotion {
  id: string;
  code: string;
  type: MedusaPromotionType;
  is_automatic: boolean;
  application_method: {
    type: MedusaApplicationMethodType;
    value: number;
    allocation: MedusaAllocationType;
    currency_code?: string;
    max_quantity?: number;
    apply_to_quantity?: number;
    buy_rules_min_quantity?: number;
  };
  campaign_id?: string;
  rules?: { attribute: string; operator: string; values: string[] }[];
  start_date?: string;
  end_date?: string;
  is_active: boolean;
  metadata?: Record<string, unknown>;
}

// ─── 6. Customers & Customer Groups ──────────────────────────────────────────
export interface MedusaCustomerGroup {
  id: string;
  name: string;
  metadata?: Record<string, unknown>;
}

export interface MedusaCustomer {
  id: string;
  email: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
  has_account: boolean;
  groups?: MedusaCustomerGroup[];
  addresses: MedusaAddress[];
  orders?: MedusaOrder[];
  metadata?: Record<string, unknown>;
  created_at: string;
}

// ─── 7. Shipping Profiles & Options ──────────────────────────────────────────
export interface MedusaShippingOption {
  id: string;
  name: string;
  region_id: string;
  profile_id: string;
  provider_id: string;
  price_type: "flat_rate" | "calculated";
  amount: number;
  is_return: boolean;
  requirements?: { type: "min_subtotal" | "max_subtotal"; amount: number }[];
  metadata?: Record<string, unknown>;
}

// ─── 8. Regions & Currencies ─────────────────────────────────────────────────
export interface MedusaRegion {
  id: string;
  name: string;
  currency_code: string;
  tax_rate: number;
  countries: { id: string; iso_2: string; display_name: string }[];
  payment_providers: { id: string }[];
}

// ─── 9. Sales Channels ───────────────────────────────────────────────────────
export interface MedusaSalesChannel {
  id: string;
  name: string;
  description?: string;
  is_disabled: boolean;
  metadata?: Record<string, unknown>;
}

// ─── 10. Pakistan Commerce Extensions (zainaxes Super-Powers) ───────────────────
export interface zainaxesPaymentOptions {
  provider: "cod" | "jazzcash" | "easypaisa" | "bank_transfer" | "whatsapp_order" | "stripe";
  proof_file_url?: string;
  transaction_id?: string;
  whatsapp_number?: string;
}

export interface zainaxesShippingConfig {
  courier_provider: "trax" | "tcs" | "leopards" | "postex" | "manual";
  delivery_fee: number;
  free_shipping_enabled: boolean;
  free_shipping_threshold: number;
  fuel_surcharge_percent?: number;
}
