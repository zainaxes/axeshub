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

