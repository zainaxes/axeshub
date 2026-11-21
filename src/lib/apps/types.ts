/**
 * Axes Hub App Market — Types & Contracts
 */

export type AppCategory =
  | "storefront"
  | "merchandising"
  | "marketing"
  | "operations"
  | "analytics";

export type AppInstallationStatus =
  | "not_installed"
  | "installing"
  | "installed"
  | "install_failed"
  | "uninstalling";

export interface AppPermission {
  key: string;
  label: string;
  description: string;
}

export interface AppDefinition {
  slug: string;
  name: string;
  tagline: string;
  category: AppCategory;
  version: string;
  description: string;
  features: string[];
  permissions: AppPermission[];
  dependencies: string[]; // Slugs of required apps (if any)
  routePath: string; // Dashboard internal route when installed
  storefrontPlacements?: string[];
  externalServicesRequired?: string[];
  iconSvg: string; // Clean vector mark (SVG path/content)
}

export interface StoreAppInstallationRecord {
  id: string;
  store_id: string;
  app_slug: string;
  status: AppInstallationStatus;
  installed_version: string;
  settings: Record<string, any>;
  installed_by?: string | null;
  error_message?: string | null;
  installed_at: string;
  updated_at: string;
}

export interface AppAuditEventRecord {
  id: string;
  store_id: string;
  app_slug: string;
  action: "install" | "uninstall" | "update" | "configure" | "activate" | "deactivate";
  actor_id?: string | null;
  metadata: Record<string, any>;
  created_at: string;
}

export interface AppEventEnvelope<T = any> {
  event_id: string;
  event_type: string;
  store_id: string;
  occurred_at: string;
  recorded_at: string;
  source: string;
  actor_id?: string | null;
  correlation_id?: string;
  idempotency_key?: string;
  payload: T;
}
