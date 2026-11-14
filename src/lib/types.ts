import type { ProductStatus } from "./constants";

export interface Store {
  id: string;
  name: string;
  slug: string;
  whatsapp_number: string | null;
  instagram_url: string | null;
  contact_number: string | null;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  user_id: string;
  store_id: string;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  store_id: string;
  name: string;
  slug: string;
  image_url?: string | null;
  storage_path?: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  store_id: string;
  category_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  overview?: string | null;
  product_care?: string | null;
  price: number;
  sale_price: number | null;
  cost_per_item?: number | null;
  sku?: string | null;
  barcode?: string | null;
  stock_tracking_enabled: boolean;
  stock_quantity: number;
  status: ProductStatus;
  is_hero_featured?: boolean;
  product_type?: string | null;
  vendor?: string | null;
  publishing_channels?: string[];
  catalogs?: string[];
  shipping_required?: boolean;
  weight?: number | null;
  weight_unit?: string | null;
  tags?: string[];
  collections?: string[];
  seo_title?: string | null;
  seo_description?: string | null;
  seo_handle?: string | null;
  options?: any[];
  custom_fields?: ProductCustomField[];
  model_3d_url?: string | null;
  images_360?: string[];
  created_at: string;
  updated_at: string;
}

export interface ProductCustomField {
  id: string;
  label: string;
  type: "text" | "textarea" | "select" | "file";
  required: boolean;
  options?: string[];
  placeholder?: string;
  max_length?: number;
}

export interface ProductImage {
  id: string;
  product_id: string;
  store_id: string;
  storage_path: string;
  alt_text: string | null;
  sort_order: number;
  created_at: string;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  store_id: string;
  name: string;
  stock_quantity: number;
  cost_per_item?: number | null;
  sku?: string | null;
  barcode?: string | null;
  created_at: string;
  updated_at: string;
}

/** Product with its related images, variants, and category */
export interface ProductWithRelations extends Product {
  images: ProductImage[];
  variants: ProductVariant[];
  category: Category | null;
}

/** Public-facing product shape (camelCase, no internal fields) */
export interface PublicProduct {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  overview?: string | null;
  productCare?: string | null;
  price: number;
  salePrice: number | null;
  stock: number;
  status: ProductStatus;
  isHero?: boolean;
  images: PublicProductImage[];
  variants: PublicProductVariant[];
  category: PublicCategory | null;
  model3dUrl?: string | null;
  images360?: string[];
  createdAt?: string;
}

export interface PublicProductImage {
  id: string;
  url: string;
  altText: string | null;
  sortOrder: number;
}

export interface PublicProductVariant {
  id: string;
  name: string;
  stock: number;
}

export interface PublicCategory {
  id: string;
  name: string;
  slug: string;
  imageUrl?: string | null;
  sortOrder: number;
}

export interface PublicStore {
  name: string;
  slug: string;
  whatsappNumber: string | null;
  instagramUrl: string | null;
  contactNumber: string | null;
  themeConfig?: ThemeConfig | null;
}

/** Generic action result for server actions */
export interface ActionResult<T = undefined> {
  success: boolean;
  error?: string;
  warning?: string;
  data?: T;
}

/** Dashboard stats */
export interface DashboardStats {
  totalProducts: number;
  totalCategories: number;
  lowStockCount: number;
  outOfStockCount: number;
}


// ==========================================
// ORDER TYPES (Shopify-Style Order Handling)
// ==========================================

export type PaymentStatus = "unpaid" | "paid" | "refunded";
export type FulfillmentStatus = "unfulfilled" | "shipped" | "delivered" | "cancelled" | "fulfilled";
export type PaymentMethod = "cod" | "bank_transfer" | "bank_deposit" | "card" | "custom";

export interface Order {
  id: string;
  store_id: string;
  order_number: number;
  order_code: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  shipping_address: string;
  city: string;
  province: string | null;
  postal_code: string | null;
  order_notes: string | null;
  subtotal: number;
  shipping_fee: number;
  discount_amount: number;
  total_price: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  fulfillment_status: FulfillmentStatus;
  payment_receipt_url?: string | null;
  payment_receipt_uploaded_at?: string | null;
  bank_account_snapshot?: Record<string, any> | null;
  courier_name: string | null;
  tracking_number: string | null;
  tracking_url: string | null;
  admin_notes: string | null;
  coupon_code?: string | null;
  courier_booking_id?: string | null;
  courier_label_url?: string | null;
  courier_status?: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  store_id: string;
  product_id: string | null;
  variant_id: string | null;
  product_name: string;
  variant_name: string | null;
  sku: string | null;
  price: number;
  quantity: number;
  image_url: string | null;
  line_total: number;
  custom_attributes?: Record<string, string> | null;
  created_at: string;
}

export interface OrderWithItems extends Order {
  items: OrderItem[];
}

export interface CreateOrderInput {
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  shippingAddress: string;
  city: string;
  province?: string;
  postalCode?: string;
  orderNotes?: string;
  paymentMethod?: PaymentMethod;
  items: {
    productId: string;
    variantId?: string;
    quantity: number;
  }[];
}


// ==========================================
// ENTERPRISE SUITE TYPES (Shopify Replacement)
// ==========================================

export type CouponDiscountType = "percentage" | "fixed" | "free_shipping";

export interface Coupon {
  id: string;
  store_id: string;
  code: string;
  discount_type: CouponDiscountType;
  discount_value: number;
  min_order_amount: number;
  usage_limit: number | null;
  times_used: number;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AbandonedCheckout {
  id: string;
  store_id: string;
  customer_name: string | null;
  customer_phone: string;
  cart_items: {
    productId: string;
    productName: string;
    variantName?: string;
    quantity: number;
    price: number;
  }[];
  subtotal: number;
  recovered: boolean;
  created_at: string;
}

export interface CustomerIntelligence {
  phone: string;
  name: string;
  totalOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  totalSpent: number;
  isVip: boolean;
  isHighRisk: boolean;
}

export interface AnalyticsMetrics {
  netSales: number;
  totalOrders: number;
  averageOrderValue: number;
  completionRate: number;
  dailyRevenue: { date: string; label: string; amount: number; count: number }[];
  topProducts: { id: string; name: string; unitsSold: number; revenue: number }[];
}


// ==========================================
// STORE TELEMETRY & NOTIFICATIONS
// ==========================================

export type StoreErrorSeverity = "info" | "warning" | "critical";

export interface StoreError {
  id: string;
  store_id: string | null;
  store_slug: string;
  error_type: string;
  message: string;
  stack_trace?: string | null;
  page_url?: string | null;
  user_agent?: string | null;
  severity: StoreErrorSeverity;
  is_resolved: boolean;
  resolved_at?: string | null;
  created_at: string;
  store_name?: string;
}

export interface StoreNotification {
  id: string;
  store_id: string;
  title: string;
  message: string;
  type: "order_created" | "lead_captured" | "system_error" | "low_stock" | "info";
  link?: string | null;
  is_read: boolean;
  created_at: string;
}


// ==========================================
// VISUAL STOREFRONT THEME CONFIG TYPES
// ==========================================

export interface AnnouncementConfig {
  enabled: boolean;
  text: string;
}

export interface HeroConfig {
  eyebrow: string;
  headingLine1: string;
  headingLine2: string;
  description: string;
  primaryBtnText?: string;
  secondaryBtnText?: string;
  featuredProductId?: string | null;
  backgroundImages?: string[];
}

export interface BrandingConfig {
  accentColor: string;
  badgeText: string;
}

export interface ReviewItem {
  name: string;
  city: string;
  rating: number;
  comment: string;
}

export interface SocialProofConfig {
  enabled: boolean;
  badge: string;
  reviews: ReviewItem[];
}

export interface ShippingConfig {
  deliveryFee: number;
  freeShippingEnabled: boolean;
  freeShippingThreshold: number | null;
  estimatedDays?: string;
}

export interface ThemeConfig {
  announcement: AnnouncementConfig;
  hero: HeroConfig;
  branding: BrandingConfig;
  socialProof: SocialProofConfig;
  shipping?: ShippingConfig;
}

// ==========================================
// CUSTOMER PROFILE & COMMUNITY REVIEWS
// ==========================================

export interface BuilderPage {
  id: string;
  store_id: string;
  page_name: string;
  page_slug: string;
  html: string | null;
  css: string | null;
  components_json: any | null;
  styles_json: any | null;
  created_at: string;
  updated_at: string;
}

export interface CustomerCartItem {
  id: string;
  name: string;
  price: number;
  size?: string;
  quantity: number;
  image?: string;
}

export interface CustomerProfile {
  id: string;
  store_id: string;
  email: string;
  name: string;
  phone?: string | null;
  shipping_address?: string | null;
  avatar_url?: string | null;
  cart_items: CustomerCartItem[];
  loyalty_points?: number;
  vip_tier?: "Bronze" | "Silver" | "Gold" | "VIP";
  total_spent?: number;
  last_active_at?: string;
  created_at: string;
  updated_at: string;
}

export interface StoreReview {
  id: string;
  store_id: string;
  customer_id: string;
  customer_name: string;
  customer_city?: string | null;
  product_id?: string | null;
  subject: string;
  comment: string;
  rating: number;
  agree_count: number;
  disagree_count: number;
  user_vote?: "agree" | "disagree" | null;
  status: "published" | "pending" | "rejected";
  is_verified_buyer: boolean;
  is_pinned: boolean;
  merchant_reply?: string | null;
  replied_at?: string | null;
  created_at: string;
  updated_at: string;
  product?: { id: string; name: string } | null;
}

export interface ReviewVote {
  id: string;
  review_id: string;
  customer_id: string;
  vote_type: "agree" | "disagree";
  created_at: string;
}

// ==========================================
// UPSELLS & CROSS-SELLS ENGINE (Shopify App Replacement)
// ==========================================

export type UpsellOfferType = "product_addon" | "checkout_bump" | "frequently_bought_together";
export type UpsellDiscountType = "percentage" | "fixed" | "none";

export interface UpsellOffer {
  id: string;
  store_id: string;
  title: string;
  description: string | null;
  offer_type: UpsellOfferType;
  trigger_product_id: string | null;
  offer_product_id: string;
  discount_type: UpsellDiscountType;
  discount_value: number;
  is_active: boolean;
  impressions_count: number;
  conversions_count: number;
  created_at: string;
  updated_at: string;
  trigger_product?: { id: string; name: string } | null;
  offer_product?: { id: string; name: string; price: number; sale_price: number | null } | null;
}

// ==========================================
// MARKETING AUTOMATION & RECOVERY (Klaviyo / SMSBump Replacement)
// ==========================================

export type AutomationTriggerEvent =
  | "abandoned_checkout"
  | "order_created"
  | "order_shipped"
  | "order_delivered"
  | "customer_registered";

export type AutomationChannel = "whatsapp_link" | "email" | "webhook";

export interface AutomationRule {
  id: string;
  store_id: string;
  trigger_event: AutomationTriggerEvent;
  channel: AutomationChannel;
  delay_minutes: number;
  is_active: boolean;
  template_subject: string | null;
  template_body: string;
  created_at: string;
  updated_at: string;
}

export interface LoyaltyTransaction {
  id: string;
  store_id: string;
  customer_id: string;
  points: number;
  reason: string;
  order_id?: string | null;
  created_at: string;
}

// ==========================================
// TIERED QUANTITY BREAKS (Kaching Bundles Replacement)
// ==========================================

export interface QuantityBreak {
  id: string;
  store_id: string;
  product_id: string | null;
  min_quantity: number;
  discount_percentage: number;
  badge_label: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  product?: { id: string; name: string; price: number } | null;
}

// ==========================================
// CUSTOMER SUPPORT & TICKETING (Gorgias Replacement)
// ==========================================

export type TicketStatus = "open" | "in_progress" | "resolved" | "closed";
export type TicketPriority = "low" | "normal" | "urgent";

export interface SupportTicket {
  id: string;
  store_id: string;
  ticket_number: number;
  customer_name: string;
  customer_email: string | null;
  customer_phone: string;
  order_code: string | null;
  subject: string;
  message: string;
  status: TicketStatus;
  priority: TicketPriority;
  merchant_notes: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

// ==========================================
// RETURNS & EXCHANGES PORTAL (Loop Returns Replacement)
// ==========================================

export type ReturnRequestType = "refund" | "exchange" | "store_credit";
export type ReturnReason =
  | "defective_or_damaged"
  | "wrong_item_received"
  | "size_fit_issue"
  | "not_as_described"
  | "changed_mind";
export type ReturnStatus = "pending" | "approved" | "rejected" | "completed";

export interface OrderReturnItem {
  product_id?: string;
  product_name: string;
  variant_name?: string;
  quantity: number;
  reason: ReturnReason;
}

export interface OrderReturn {
  id: string;
  store_id: string;
  order_id: string;
  order_code: string;
  customer_name: string;
  customer_phone: string;
  request_type: ReturnRequestType;
  reason: ReturnReason;
  status: ReturnStatus;
  customer_notes: string | null;
  merchant_notes: string | null;
  items_json: OrderReturnItem[];
  exchange_item_name: string | null;
  created_at: string;
  updated_at: string;
}

// ==========================================
// WISHLIST & SAVED ITEMS (Wishlist Plus Replacement)
// ==========================================

export interface CustomerWishlistItem {
  id: string;
  store_id: string;
  customer_id?: string | null;
  guest_token?: string | null;
  product_id: string;
  created_at: string;
  product?: {
    id: string;
    name: string;
    slug: string;
    price: number;
    sale_price: number | null;
    stock_quantity: number;
    product_images?: { id: string; storage_path: string }[];
  } | null;
}

// ==========================================
// ADVANCED DISCOUNTS ENGINE (Shopify Parity)
// ==========================================

export type DiscountType = "amount_off_product" | "buy_x_get_y" | "amount_off_order" | "free_shipping";
export type DiscountMethod = "code" | "automatic";
export type DiscountValueType = "percentage" | "fixed_amount" | "free";
export type DiscountAppliesTo = "all" | "specific_products" | "specific_collections";
export type DiscountEligibility = "all" | "customer_segments" | "specific_customers";
export type DiscountMinimumRequirement = "none" | "min_amount" | "min_quantity";

export interface BuyXGetYConfig {
  buysQuantity?: number;
  buysValue?: number;
  buysType?: "quantity" | "amount";
  buysAppliesTo?: "specific_products" | "specific_collections";
  buysTargetIds?: string[];
  getsQuantity?: number;
  getsAppliesTo?: "specific_products" | "specific_collections";
  getsTargetIds?: string[];
  discountValueType?: DiscountValueType;
  discountValue?: number;
  maxUsesPerOrder?: number | null;
}

export interface DiscountCombinations {
  product_discounts: boolean;
  order_discounts: boolean;
  shipping_discounts: boolean;
}

export interface Discount {
  id: string;
  store_id: string;
  title: string;
  code: string | null;
  discount_type: DiscountType;
  method: DiscountMethod;
  value_type: DiscountValueType;
  value: number;
  applies_to: DiscountAppliesTo;
  target_ids: string[];
  buy_x_get_y_config?: BuyXGetYConfig;
  eligibility: DiscountEligibility;
  eligible_customer_ids: string[];
  minimum_requirement_type: DiscountMinimumRequirement;
  minimum_requirement_value: number;
  usage_limit_total: number | null;
  usage_limit_per_customer: boolean;
  total_usage_count: number;
  combinations: DiscountCombinations;
  starts_at: string;
  ends_at: string | null;
  is_active: boolean;
  sales_channel_access: string[];
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface DiscountRedemption {
  id: string;
  discount_id: string;
  store_id: string;
  order_id: string | null;
  customer_email: string | null;
  amount_discounted: number;
  redeemed_at: string;
}

// ==========================================
// POINT OF SALE (POS) ECOSYSTEM
// ==========================================

export type PosSessionStatus = "open" | "closed";
export type PosCashActionType = "addition" | "removal" | "drawer_open";
export type PosDeviceType = "terminal" | "tablet" | "phone";
export type PosDeviceStatus = "active" | "inactive" | "pending";

export interface PosRegisterSession {
  id: string;
  store_id: string;
  register_name: string;
  opened_by_user_id?: string | null;
  opened_by_name: string;
  cash_at_open: number;
  cash_at_close?: number | null;
  cash_activity: number;
  discrepancy: number;
  status: PosSessionStatus;
  opened_at: string;
  closed_at?: string | null;
}

export interface PosCashLog {
  id: string;
  session_id: string;
  store_id: string;
  action_type: PosCashActionType;
  amount: number;
  reason_code?: string | null;
  created_at: string;
}

export interface PosDevice {
  id: string;
  store_id: string;
  name: string;
  device_type: PosDeviceType;
  device_identifier?: string | null;
  os_version?: string | null;
  app_version?: string | null;
  status: PosDeviceStatus;
  last_seen_at: string;
  created_at: string;
}

export interface PosSettings {
  store_id: string;
  reason_codes_enabled: boolean;
  recent_carts_expiry_hours: number;
  refund_to_store_credit: boolean;
  require_return_reasons: boolean;
  updated_at: string;
}




