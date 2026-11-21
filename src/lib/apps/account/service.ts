import { SupabaseClient } from "@supabase/supabase-js";
import { AppMarketService } from "../service";

export interface PortalSettings {
  store_id: string;
  allow_registration: boolean;
  allow_guest_order_lookup: boolean;
  require_email_verification: boolean;
  allow_account_deletion_requests: boolean;
  allow_data_export_requests: boolean;
  created_at: string;
  updated_at: string;
}

export interface CustomerAddress {
  id: string;
  store_id: string;
  customer_id: string;
  label: string;
  first_name: string;
  last_name: string;
  company?: string | null;
  address1: string;
  address2?: string | null;
  city: string;
  province?: string | null;
  postal_code: string;
  country_code: string;
  phone?: string | null;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface PrivacyRequest {
  id: string;
  store_id: string;
  customer_id: string;
  request_type: "data_export" | "account_deletion";
  status: "pending" | "processing" | "completed" | "rejected";
  notes?: string | null;
  created_at: string;
  updated_at: string;
  customer?: {
    email: string;
    name: string;
  };
}

export interface PortalNavigationItem {
  id: string;
  label: string;
  href: string;
  appSlug?: string;
  isAppIntegrated: boolean;
}

export interface AccountAnalytics {
  registeredCustomers: number;
  totalSavedAddresses: number;
  pendingPrivacyRequests: number;
  activeIntegratedApps: string[];
}

export class AccountService {
  constructor(private supabase: SupabaseClient) {}

  /**
   * Get portal settings for store or return default configuration
   */
  async getSettings(storeId: string): Promise<PortalSettings> {
    const { data, error } = await this.supabase
      .from("customer_portal_settings")
      .select("*")
      .eq("store_id", storeId)
      .maybeSingle();

    if (error) throw error;
    if (data) return data as PortalSettings;

    const defaultSettings: PortalSettings = {
      store_id: storeId,
      allow_registration: true,
      allow_guest_order_lookup: true,
      require_email_verification: false,
      allow_account_deletion_requests: true,
      allow_data_export_requests: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const { data: created, error: insertError } = await this.supabase
      .from("customer_portal_settings")
      .insert(defaultSettings)
      .select()
      .single();

    if (insertError) throw insertError;
    return created as PortalSettings;
  }

  /**
   * Update portal settings
   */
  async updateSettings(
    storeId: string,
    updates: Partial<PortalSettings>
  ): Promise<PortalSettings> {
    const { data, error } = await this.supabase
      .from("customer_portal_settings")
      .upsert({
        store_id: storeId,
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) throw error;
    return data as PortalSettings;
  }

  /**
   * List customer addresses (strictly scoped to store_id and customer_id)
   */
  async getAddresses(storeId: string, customerId: string): Promise<CustomerAddress[]> {
    const { data, error } = await this.supabase
      .from("customer_addresses")
      .select("*")
      .eq("store_id", storeId)
      .eq("customer_id", customerId)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) throw error;
    return (data || []) as CustomerAddress[];
  }

  /**
   * Add a customer address
   */
  async addAddress(
    storeId: string,
    customerId: string,
    address: Omit<CustomerAddress, "id" | "store_id" | "customer_id" | "created_at" | "updated_at">
  ): Promise<CustomerAddress> {
    // If marked default, unset any existing defaults first
    if (address.is_default) {
      await this.supabase
        .from("customer_addresses")
        .update({ is_default: false })
        .eq("store_id", storeId)
        .eq("customer_id", customerId);
    }

    const { data, error } = await this.supabase
      .from("customer_addresses")
      .insert({
        store_id: storeId,
        customer_id: customerId,
        ...address,
      })
      .select()
      .single();

    if (error) throw error;
    return data as CustomerAddress;
  }

  /**
   * Set an address as default, unsetting all others for this customer
   */
  async setDefaultAddress(storeId: string, customerId: string, addressId: string): Promise<void> {
    // Unset all defaults
    await this.supabase
      .from("customer_addresses")
      .update({ is_default: false })
      .eq("store_id", storeId)
      .eq("customer_id", customerId);

    // Set targeted address as default
    const { error } = await this.supabase
      .from("customer_addresses")
      .update({ is_default: true })
      .eq("store_id", storeId)
      .eq("customer_id", customerId)
      .eq("id", addressId);

    if (error) throw error;
  }

  /**
   * Delete customer address
   */
  async deleteAddress(storeId: string, customerId: string, addressId: string): Promise<void> {
    const { error } = await this.supabase
      .from("customer_addresses")
      .delete()
      .eq("store_id", storeId)
      .eq("customer_id", customerId)
      .eq("id", addressId);

    if (error) throw error;
  }

  /**
   * Strictly isolated customer orders query preventing IDOR
   */
  async getCustomerOrders(storeId: string, customerId: string): Promise<any[]> {
    const { data, error } = await this.supabase
      .from("orders")
      .select(`
        id,
        order_number,
        status,
        fulfillment_status,
        payment_status,
        total_amount,
        currency,
        created_at,
        order_items (
          id,
          product_id,
          quantity,
          unit_price,
          total_price
        )
      `)
      .eq("store_id", storeId)
      .eq("customer_id", customerId)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data || [];
  }

  /**
   * Determine customer portal navigation dynamically based on installed apps
   */
  async getPortalNavigation(
    storeId: string,
    appMarket: AppMarketService
  ): Promise<PortalNavigationItem[]> {
    const coreLinks: PortalNavigationItem[] = [
      { id: "orders", label: "Orders & Purchases", href: "/account/orders", isAppIntegrated: false },
      { id: "addresses", label: "Address Book", href: "/account/addresses", isAppIntegrated: false },
      { id: "profile", label: "Profile & Privacy", href: "/account/profile", isAppIntegrated: false },
    ];

    // Conditionally check installed apps
    const [hasKeeps, hasTrace, hasReturn, hasPerk, hasPurse] = await Promise.all([
      appMarket.isAppInstalled(storeId, "keeps"),
      appMarket.isAppInstalled(storeId, "trace"),
      appMarket.isAppInstalled(storeId, "return"),
      appMarket.isAppInstalled(storeId, "perk"),
      appMarket.isAppInstalled(storeId, "purse"),
    ]);

    if (hasKeeps) {
      coreLinks.push({
        id: "keeps",
        label: "Saved Items & Wishlists",
        href: "/account/wishlist",
        appSlug: "keeps",
        isAppIntegrated: true,
      });
    }

    if (hasTrace) {
      coreLinks.push({
        id: "trace",
        label: "Live Shipment Tracking",
        href: "/account/tracking",
        appSlug: "trace",
        isAppIntegrated: true,
      });
    }

    if (hasReturn) {
      coreLinks.push({
        id: "return",
        label: "Returns & Exchanges",
        href: "/account/returns",
        appSlug: "return",
        isAppIntegrated: true,
      });
    }

    if (hasPerk) {
      coreLinks.push({
        id: "perk",
        label: "Loyalty & VIP Perks",
        href: "/account/rewards",
        appSlug: "perk",
        isAppIntegrated: true,
      });
    }

    if (hasPurse) {
      coreLinks.push({
        id: "purse",
        label: "Store Credit & Gift Cards",
        href: "/account/wallet",
        appSlug: "purse",
        isAppIntegrated: true,
      });
    }

    return coreLinks;
  }

  /**
   * Submit privacy compliance request (GDPR/CCPA)
   */
  async submitPrivacyRequest(
    storeId: string,
    customerId: string,
    requestType: "data_export" | "account_deletion",
    notes?: string
  ): Promise<PrivacyRequest> {
    const { data, error } = await this.supabase
      .from("customer_privacy_requests")
      .insert({
        store_id: storeId,
        customer_id: customerId,
        request_type: requestType,
        notes: notes || null,
        status: "pending",
      })
      .select()
      .single();

    if (error) throw error;
    return data as PrivacyRequest;
  }

  /**
   * Merchant review for privacy compliance requests
   */
  async getPrivacyRequests(storeId: string): Promise<PrivacyRequest[]> {
    const { data, error } = await this.supabase
      .from("customer_privacy_requests")
      .select(`
        *,
        customer:customer_profiles (
          email,
          name
        )
      `)
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return (data || []) as PrivacyRequest[];
  }

  /**
   * Account analytics for merchant dashboard
   */
  async getAccountAnalytics(storeId: string): Promise<AccountAnalytics> {
    const { count: registeredCustomers } = await this.supabase
      .from("customer_profiles")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId);

    const { count: totalSavedAddresses } = await this.supabase
      .from("customer_addresses")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId);

    const { count: pendingPrivacyRequests } = await this.supabase
      .from("customer_privacy_requests")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("status", "pending");

    return {
      registeredCustomers: registeredCustomers || 0,
      totalSavedAddresses: totalSavedAddresses || 0,
      pendingPrivacyRequests: pendingPrivacyRequests || 0,
      activeIntegratedApps: [],
    };
  }
}
