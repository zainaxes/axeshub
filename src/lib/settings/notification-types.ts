export type NotificationCategory =
  | "order_processing"
  | "local_pickup"
  | "local_delivery"
  | "gift_cards"
  | "store_credit"
  | "order_exceptions"
  | "payments"
  | "point_of_sale"
  | "shipping_updated"
  | "returns_cancellations"
  | "accounts_outreach"
  | "double_opt_in"
  | "shop_remarketing"
  | "fulfillment";

export interface StoreNotificationSettings {
  id: string;
  store_id: string;
  sender_email: string;
  sender_name?: string | null;
  fallback_sending_identity: string;
  custom_domain_verified: boolean;
  custom_domain?: string | null;
  double_opt_in_enabled: boolean;
  staff_order_summary_enabled: boolean;
  staff_order_summary_schedule: string;
  created_at: string;
  updated_at: string;
}

export interface StoreNotificationTemplate {
  id: string;
  store_id: string;
  event_key: string;
  category: NotificationCategory;
  title: string;
  description: string;
  email_subject: string;
  email_body_template: string;
  sms_body_template?: string | null;
  is_enabled: boolean;
  is_customized: boolean;
  created_at: string;
  updated_at: string;
}

export type StaffRecipientType = "email" | "sms" | "push_device";
export type StaffRecipientScope = "all_orders" | "pos_only" | "online_only";

export interface StoreStaffRecipient {
  id: string;
  store_id: string;
  event_type: string;
  recipient_type: StaffRecipientType;
  recipient_target: string;
  recipient_name?: string | null;
  order_scope: StaffRecipientScope;
  is_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface StoreWebhook {
  id: string;
  store_id: string;
  topic: string;
  address: string;
  format: "json" | "xml";
  api_version: string;
  secret_key: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StoreWebhookDelivery {
  id: string;
  webhook_id: string;
  store_id: string;
  event_type: string;
  status_code?: number | null;
  success: boolean;
  latency_ms: number;
  error_message?: string | null;
  created_at: string;
}

export interface NotificationCategoryMeta {
  key: NotificationCategory;
  title: string;
  description: string;
  count: number;
}
