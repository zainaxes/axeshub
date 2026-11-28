export interface StoreSummary {
  id: string;
  name: string;
  slug: string;
  currency: string;
  role: "owner" | "staff" | "superadmin";
}

export interface MerchantContext {
  userId: string;
  userEmail: string;
  role: "owner" | "staff" | "superadmin";
  isSuperAdmin: boolean;
  storeId: string;
  storeName: string;
  storeSlug: string;
  currency: string;
  planTier: string;
  isPublished: boolean;
  liveUrl: string;
  availableStores: StoreSummary[];
}

export interface DashboardMetrics {
  todaySales: number;
  todayOrdersCount: number;
  totalRevenue: number;
  totalOrdersCount: number;
  pendingOrdersCount: number;
  totalProductsCount: number;
  totalCategoriesCount: number;
  totalDiscountsCount: number;
  totalCustomersCount: number;
  outOfStockCount: number;
  lowStockCount: number;
}

export interface UrgentAlert {
  type: string;
  title: string;
  route: string;
}

export interface SetupChecklistItem {
  key: string;
  label: string;
  completed: boolean;
}

export interface OrderSummary {
  id: string;
  order_number?: number;
  order_code?: string;
  customer_name: string;
  customer_phone?: string | null;
  customer_email?: string | null;
  city?: string | null;
  shipping_address?: string | null;
  total_price: number;
  subtotal?: number;
  discount_amount?: number;
  shipping_fee?: number;
  payment_method?: string | null;
  payment_status: string;
  fulfillment_status: string;
  courier_name?: string | null;
  tracking_number?: string | null;
  admin_notes?: string | null;
  created_at: string;
}

export interface OrderItem {
  id: string;
  product_id?: string | null;
  product_name: string;
  variant_name?: string | null;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface OrderEvent {
  id: string;
  event_type: string;
  actor_type?: string | null;
  message: string;
  created_at: string;
}

export interface ProductImage {
  id: string;
  storage_path: string;
  url: string | null;
}

export interface ProductVariant {
  id: string;
  name: string;
  stock_quantity: number;
  sku?: string | null;
  barcode?: string | null;
}

export interface ProductRecord {
  id: string;
  name: string;
  slug: string;
  price: number;
  sale_price?: number | null;
  sku?: string | null;
  barcode?: string | null;
  description?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  stock_quantity: number;
  stock_tracking_enabled: boolean;
  status: "published" | "draft";
  category_id?: string | null;
  categories?: { id: string; name: string } | null;
  images?: ProductImage[];
  primaryImageUrl?: string | null;
  product_variants?: ProductVariant[];
  created_at: string;
}

export interface ContextResponse {
  context: MerchantContext;
  metrics: DashboardMetrics;
  urgentAlerts: UrgentAlert[];
  checklist: SetupChecklistItem[];
  recentOrders: OrderSummary[];
  recentProducts: Partial<ProductRecord>[];
}

export interface CategoryRecord {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
  productCount: number;
}

export interface CustomerRecord {
  id: string;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  shipping_address?: string | null;
  cart_items?: any[];
  last_active_at?: string | null;
  created_at: string;
  ordersCount: number;
  totalSpent: number;
  abandonedCartCount: number;
}

export interface AnalyticsResponse {
  days: number;
  currency: string;
  summary: {
    grossSales: number;
    netSales: number;
    discounts: number;
    shipping: number;
    taxes: number;
    refunds: number;
    orderCount: number;
    averageOrderValue: number;
  };
  series: { date: string; revenue: number; orders: number }[];
  topProducts: { name: string; quantity: number; revenue: number }[];
}

export interface CouponRecord {
  id: string;
  code: string;
  discount_type: "percentage" | "fixed" | "free_shipping";
  discount_value: number;
  min_order_amount: number;
  usage_limit?: number | null;
  times_used: number;
  is_active: boolean;
  created_at: string;
}

export interface OperationsResponse {
  returns: any[];
  reviews: any[];
  tickets: any[];
  posSessions: any[];
}

export interface MarketAppRecord {
  slug: string;
  name: string;
  tagline: string;
  category: string;
  version: string;
  description: string;
  features: string[];
  installation: { status: string; settings?: Record<string, any> } | null;
  isInstalled: boolean;
}

export interface AgentConversationSummary {
  id: string;
  title: string;
  updated_at?: string;
  created_at?: string;
}

export interface AgentMessageItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  steps?: { id: string; label: string; detail?: string; status: string }[];
  createdAt?: string;
}

export interface StoreSettingsResponse {
  store: {
    id: string;
    name: string;
    slug: string;
    currency: string;
    whatsappNumber: string;
    contactNumber: string;
    planTier: string;
    shippingFee: number;
    freeShippingThreshold: number;
    codEnabled: boolean;
    bankDetails: Record<string, any> | null;
    holidayMode: boolean;
  };
  staff: any[];
  roles: any[];
  connectors: any[];
  backups: any[];
}

export interface RemoteNavItem {
  label: string;
  href: string;
  section: "core" | "channels" | "apps";
  external?: boolean;
}

export interface MobileRemoteConfig {
  appId: string;
  appName: string;
  latestVersionCode: number;
  latestVersionName: string;
  minSupportedVersionCode: number;
  forceUpdate: boolean;
  apkUrl: string;
  releaseNotes: string;
  disabledFeatures: string[];
  customNavItems: RemoteNavItem[];
  announcement: { enabled: boolean; text: string; href?: string };
  maintenanceMode: { enabled: boolean; message: string };
  updatedAt: string;
  source: "default" | "env" | "cloudflare-r2";
}
