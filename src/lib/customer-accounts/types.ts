/**
 * Axes Hub CUSTOMER ACCOUNTS & IDENTITY ENGINE — TYPE DEFINITIONS
 * Scoped to store_id (multi-tenant isolation)
 */

export interface CustomerAddress {
  id: string;
  first_name: string;
  last_name: string;
  company?: string | null;
  phone?: string | null;
  address1: string;
  address2?: string | null;
  city: string;
  province?: string | null;
  postal_code?: string | null;
  country: string;
  is_default: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface CustomerConsent {
  channel: 'email' | 'sms' | 'whatsapp';
  purpose: 'marketing' | 'order_updates' | 'promotions';
  status: 'opted_in' | 'opted_out';
  source: string;
  captured_at: string;
  withdrawn_at?: string | null;
}

export interface SavedWishlistItem {
  id: string;
  product_id: string;
  variant_id?: string | null;
  title: string;
  price: number;
  image_url?: string | null;
  added_at: string;
}

export interface CustomerProfileData {
  id: string;
  store_id: string;
  email: string;
  name: string;
  phone?: string | null;
  shipping_address?: string | null;
  avatar_url?: string | null;
  cart_items?: any[];
  session_token?: string | null;
  last_active_at?: string;
  created_at: string;
  updated_at: string;
  // Extended CRM fields
  addresses?: CustomerAddress[];
  consents?: CustomerConsent[];
  saved_items?: SavedWishlistItem[];
  status?: 'ACTIVE' | 'INVITED' | 'DISABLED';
  tags?: string[];
  notes?: string | null;
  total_spent?: number;
  orders_count?: number;
  marketing_opt_in?: boolean;
}

export interface CustomerSessionPayload {
  sessionToken: string;
  customerId: string;
  storeId: string;
  email: string;
  name: string;
  expiresAt: string;
}

export interface CartLineItem {
  id?: string;
  product_id: string;
  variant_id?: string | null;
  title: string;
  variant_title?: string | null;
  quantity: number;
  price: number;
  image_url?: string | null;
  sku?: string | null;
  selected_options?: Record<string, string>;
}

export interface CartMergeResult {
  cart_items: CartLineItem[];
  subtotal: number;
  revision: number;
  merged_count: number;
}
