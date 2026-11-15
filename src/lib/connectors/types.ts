/**
 * Store-Isolated Connector & Backup System Types
 * Compliant with Axes Hub Store Isolation Architecture.
 */

export type BackupStorageProviderId = "backblaze_b2" | "koofr";

export type ConnectorStatus =
  | "not_connected"
  | "connecting"
  | "connected"
  | "verifying"
  | "connection_failed"
  | "auth_expired"
  | "permission_revoked"
  | "storage_unavailable"
  | "storage_limit_reached"
  | "disconnected";

export type BackupFrequency = "daily" | "weekly" | "fortnightly" | "monthly";

export type BackupEncryptionMode = "automatic_encrypted" | "zero_knowledge";

export type BackupExecutionStatus =
  | "pending"
  | "preparing"
  | "exporting"
  | "encrypting"
  | "uploading"
  | "verifying"
  | "completed"
  | "failed"
  | "cancelled";

export type RestorationStatus =
  | "pending"
  | "downloading"
  | "verifying"
  | "decrypting"
  | "restoring"
  | "completed"
  | "failed";

export interface BackblazeCredentials {
  keyId: string;
  applicationKey: string;
  bucketName: string;
  region?: string;
  endpoint?: string;
  regionEndpoint?: string;
}

export interface KoofrCredentials {
  email: string;
  appPassword: string;
  endpoint?: string;
}

export interface StoreConnectorRecord {
  id: string;
  store_id: string;
  provider: BackupStorageProviderId;
  account_identifier: string; // Masked
  status: ConnectorStatus;
  is_active_destination: boolean;
  storage_usage_bytes: number;
  last_verified_at: string;
  error_message?: string | null;
  created_at: string;
  updated_at: string;
}

export interface StoreBackupScheduleRecord {
  id: string;
  store_id: string;
  is_enabled: boolean;
  frequency: BackupFrequency;
  preferred_time_utc: string;
  preferred_day_of_week: number;
  preferred_day_of_month: number;
  store_timezone: string;
  retention_count: number;
  encryption_mode: BackupEncryptionMode;
  wrapped_dek?: string | null;
  last_run_at?: string | null;
  next_run_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface BackupManifest {
  backupUuid: string;
  storeUuid: string;
  storeName: string;
  backupTimestamp: string;
  axesHubVersion: string;
  schemaVersion: string;
  backupFormatVersion: "axes-backup-v1";
  backupType: "manual" | "scheduled";
  includedModules: string[];
  excludedModules: string[];
  recordsCount: Record<string, number>;
  mediaFilesCount: number;
  totalSizeBytes: number;
  checksumSha256: string;
  encryptionMode: BackupEncryptionMode;
  chunkCount: number;
}

export interface StoreBackupRecord {
  id: string;
  store_id: string;
  provider: BackupStorageProviderId;
  backup_type: "manual" | "scheduled";
  status: BackupExecutionStatus;
  storage_object_path: string;
  total_size_bytes: number;
  checksum_sha256?: string | null;
  manifest: BackupManifest;
  encryption_mode: BackupEncryptionMode;
  nonce_base64?: string | null;
  included_modules: string[];
  error_message?: string | null;
  completed_at?: string | null;
  expires_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ConnectionTestResult {
  success: boolean;
  accountIdentifier: string;
  message: string;
  testedAt: string;
}

export interface BackupObject {
  path: string;
  sizeBytes: number;
  lastModified: string;
}

export interface BackupStorageProvider {
  id: BackupStorageProviderId;
  testConnection(): Promise<ConnectionTestResult>;
  createBackupObject(path: string, buffer: Buffer): Promise<{ success: boolean; path: string; sizeBytes: number }>;
  downloadBackupObject(path: string): Promise<Buffer>;
  listBackupObjects(prefix: string): Promise<BackupObject[]>;
  deleteBackupObject(path: string): Promise<void>;
  getMeasuredUsageBytes?(prefix: string): Promise<number>;
}
