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
  price: number;
  sale_price: number | null;
  stock_tracking_enabled: boolean;
  stock_quantity: number;
  status: ProductStatus;
  is_hero_featured?: boolean;
  created_at: string;
  updated_at: string;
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
  price: number;
  salePrice: number | null;
  stock: number;
  status: ProductStatus;
  isHero?: boolean;
  images: PublicProductImage[];
  variants: PublicProductVariant[];
  category: PublicCategory | null;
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
  sortOrder: number;
}

export interface PublicStore {
  name: string;
  slug: string;
  whatsappNumber: string | null;
  instagramUrl: string | null;
  contactNumber: string | null;
}

/** Generic action result for server actions */
export interface ActionResult {
  success: boolean;
  error?: string;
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
export type FulfillmentStatus = "unfulfilled" | "shipped" | "delivered" | "cancelled";
export type PaymentMethod = "cod" | "bank_transfer" | "card" | "custom";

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
  courier_name: string | null;
  tracking_number: string | null;
  tracking_url: string | null;
  admin_notes: string | null;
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
