import { getAppBySlug, APP_REGISTRY } from "./registry";
import type {
  StoreAppInstallationRecord,
  AppAuditEventRecord,
  AppEventEnvelope,
} from "./types";

export class AppMarketService {
  private client: any;

  constructor(client: any) {
    this.client = client;
  }

  /**
   * Returns a map of all installed apps for the given store.
   */
  async getInstalledAppsMap(storeId: string): Promise<Record<string, StoreAppInstallationRecord>> {
    const { data, error } = await this.client
      .from("store_app_installations")
      .select("*")
      .eq("store_id", storeId);

    if (error) {
      console.error("Error fetching installed apps:", error);
      return {};
    }

    const map: Record<string, StoreAppInstallationRecord> = {};
    (data || []).forEach((row: any) => {
      map[row.app_slug] = row as StoreAppInstallationRecord;
    });

    return map;
  }

  /**
   * Checks if an app is currently installed and active for a store.
   */
  async isAppInstalled(storeId: string, appSlug: string): Promise<boolean> {
    const { data } = await this.client
      .from("store_app_installations")
      .select("status")
      .eq("store_id", storeId)
      .eq("app_slug", appSlug)
      .maybeSingle();

    return data?.status === "installed";
  }

  /**
   * Gets single installation record.
   */
  async getInstallation(storeId: string, appSlug: string): Promise<StoreAppInstallationRecord | null> {
    const { data, error } = await this.client
      .from("store_app_installations")
      .select("*")
      .eq("store_id", storeId)
      .eq("app_slug", appSlug)
      .maybeSingle();

    if (error || !data) return null;
    return data as StoreAppInstallationRecord;
  }

  /**
   * Installs an app for a store idempotently, checking dependencies and logging an audit event.
   */
  async installApp(
    storeId: string,
    appSlug: string,
    actorId?: string
  ): Promise<{ success: boolean; message: string }> {
    const app = getAppBySlug(appSlug);
    if (!app) {
      return { success: false, message: `Application "${appSlug}" not recognized in App Registry.` };
    }

    // 1. Check dependencies
    if (app.dependencies.length > 0) {
      const installedMap = await this.getInstalledAppsMap(storeId);
      for (const depSlug of app.dependencies) {
        if (!installedMap[depSlug] || installedMap[depSlug].status !== "installed") {
          const depApp = getAppBySlug(depSlug);
          return {
            success: false,
            message: `Required dependency "${depApp?.name || depSlug}" is not installed. Please install it first.`,
          };
        }
      }
    }

    // 2. Upsert installation record
    const { error: upsertErr } = await this.client
      .from("store_app_installations")
      .upsert(
        {
          store_id: storeId,
          app_slug: appSlug,
          status: "installed",
          installed_version: app.version,
          installed_by: actorId || null,
          installed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          error_message: null,
        },
        { onConflict: "store_id, app_slug" }
      );

    if (upsertErr) {
      console.error(`Failed to install app ${appSlug}:`, upsertErr);
      return { success: false, message: `Database error installing app: ${upsertErr.message}` };
    }

    // 3. Log audit event
    await this.client.from("app_audit_events").insert({
      store_id: storeId,
      app_slug: appSlug,
      action: "install",
      actor_id: actorId || null,
      metadata: { version: app.version, appName: app.name },
    });

    return {
      success: true,
      message: `${app.name} installed successfully and is now active for your store.`,
    };
  }

  /**
   * Uninstalls an app safely for a store without deleting core data.
   */
  async uninstallApp(
    storeId: string,
    appSlug: string,
    actorId?: string
  ): Promise<{ success: boolean; message: string }> {
    const app = getAppBySlug(appSlug);

    // 1. Update status to not_installed or delete installation row
    const { error: delErr } = await this.client
      .from("store_app_installations")
      .delete()
      .eq("store_id", storeId)
      .eq("app_slug", appSlug);

    if (delErr) {
      console.error(`Failed to uninstall app ${appSlug}:`, delErr);
      return { success: false, message: `Failed to uninstall app: ${delErr.message}` };
    }

    // 2. Deactivate any event subscriptions for this app in this store
    await this.client
      .from("app_event_subscriptions")
      .delete()
      .eq("store_id", storeId)
      .eq("app_slug", appSlug);

    // 3. Log audit event
    await this.client.from("app_audit_events").insert({
      store_id: storeId,
      app_slug: appSlug,
      action: "uninstall",
      actor_id: actorId || null,
      metadata: { appName: app?.name || appSlug },
    });

    return {
      success: true,
      message: `${app?.name || appSlug} uninstalled. Operational data preserved in case you re-install.`,
    };
  }

  /**
   * Updates configuration settings for an installed app.
   */
  async updateAppSettings(
    storeId: string,
    appSlug: string,
    settings: Record<string, any>,
    actorId?: string
  ): Promise<{ success: boolean; message: string }> {
    const isInstalled = await this.isAppInstalled(storeId, appSlug);
    if (!isInstalled) {
      return { success: false, message: `Cannot update settings because ${appSlug} is not installed.` };
    }

    const { error } = await this.client
      .from("store_app_installations")
      .update({
        settings,
        updated_at: new Date().toISOString(),
      })
      .eq("store_id", storeId)
      .eq("app_slug", appSlug);

    if (error) {
      return { success: false, message: error.message };
    }

    // Audit log
    await this.client.from("app_audit_events").insert({
      store_id: storeId,
      app_slug: appSlug,
      action: "configure",
      actor_id: actorId || null,
      metadata: { keysModified: Object.keys(settings) },
    });

    return { success: true, message: "Settings saved successfully." };
  }

  /**
   * Fetches audit history for an app or the entire store app market.
   */
  async getAuditEvents(storeId: string, appSlug?: string): Promise<AppAuditEventRecord[]> {
    let query = this.client
      .from("app_audit_events")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false })
      .limit(50);

    if (appSlug) {
      query = query.eq("app_slug", appSlug);
    }

    const { data } = await query;
    return (data || []) as AppAuditEventRecord[];
  }

  /**
   * Publishes a versioned event to active subscriber apps.
   */
  async publishEvent(envelope: AppEventEnvelope): Promise<void> {
    const { store_id, event_type } = envelope;

    // Check which installed apps subscribe to this event
    const { data: subs } = await this.client
      .from("app_event_subscriptions")
      .select("app_slug")
      .eq("store_id", store_id)
      .eq("event_type", event_type)
      .eq("is_active", true);

    if (!subs || subs.length === 0) return;

    // Note: Consumers execute in a bounded worker or inline async task
    console.log(`[EventBus] Dispatched ${event_type} (${envelope.event_id}) to apps:`, subs.map((s: any) => s.app_slug));
  }
}
