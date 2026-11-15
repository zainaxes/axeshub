"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { ConnectorRegistry } from "@/lib/connectors/registry";
import { BackupEngine } from "@/lib/connectors/engine";
import type {
  BackblazeCredentials,
  KoofrCredentials,
  StoreConnectorRecord,
  StoreBackupScheduleRecord,
  StoreBackupRecord,
} from "@/lib/connectors/types";
import { revalidatePath } from "next/cache";

export interface ConnectorsState {
  connectors: Record<"backblaze_b2" | "koofr", StoreConnectorRecord | null>;
  schedule: StoreBackupScheduleRecord | null;
  backups: StoreBackupRecord[];
  activeProvider: "backblaze_b2" | "koofr" | null;
}

export async function getConnectorsStateAction(): Promise<ConnectorsState> {
  const { storeId, client } = await getStoreAndClient();

  // 1. Fetch connectors
  const { data: rawConnectors, error: connErr } = await client
    .from("store_connectors")
    .select("id, store_id, provider, account_identifier, status, is_active_destination, storage_usage_bytes, last_verified_at, error_message, created_at, updated_at")
    .eq("store_id", storeId);

  if (connErr) {
    console.error("Error fetching store connectors:", connErr);
  }

  const connectorsMap: Record<"backblaze_b2" | "koofr", StoreConnectorRecord | null> = {
    backblaze_b2: null,
    koofr: null,
  };

  let activeProvider: "backblaze_b2" | "koofr" | null = null;

  (rawConnectors || []).forEach((c: any) => {
    if (c.provider === "backblaze_b2" || c.provider === "koofr") {
      connectorsMap[c.provider as "backblaze_b2" | "koofr"] = c as StoreConnectorRecord;
      if (c.is_active_destination) {
        activeProvider = c.provider;
      }
    }
  });

  // 2. Fetch schedule
  const { data: schedule, error: schedErr } = await client
    .from("store_backup_schedules")
    .select("*")
    .eq("store_id", storeId)
    .maybeSingle();

  if (schedErr) {
    console.error("Error fetching backup schedule:", schedErr);
  }

  // 3. Fetch backups
  const { data: backups, error: backupErr } = await client
    .from("store_backups")
    .select("*")
    .eq("store_id", storeId)
    .order("created_at", { ascending: false })
    .limit(30);

  if (backupErr) {
    console.error("Error fetching backups:", backupErr);
  }

  return {
    connectors: connectorsMap,
    schedule: schedule || null,
    backups: backups || [],
    activeProvider,
  };
}

export async function saveConnectorAction(
  provider: "backblaze_b2" | "koofr",
  credentials: BackblazeCredentials | KoofrCredentials
): Promise<{ success: boolean; accountIdentifier?: string; message: string }> {
  try {
    const { storeId, client } = await getStoreAndClient();
    const registry = new ConnectorRegistry(client);

    const result = await registry.saveConnector(storeId, provider, credentials);
    revalidatePath("/dashboard/settings/connectors");
    return result;
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || "Failed to save and verify connector credentials.",
    };
  }
}

export async function disconnectConnectorAction(
  provider: "backblaze_b2" | "koofr"
): Promise<{ success: boolean; message: string }> {
  try {
    const { storeId, client } = await getStoreAndClient();
    const registry = new ConnectorRegistry(client);

    await registry.disconnectConnector(storeId, provider);
    revalidatePath("/dashboard/settings/connectors");
    return {
      success: true,
      message: `${provider === "backblaze_b2" ? "Backblaze B2" : "Koofr"} disconnected successfully.`,
    };
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || "Failed to disconnect connector.",
    };
  }
}

export async function setActiveDestinationAction(
  provider: "backblaze_b2" | "koofr"
): Promise<{ success: boolean; message: string }> {
  try {
    const { storeId, client } = await getStoreAndClient();
    const registry = new ConnectorRegistry(client);

    await registry.setActiveDestination(storeId, provider);
    revalidatePath("/dashboard/settings/connectors");
    return {
      success: true,
      message: `Active destination updated to ${provider === "backblaze_b2" ? "Backblaze B2" : "Koofr"}.`,
    };
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || "Failed to switch active destination.",
    };
  }
}

export async function saveBackupScheduleAction(params: {
  isEnabled: boolean;
  frequency: "daily" | "weekly" | "fortnightly" | "monthly";
  preferredTimeUtc: string;
  retentionCount: number;
  encryptionMode: "automatic_encrypted" | "zero_knowledge";
}): Promise<{ success: boolean; message: string }> {
  try {
    const { storeId, client } = await getStoreAndClient();

    const { error } = await client.from("store_backup_schedules").upsert(
      {
        store_id: storeId,
        is_enabled: params.isEnabled,
        frequency: params.frequency,
        preferred_time_utc: params.preferredTimeUtc || "02:00:00",
        retention_count: Math.max(1, Math.min(params.retentionCount || 10, 50)),
        encryption_mode: params.encryptionMode || "automatic_encrypted",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "store_id" }
    );

    if (error) throw error;

    revalidatePath("/dashboard/settings/connectors");
    return { success: true, message: "Backup schedule updated successfully." };
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || "Failed to save backup schedule.",
    };
  }
}

export async function triggerManualBackupAction(): Promise<{
  success: boolean;
  backupId?: string;
  message: string;
  stats?: any;
}> {
  try {
    const { storeId, client } = await getStoreAndClient();
    const engine = new BackupEngine(client);

    const result = await engine.createBackup({ storeId, backupType: "manual" });
    revalidatePath("/dashboard/settings/connectors");
    return {
      success: true,
      backupId: result.id,
      message: "Encrypted backup completed and verified successfully.",
      stats: {
        totalSizeBytes: result.total_size_bytes,
        checksumSha256: result.checksum_sha256,
        objectPath: result.storage_object_path,
      },
    };
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || "Manual backup failed.",
    };
  }
}

export async function restoreBackupAction(
  backupId: string
): Promise<{ success: boolean; message: string; restoredCounts?: Record<string, number> }> {
  try {
    const { storeId, client } = await getStoreAndClient();
    const engine = new BackupEngine(client);

    const result = await engine.restoreBackup(storeId, backupId);
    revalidatePath("/dashboard/settings/connectors");
    return {
      success: true,
      message: result.message || "Store restored successfully from verified backup archive.",
      restoredCounts: result.restoredCounts,
    };
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || "Restoration failed.",
    };
  }
}

export async function deleteBackupAction(
  backupId: string
): Promise<{ success: boolean; message: string }> {
  try {
    const { storeId, client } = await getStoreAndClient();
    const registry = new ConnectorRegistry(client);

    const { data: backup, error: fetchErr } = await client
      .from("store_backups")
      .select("*")
      .eq("id", backupId)
      .eq("store_id", storeId)
      .maybeSingle();

    if (fetchErr || !backup) {
      throw new Error("Backup record not found or does not belong to this store.");
    }

    // Try deleting remote object
    try {
      const adapter = await registry.getAdapter(storeId, backup.provider);
      await adapter.deleteBackupObject(backup.storage_object_path);
    } catch (e: any) {
      console.warn("Could not delete remote backup object (may have already been deleted):", e.message);
    }

    // Delete record from database
    const { error: delErr } = await client
      .from("store_backups")
      .delete()
      .eq("id", backupId)
      .eq("store_id", storeId);

    if (delErr) throw delErr;

    revalidatePath("/dashboard/settings/connectors");
    return { success: true, message: "Backup archive deleted successfully." };
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || "Failed to delete backup.",
    };
  }
}

export async function migrateBackupsAction(
  sourceProvider: "backblaze_b2" | "koofr",
  targetProvider: "backblaze_b2" | "koofr"
): Promise<{ success: boolean; migratedCount?: number; message: string }> {
  try {
    const { storeId, client } = await getStoreAndClient();
    const engine = new BackupEngine(client);

    const result = await engine.migrateBackups(storeId, sourceProvider, targetProvider);
    revalidatePath("/dashboard/settings/connectors");
    return {
      success: true,
      migratedCount: result.migratedCount,
      message: `Successfully migrated ${result.migratedCount} backup archives to ${targetProvider === "backblaze_b2" ? "Backblaze B2" : "Koofr"}.`,
    };
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || "Backup migration failed.",
    };
  }
}
