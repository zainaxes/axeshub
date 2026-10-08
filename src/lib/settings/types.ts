export type RoleScope = "point_of_sale" | "store" | "organization";
export type UserType = "admin" | "pos";
export type StaffStatus = "active" | "invited" | "suspended";
export type PlanTier = "basic" | "grow" | "advanced" | "plus";
export type TrialStatus = "active" | "expired" | "converted" | "cancelled";
export type UnitSystem = "metric" | "imperial";
export type WeightUnit = "kg" | "g" | "lb" | "oz";
export type AutoFulfillMode = "all" | "gift_cards" | "none";

export interface PermissionItem {
  key: string;
  label: string;
  description: string;
  requiresManagerApprovalSupported?: boolean;
}

export interface PermissionGroup {
  id: string;
  name: string;
  permissions: PermissionItem[];
}

export interface StoreRole {
  id: string;
  store_id: string;
  name: string;
  description: string;
  scope: RoleScope;
  grant_manager_approval: boolean;
  is_system: boolean;
  created_at: string;
  updated_at: string;
  permissions?: {
    permission_key: string;
    requires_manager_approval: boolean;
  }[];
  staff_count?: number;
}

export interface StoreStaffMember {
  id: string;
  store_id: string;
  user_id: string | null;
  email: string;
  user_type: UserType;
  role_id: string | null;
  role_name?: string;
  role_scope?: RoleScope;
  secure_signin_required: boolean;
  status: StaffStatus;
  created_at: string;
  updated_at: string;
}

export interface StoreGeneralSettings {
  id: string;
  name: string;
  slug: string;
  legal_business_name: string | null;
  business_country_region: string;
  business_tax_id: string | null;
  contact_email: string | null;
  phone_number: string | null;
  address_street: string | null;
  address_city: string | null;
  address_state: string | null;
  address_postal_code: string | null;
  address_country: string;
  currency: string;
  backup_region: string;
  unit_system: UnitSystem;
  weight_unit: WeightUnit;
  store_timezone: string;
  order_id_prefix: string;
  order_id_suffix: string;
  auto_fulfill_mode: AutoFulfillMode;
  auto_archive_orders: boolean;
  brand_assets: {
    logo: string | null;
    cover: string | null;
    slogan: string;
    short_description: string;
    colors: {
      primary: string;
      contrast: string;
    };
  };
  metafields_config: {
    namespace: string;
    key: string;
    type: string;
    label: string;
    value?: string;
  }[];
  plan_tier: PlanTier;
  trial_status: TrialStatus;
  trial_ends_at: string;
  collaborator_code: string | null;
  collaborator_access_enabled: boolean;
}

export interface PlanEntitlements {
  tier: PlanTier;
  name: string;
  tagline: string;
  priceMonthly: number;
  originalPriceMonthly: number;
  staffAccountsLimit: number; // 999 = unlimited
  aiTokensPerMonth: number;
  supportTier: "Standard" | "Priority" | "24/7 Dedicated Priority";
  marketingChannels: "Standard" | "Cross-channel" | "Advanced & Attribution";
  seoFeatures: boolean;
  bundlesAndRecommendations: boolean;
  thirdPartyShippingRates: boolean;
  regionTailoring: boolean;
  scheduledLaunchesAndDiscounts: boolean;
  b2bCatalogsLimit: number; // 0 = none, 5, 999 = unlimited
  customizableCheckout: boolean;
}

export interface UserActivityLogItem {
  id: string;
  store_id: string;
  actor_name: string;
  actor_email: string;
  event_type: string;
  description: string;
  scope: string;
  metadata?: Record<string, any>;
  created_at: string;
}
