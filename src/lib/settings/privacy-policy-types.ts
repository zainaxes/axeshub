export type PolicyType =
  | "return_refund"
  | "privacy"
  | "terms_of_service"
  | "shipping"
  | "contact_information"
  | "legal_notice";

export type PolicyStatus = "no_policy_set" | "automated" | "published";

export interface StorePolicy {
  id: string;
  store_id: string;
  policy_type: PolicyType;
  title: string;
  content: string;
  status: PolicyStatus;
  is_automated: boolean;
  show_in_footer: boolean;
  show_at_checkout: boolean;
  created_at?: string;
  updated_at?: string;
}

export type PolicyRuleType =
  | "return_window"
  | "restocking_fee"
  | "return_shipping_fee"
  | "final_sale"
  | "condition_requirement";

export interface StorePolicyRule {
  id: string;
  store_id: string;
  rule_name: string;
  rule_type: PolicyRuleType;
  window_days: number;
  fee_type: "flat" | "percentage" | "free";
  fee_amount: number;
  conditions: Record<string, any>;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface StorePrivacySettings {
  store_id: string;
  privacy_policy_status: "automated" | "published" | "no_policy_set";
  cookie_banner_enabled: boolean;
  cookie_banner_status: "automated" | "published" | "disabled";
  cookie_banner_regions: string[];
  cookie_banner_position: "bottom" | "top" | "modal";
  data_sharing_opt_out_enabled: boolean;
  data_sharing_opt_out_status: "automated" | "published" | "disabled";
  data_sharing_opt_out_regions: string[];
  network_intelligence_enabled: boolean;
  marketing_email_checkout_enabled: boolean;
  marketing_sms_checkout_enabled: boolean;
  marketing_double_opt_in_enabled: boolean;
  marketing_consent_tracking_enabled: boolean;
  updated_at?: string;
}

export interface StorePushPreferences {
  id?: string;
  store_id: string;
  user_id?: string;
  critical_alerts_enabled: boolean;
  fulfillments_enabled: boolean;
  new_orders_enabled: boolean;
  setup_tips_enabled: boolean;
  timeline_mentions_enabled: boolean;
  sounds_installed: boolean;
  sound_package_name: string;
  security_updates_enabled: boolean;
  mfa_notifications_enabled: boolean;
  updated_at?: string;
}

export interface CollaboratorSecuritySettings {
  store_name: string;
  collaborator_request_code: string;
  collaborator_code_required: boolean;
  collaborator_requests_enabled: boolean;
}

export interface StoreCollaboratorRequest {
  id: string;
  store_id: string;
  applicant_name: string;
  applicant_email: string;
  organization: string;
  requested_roles: string[];
  message: string;
  code_used: string;
  status: "pending" | "approved" | "rejected" | "revoked";
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  created_at: string;
  updated_at?: string;
}
