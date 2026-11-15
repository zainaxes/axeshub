import { encryptSecret, decryptSecret } from "@/lib/agent/security/vault";
import { BackblazeB2Adapter } from "./adapters/backblaze-b2";
import { KoofrWebDavAdapter } from "./adapters/koofr";
import type {
  BackupStorageProvider,
  BackblazeCredentials,
  KoofrCredentials,
  StoreConnectorRecord,
} from "./types";

export class ConnectorRegistry {
  private client: any;

  constructor(client: any) {
    this.client = client;
  }

  /**
   * Resolves the configured storage adapter for a store and provider.
   * Throws if not configured or if credentials fail decryption.
   */
  async getAdapter(storeId: string, provider: "backblaze_b2" | "koofr"): Promise<BackupStorageProvider> {
    const { data: connector, error } = await this.client
      .from("store_connectors")
      .select("*")
      .eq("store_id", storeId)
      .eq("provider", provider)
      .maybeSingle();

    if (error || !connector) {
      throw new Error(`Storage connector for "${provider}" is not connected for store ${storeId}.`);
    }

    const decryptedJson = decryptSecret(connector.encrypted_credentials);
    const credentials = JSON.parse(decryptedJson);

    if (provider === "backblaze_b2") {
      return new BackblazeB2Adapter(credentials as BackblazeCredentials);
    } else if (provider === "koofr") {
      return new KoofrWebDavAdapter(credentials as KoofrCredentials);
    }

    throw new Error(`Unsupported connector provider: ${provider}`);
  }

  /**
   * Resolves the currently active backup destination adapter for a store.
   */
  async getActiveDestinationAdapter(storeId: string): Promise<{ adapter: BackupStorageProvider; connector: StoreConnectorRecord }> {
    const { data: connector, error } = await this.client
      .from("store_connectors")
      .select("*")
      .eq("store_id", storeId)
      .eq("is_active_destination", true)
      .maybeSingle();

    if (error || !connector) {
      throw new Error("No active backup destination is selected for this store. Please connect a storage provider in Settings → Connectors.");
    }

    const adapter = await this.getAdapter(storeId, connector.provider);
    return { adapter, connector };
  }

  /**
   * Saves or updates a connector with envelope-encrypted credentials and runs a live verification probe.
   */
  async saveConnector(
    storeId: string,
    provider: "backblaze_b2" | "koofr",
    credentials: BackblazeCredentials | KoofrCredentials
  ): Promise<{ success: boolean; accountIdentifier: string; message: string }> {
    // 1. Instantiate adapter and run live probe
    let adapter: BackupStorageProvider;
    if (provider === "backblaze_b2") {
      adapter = new BackblazeB2Adapter(credentials as BackblazeCredentials);
    } else {
      adapter = new KoofrWebDavAdapter(credentials as KoofrCredentials);
    }

    const probeResult = await adapter.testConnection();
    if (!probeResult.success) {
      throw new Error(probeResult.message || "Connection verification failed.");
    }

    // 2. Encrypt credentials via AES-256-GCM Vault
    const encryptedCredentials = encryptSecret(JSON.stringify(credentials));

    // 3. Check if this is the first connector for this store (if so, make it the default active destination)
    const { data: existingActive } = await this.client
      .from("store_connectors")
      .select("id")
      .eq("store_id", storeId)
      .eq("is_active_destination", true)
      .maybeSingle();

    const makeActive = !existingActive;

    // 4. Upsert into store_connectors
    const { error: upsertErr } = await this.client
      .from("store_connectors")
      .upsert(
        {
          store_id: storeId,
          provider,
          account_identifier: probeResult.accountIdentifier,
          encrypted_credentials: encryptedCredentials,
          status: "connected",
          is_active_destination: makeActive,
          last_verified_at: new Date().toISOString(),
          error_message: null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "store_id, provider" }
      );

    if (upsertErr) {
      throw new Error(`Database error saving connector: ${upsertErr.message}`);
    }

    return {
      success: true,
      accountIdentifier: probeResult.accountIdentifier,
      message: probeResult.message,
    };
  }

  /**
   * Disconnects a connector safely without deleting prior backups.
   */
  async disconnectConnector(storeId: string, provider: "backblaze_b2" | "koofr"): Promise<void> {
    const { error } = await this.client
      .from("store_connectors")
      .delete()
      .eq("store_id", storeId)
      .eq("provider", provider);

    if (error) {
      throw new Error(`Failed to disconnect connector: ${error.message}`);
    }
  }

  /**
   * Switches the active backup destination.
   */
  async setActiveDestination(storeId: string, provider: "backblaze_b2" | "koofr"): Promise<void> {
    // 1. Verify connector is connected
    const { data: target } = await this.client
      .from("store_connectors")
      .select("id, status")
      .eq("store_id", storeId)
      .eq("provider", provider)
      .single();

    if (!target) {
      throw new Error(`Cannot set "${provider}" as active destination because it is not connected.`);
    }

    // 2. Mark all inactive, then mark target active
    await this.client
      .from("store_connectors")
      .update({ is_active_destination: false, updated_at: new Date().toISOString() })
      .eq("store_id", storeId);

    await this.client
      .from("store_connectors")
      .update({ is_active_destination: true, updated_at: new Date().toISOString() })
      .eq("store_id", storeId)
      .eq("provider", provider);
  }
}
