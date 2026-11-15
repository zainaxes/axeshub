"use client";

import { useState, useTransition } from "react";
import {
  HardDrive,
  Cloud,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RotateCw,
  Trash2,
  Shield,
  ExternalLink,
  Lock,
  ArrowRightLeft,
  Calendar,
  Clock,
  DownloadCloud,
  UploadCloud,
  Layers,
  Key,
  Info,
  Check,
  Copy,
} from "lucide-react";
import {
  ConnectorsState,
  saveConnectorAction,
  disconnectConnectorAction,
  setActiveDestinationAction,
  saveBackupScheduleAction,
  triggerManualBackupAction,
  restoreBackupAction,
  deleteBackupAction,
  migrateBackupsAction,
} from "./actions";

interface Props {
  initialState: ConnectorsState;
}

function formatBytes(bytes: number, decimals = 2) {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + " " + sizes[i];
}

export function ConnectorsView({ initialState }: Props) {
  const [state, setState] = useState<ConnectorsState>(initialState);
  const [isPending, startTransition] = useTransition();

  // Modals state
  const [b2ModalOpen, setB2ModalOpen] = useState(false);
  const [koofrModalOpen, setKoofrModalOpen] = useState(false);
  const [restoreModalOpen, setRestoreModalOpen] = useState(false);
  const [selectedBackupForRestore, setSelectedBackupForRestore] = useState<any>(null);
  const [migrationModalOpen, setMigrationModalOpen] = useState(false);
  const [migrationSource, setMigrationSource] = useState<"backblaze_b2" | "koofr">("backblaze_b2");
  const [migrationTarget, setMigrationTarget] = useState<"backblaze_b2" | "koofr">("koofr");

  // Feedback banner state
  const [toast, setToast] = useState<{ type: "success" | "error" | "info"; message: string } | null>(null);

  // Form states
  const [b2Form, setB2Form] = useState({
    keyId: "",
    applicationKey: "",
    bucketName: "",
    regionEndpoint: "s3.us-west-004.backblazeb2.com",
  });

  const [koofrForm, setKoofrForm] = useState({
    email: "",
    appPassword: "",
  });

  // Schedule form state
  const [scheduleForm, setScheduleForm] = useState({
    isEnabled: state.schedule?.is_enabled ?? false,
    frequency: (state.schedule?.frequency ?? "daily") as "daily" | "weekly" | "fortnightly" | "monthly",
    preferredTimeUtc: state.schedule?.preferred_time_utc?.slice(0, 5) ?? "02:00",
    retentionCount: state.schedule?.retention_count ?? 10,
    encryptionMode: (state.schedule?.encryption_mode ?? "automatic_encrypted") as "automatic_encrypted" | "zero_knowledge",
  });

  const showToast = (type: "success" | "error" | "info", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 6000);
  };

  const handleSaveB2 = async (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveConnectorAction("backblaze_b2", {
        keyId: b2Form.keyId.trim(),
        applicationKey: b2Form.applicationKey.trim(),
        bucketName: b2Form.bucketName.trim(),
        region: b2Form.regionEndpoint.trim(),
        endpoint: b2Form.regionEndpoint.trim(),
        regionEndpoint: b2Form.regionEndpoint.trim(),
      });

      if (res.success) {
        showToast("success", res.message);
        setB2ModalOpen(false);
        // Refresh local view
        window.location.reload();
      } else {
        showToast("error", res.message);
      }
    });
  };

  const handleSaveKoofr = async (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveConnectorAction("koofr", {
        email: koofrForm.email.trim(),
        appPassword: koofrForm.appPassword.trim(),
      });

      if (res.success) {
        showToast("success", res.message);
        setKoofrModalOpen(false);
        window.location.reload();
      } else {
        showToast("error", res.message);
      }
    });
  };

  const handleDisconnect = async (provider: "backblaze_b2" | "koofr") => {
    if (!confirm(`Are you sure you want to disconnect ${provider === "backblaze_b2" ? "Backblaze B2" : "Koofr"}? Remote files will remain on your storage account.`)) {
      return;
    }
    startTransition(async () => {
      const res = await disconnectConnectorAction(provider);
      if (res.success) {
        showToast("success", res.message);
        window.location.reload();
      } else {
        showToast("error", res.message);
      }
    });
  };

  const handleSetActive = async (provider: "backblaze_b2" | "koofr") => {
    const previous = state.activeProvider;
    startTransition(async () => {
      const res = await setActiveDestinationAction(provider);
      if (res.success) {
        showToast("success", res.message);
        if (previous && previous !== provider && state.backups.length > 0) {
          setMigrationSource(previous);
          setMigrationTarget(provider);
          setMigrationModalOpen(true);
        } else {
          window.location.reload();
        }
      } else {
        showToast("error", res.message);
      }
    });
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveBackupScheduleAction({
        isEnabled: scheduleForm.isEnabled,
        frequency: scheduleForm.frequency,
        preferredTimeUtc: `${scheduleForm.preferredTimeUtc}:00`,
        retentionCount: Number(scheduleForm.retentionCount),
        encryptionMode: scheduleForm.encryptionMode,
      });

      if (res.success) {
        showToast("success", res.message);
      } else {
        showToast("error", res.message);
      }
    });
  };

  const handleManualBackup = async () => {
    if (!state.activeProvider) {
      showToast("error", "Please connect and activate either Backblaze B2 or Koofr first.");
      return;
    }
    startTransition(async () => {
      showToast("info", "Executing AES-256-GCM encrypted snapshot & storage verification...");
      const res = await triggerManualBackupAction();
      if (res.success) {
        showToast("success", res.message);
        window.location.reload();
      } else {
        showToast("error", res.message);
      }
    });
  };

  const handleRestoreConfirm = async () => {
    if (!selectedBackupForRestore) return;
    startTransition(async () => {
      showToast("info", "Starting verified staged restoration... Taking safety snapshot first.");
      const res = await restoreBackupAction(selectedBackupForRestore.id);
      if (res.success) {
        showToast("success", res.message);
        setRestoreModalOpen(false);
        window.location.reload();
      } else {
        showToast("error", res.message);
      }
    });
  };

  const handleDeleteBackup = async (backupId: string) => {
    if (!confirm("Are you sure you want to delete this backup from your cloud storage? This action cannot be undone.")) {
      return;
    }
    startTransition(async () => {
      const res = await deleteBackupAction(backupId);
      if (res.success) {
        showToast("success", res.message);
        window.location.reload();
      } else {
        showToast("error", res.message);
      }
    });
  };

  const handleMigrate = async () => {
    startTransition(async () => {
      const res = await migrateBackupsAction(migrationSource, migrationTarget);
      if (res.success) {
        showToast("success", res.message);
        setMigrationModalOpen(false);
        window.location.reload();
      } else {
        showToast("error", res.message);
      }
    });
  };

  const b2Connector = state.connectors.backblaze_b2;
  const koofrConnector = state.connectors.koofr;

  return (
    <div className="space-y-8">
      {/* Toast Alert */}
      {toast && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between text-sm transition-all duration-200 ${
            toast.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
              : toast.type === "error"
              ? "bg-rose-500/10 border-rose-500/30 text-rose-400"
              : "bg-blue-500/10 border-blue-500/30 text-blue-400"
          }`}
        >
          <div className="flex items-center gap-3">
            {toast.type === "success" && <CheckCircle2 className="w-5 h-5 shrink-0" />}
            {toast.type === "error" && <XCircle className="w-5 h-5 shrink-0" />}
            {toast.type === "info" && <RotateCw className="w-5 h-5 shrink-0 animate-spin" />}
            <span>{toast.message}</span>
          </div>
          <button
            onClick={() => setToast(null)}
            className="text-xs opacity-70 hover:opacity-100 transition-opacity ml-4"
          >
            ✕
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-900/30 via-slate-900 to-emerald-900/20 border border-slate-800 rounded-2xl p-6 relative overflow-hidden">
        <div className="relative z-10 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 text-xs font-semibold">
            <Shield className="w-3.5 h-3.5" />
            Zero-Platform Storage · Store-Isolated BYOS (Bring Your Own Storage)
          </div>
          <h2 className="text-xl md:text-2xl font-bold text-white tracking-tight">
            Backup Storage Connectors
          </h2>
          <p className="text-sm text-slate-300 max-w-3xl leading-relaxed">
            Protect your catalog, customer profiles, order history, inventory, custom themes, and media files.
            Backups are envelope-encrypted with AES-256-GCM using your isolated store key and streamed directly into your
            own personal Backblaze B2 or Koofr cloud storage account.
          </p>
        </div>
      </div>

      {/* Storage Providers Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-white flex items-center gap-2">
            <Cloud className="w-5 h-5 text-blue-400" />
            Storage Connectors
          </h3>
          <span className="text-xs text-slate-400">
            Active Destination:{" "}
            <strong className="text-white font-medium">
              {state.activeProvider === "backblaze_b2"
                ? "Backblaze B2"
                : state.activeProvider === "koofr"
                ? "Koofr Cloud"
                : "None selected"}
            </strong>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card 1: Backblaze B2 */}
          <div
            className={`border rounded-2xl p-6 transition-all duration-200 flex flex-col justify-between ${
              b2Connector?.is_active_destination
                ? "bg-slate-900/80 border-blue-500/50 shadow-lg shadow-blue-500/5 ring-1 ring-blue-500/20"
                : "bg-slate-900/40 border-slate-800 hover:border-slate-700"
            }`}
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400 font-bold text-xl">
                    B2
                  </div>
                  <div>
                    <h4 className="font-semibold text-white text-base">Backblaze B2</h4>
                    <p className="text-xs text-slate-400">S3-Compatible Cloud Storage</p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  10 GB Free
                </span>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                Connect your Backblaze account using an Application Key scoped to your backup bucket. Backups are transferred via secure S3 APIs.
              </p>

              {b2Connector ? (
                <div className="bg-slate-950/60 rounded-xl p-3 border border-slate-800/80 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Status</span>
                    <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Connected
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Key ID</span>
                    <span className="text-slate-200 font-mono text-[11px]">{b2Connector.account_identifier}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Storage Usage</span>
                    <span className="text-slate-200">{formatBytes(b2Connector.storage_usage_bytes || 0)}</span>
                  </div>
                </div>
              ) : (
                <div className="bg-slate-950/40 rounded-xl p-3 border border-slate-800/50 flex items-center justify-between text-xs">
                  <span className="text-slate-400">Not connected</span>
                  <a
                    href="https://www.backblaze.com/sign-up/cloud-storage"
                    target="_blank"
                    rel="noreferrer"
                    className="text-blue-400 hover:text-blue-300 inline-flex items-center gap-1"
                  >
                    Get 10 GB free account <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center gap-2">
              {b2Connector ? (
                <>
                  {!b2Connector.is_active_destination && (
                    <button
                      onClick={() => handleSetActive("backblaze_b2")}
                      disabled={isPending}
                      className="flex-1 py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition"
                    >
                      Set Active
                    </button>
                  )}
                  <button
                    onClick={() => setB2ModalOpen(true)}
                    disabled={isPending}
                    className="py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition"
                  >
                    Configure
                  </button>
                  <button
                    onClick={() => handleDisconnect("backblaze_b2")}
                    disabled={isPending}
                    className="py-2 px-3 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs font-medium transition"
                  >
                    Disconnect
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setB2ModalOpen(true)}
                  disabled={isPending}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition shadow-md shadow-blue-600/10 flex items-center justify-center gap-2"
                >
                  <UploadCloud className="w-4 h-4" /> Connect Backblaze B2
                </button>
              )}
            </div>
          </div>

          {/* Card 2: Koofr */}
          <div
            className={`border rounded-2xl p-6 transition-all duration-200 flex flex-col justify-between ${
              koofrConnector?.is_active_destination
                ? "bg-slate-900/80 border-emerald-500/50 shadow-lg shadow-emerald-500/5 ring-1 ring-emerald-500/20"
                : "bg-slate-900/40 border-slate-800 hover:border-slate-700"
            }`}
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-teal-500/10 border border-teal-500/30 flex items-center justify-center text-teal-400 font-bold text-xl">
                    KF
                  </div>
                  <div>
                    <h4 className="font-semibold text-white text-base">Koofr</h4>
                    <p className="text-xs text-slate-400">WebDAV HTTPS European Cloud Storage</p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  10 GB Free
                </span>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                Connect your Koofr account with zero software installation. Backups are uploaded over encrypted HTTPS WebDAV using an app-specific password.
              </p>

              {koofrConnector ? (
                <div className="bg-slate-950/60 rounded-xl p-3 border border-slate-800/80 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Status</span>
                    <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Connected
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Account</span>
                    <span className="text-slate-200 font-mono text-[11px]">{koofrConnector.account_identifier}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Storage Usage</span>
                    <span className="text-slate-200">{formatBytes(koofrConnector.storage_usage_bytes || 0)}</span>
                  </div>
                </div>
              ) : (
                <div className="bg-slate-950/40 rounded-xl p-3 border border-slate-800/50 flex items-center justify-between text-xs">
                  <span className="text-slate-400">Not connected</span>
                  <a
                    href="https://app.koofr.net/signup"
                    target="_blank"
                    rel="noreferrer"
                    className="text-teal-400 hover:text-teal-300 inline-flex items-center gap-1"
                  >
                    Get 10 GB free account <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center gap-2">
              {koofrConnector ? (
                <>
                  {!koofrConnector.is_active_destination && (
                    <button
                      onClick={() => handleSetActive("koofr")}
                      disabled={isPending}
                      className="flex-1 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition"
                    >
                      Set Active
                    </button>
                  )}
                  <button
                    onClick={() => setKoofrModalOpen(true)}
                    disabled={isPending}
                    className="py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition"
                  >
                    Configure
                  </button>
                  <button
                    onClick={() => handleDisconnect("koofr")}
                    disabled={isPending}
                    className="py-2 px-3 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs font-medium transition"
                  >
                    Disconnect
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setKoofrModalOpen(true)}
                  disabled={isPending}
                  className="w-full py-2.5 px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-medium transition shadow-md shadow-teal-600/10 flex items-center justify-center gap-2"
                >
                  <UploadCloud className="w-4 h-4" /> Connect Koofr
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Backup Schedule & Actions Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Schedule Settings */}
        <div className="lg:col-span-2 bg-slate-900/40 border border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-400" />
              Automated Backup Schedule
            </h3>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={scheduleForm.isEnabled}
                onChange={(e) => setScheduleForm({ ...scheduleForm, isEnabled: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>

          <form onSubmit={handleSaveSchedule} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Frequency</label>
                <select
                  disabled={!scheduleForm.isEnabled}
                  value={scheduleForm.frequency}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, frequency: e.target.value as any })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 disabled:opacity-50"
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="fortnightly">Every 2 Weeks</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Time (UTC)</label>
                <input
                  type="time"
                  disabled={!scheduleForm.isEnabled}
                  value={scheduleForm.preferredTimeUtc}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, preferredTimeUtc: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 disabled:opacity-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Snapshots Retention</label>
                <select
                  disabled={!scheduleForm.isEnabled}
                  value={scheduleForm.retentionCount}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, retentionCount: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 disabled:opacity-50"
                >
                  <option value="5">Keep latest 5</option>
                  <option value="10">Keep latest 10</option>
                  <option value="20">Keep latest 20</option>
                  <option value="30">Keep latest 30</option>
                </select>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between border-t border-slate-800/80">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
                <span>AES-256-GCM authenticated envelope encryption active</span>
              </div>
              <button
                type="submit"
                disabled={isPending}
                className="py-2 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition"
              >
                Save Schedule
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Instant Backup Action */}
        <div className="bg-slate-900/40 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <UploadCloud className="w-4 h-4 text-emerald-400" />
              Manual Snapshot
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Create an immediate full store snapshot. All products, variations, orders, customers, and active builder
              themes are compressed, signed, and uploaded to your active storage destination.
            </p>
          </div>

          <div className="space-y-3">
            <button
              onClick={handleManualBackup}
              disabled={isPending || !state.activeProvider}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-600 hover:from-blue-500 hover:to-emerald-500 text-white text-xs font-semibold shadow-lg shadow-blue-500/10 transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isPending ? (
                <>
                  <RotateCw className="w-4 h-4 animate-spin" /> Performing Backup...
                </>
              ) : (
                <>
                  <UploadCloud className="w-4 h-4" /> Create Instant Backup Now
                </>
              )}
            </button>
            {!state.activeProvider && (
              <p className="text-[11px] text-amber-400 text-center">
                * Select an active destination above to create backups.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Backup Archives History */}
      <div className="bg-slate-900/40 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="p-6 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-blue-400" />
              Store Backup Archives
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Verified snapshots stored in your external cloud storage. Restorations take an automated pre-restore safety snapshot first.
            </p>
          </div>
          <span className="text-xs text-slate-400">
            Total Archives: <strong className="text-white">{state.backups.length}</strong>
          </span>
        </div>

        {state.backups.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <HardDrive className="w-10 h-10 text-slate-600 mx-auto" />
            <h4 className="text-sm font-semibold text-slate-300">No backups created yet</h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Connect Backblaze B2 or Koofr above and click "Create Instant Backup Now" to generate your first encrypted store archive.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/60 text-slate-400 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Provider</th>
                  <th className="py-3 px-4">Size</th>
                  <th className="py-3 px-4">Modules</th>
                  <th className="py-3 px-4">SHA-256 Checksum</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {state.backups.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-800/30 transition">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-medium text-white">
                        {new Date(b.created_at).toLocaleDateString(undefined, {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {new Date(b.created_at).toLocaleTimeString()} · {b.backup_type}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium ${
                          b.provider === "backblaze_b2"
                            ? "bg-red-500/10 text-red-400 border border-red-500/20"
                            : "bg-teal-500/10 text-teal-400 border border-teal-500/20"
                        }`}
                      >
                        {b.provider === "backblaze_b2" ? "Backblaze B2" : "Koofr"}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px]">
                      {formatBytes(b.total_size_bytes)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {(b.included_modules || []).slice(0, 4).map((m: string) => (
                          <span
                            key={m}
                            className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]"
                          >
                            {m}
                          </span>
                        ))}
                        {(b.included_modules || []).length > 4 && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 text-[10px]">
                            +{(b.included_modules || []).length - 4} more
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-400">
                      {b.checksum_sha256 ? `${b.checksum_sha256.slice(0, 10)}...${b.checksum_sha256.slice(-6)}` : "Verified"}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        onClick={() => {
                          setSelectedBackupForRestore(b);
                          setRestoreModalOpen(true);
                        }}
                        disabled={isPending}
                        className="py-1.5 px-2.5 rounded-lg bg-blue-600/10 hover:bg-blue-600/20 text-blue-400 font-medium text-[11px] transition inline-flex items-center gap-1"
                      >
                        <RotateCw className="w-3 h-3" /> Restore
                      </button>
                      <button
                        onClick={() => handleDeleteBackup(b.id)}
                        disabled={isPending}
                        className="py-1.5 px-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition inline-flex items-center"
                        title="Delete backup"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Backblaze B2 Modal */}
      {b2ModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-red-500/10 text-red-400 flex items-center justify-center font-bold text-sm">
                  B2
                </div>
                <h3 className="font-semibold text-white text-base">Connect Backblaze B2</h3>
              </div>
              <button
                onClick={() => setB2ModalOpen(false)}
                className="text-slate-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Create an Application Key in your Backblaze B2 console scoped to your backup bucket, then enter the credentials below.
            </p>

            <form onSubmit={handleSaveB2} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Key ID / keyID</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 0047a28e9f..."
                  value={b2Form.keyId}
                  onChange={(e) => setB2Form({ ...b2Form, keyId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Application Key / secret</label>
                <input
                  type="password"
                  required
                  placeholder="K004..."
                  value={b2Form.applicationKey}
                  onChange={(e) => setB2Form({ ...b2Form, applicationKey: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Bucket Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. my-store-backups"
                  value={b2Form.bucketName}
                  onChange={(e) => setB2Form({ ...b2Form, bucketName: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">S3 Endpoint</label>
                <input
                  type="text"
                  required
                  placeholder="s3.us-west-004.backblazeb2.com"
                  value={b2Form.regionEndpoint}
                  onChange={(e) => setB2Form({ ...b2Form, regionEndpoint: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 font-mono"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setB2ModalOpen(false)}
                  className="py-2 px-3 rounded-lg text-slate-300 hover:text-white text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="py-2 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition inline-flex items-center gap-1.5"
                >
                  {isPending && <RotateCw className="w-3.5 h-3.5 animate-spin" />}
                  Test Connection & Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Koofr Modal */}
      {koofrModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-teal-500/10 text-teal-400 flex items-center justify-center font-bold text-sm">
                  KF
                </div>
                <h3 className="font-semibold text-white text-base">Connect Koofr Storage</h3>
              </div>
              <button
                onClick={() => setKoofrModalOpen(false)}
                className="text-slate-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Generate an App-Specific Password in Koofr (Preferences → Password → Generate new password). Never enter your main master account password.
            </p>

            <form onSubmit={handleSaveKoofr} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Koofr Account Email</label>
                <input
                  type="email"
                  required
                  placeholder="merchant@example.com"
                  value={koofrForm.email}
                  onChange={(e) => setKoofrForm({ ...koofrForm, email: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">App-Specific Password</label>
                <input
                  type="password"
                  required
                  placeholder="••••••••••••••••"
                  value={koofrForm.appPassword}
                  onChange={(e) => setKoofrForm({ ...koofrForm, appPassword: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500 font-mono"
                />
              </div>

              <div className="bg-teal-500/10 border border-teal-500/20 rounded-xl p-3 text-[11px] text-teal-300">
                <a
                  href="https://app.koofr.net/app/admin/preferences/password"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium underline"
                >
                  Open Koofr Password Preferences <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setKoofrModalOpen(false)}
                  className="py-2 px-3 rounded-lg text-slate-300 hover:text-white text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="py-2 px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-medium transition inline-flex items-center gap-1.5"
                >
                  {isPending && <RotateCw className="w-3.5 h-3.5 animate-spin" />}
                  Test Connection & Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Restore Confirmation Modal */}
      {restoreModalOpen && selectedBackupForRestore && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-amber-400">
                <AlertTriangle className="w-5 h-5" />
                <h3 className="font-semibold text-white text-base">Confirm Store Restoration</h3>
              </div>
              <button
                onClick={() => setRestoreModalOpen(false)}
                className="text-slate-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 text-xs text-amber-200 leading-relaxed">
              <strong>Pre-Restore Safety Snapshot:</strong> Before replacing current data, Axes Hub will automatically
              take a complete emergency snapshot of your live store so that you can roll back at any time.
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span className="text-slate-400">Archive Date:</span>
                <span className="text-white font-medium">{new Date(selectedBackupForRestore.created_at).toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span className="text-slate-400">Provider:</span>
                <span className="text-white font-medium uppercase">{selectedBackupForRestore.provider}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span className="text-slate-400">Archive Size:</span>
                <span className="text-white font-mono">{formatBytes(selectedBackupForRestore.total_size_bytes)}</span>
              </div>
              <div>
                <span className="text-slate-400 block mb-2">Modules to be restored:</span>
                <div className="flex flex-wrap gap-1.5">
                  {(selectedBackupForRestore.included_modules || []).map((m: string) => (
                    <span
                      key={m}
                      className="px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-200 text-[11px]"
                    >
                      ✓ {m}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setRestoreModalOpen(false)}
                className="py-2 px-3 rounded-lg text-slate-300 hover:text-white text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRestoreConfirm}
                disabled={isPending}
                className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-500 hover:to-rose-500 text-white text-xs font-semibold transition inline-flex items-center gap-1.5 shadow-lg shadow-amber-600/10"
              >
                {isPending && <RotateCw className="w-3.5 h-3.5 animate-spin" />}
                Begin Safe Restoration
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Migration Modal */}
      {migrationModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ArrowRightLeft className="w-5 h-5 text-blue-400" />
                <h3 className="font-semibold text-white text-base">Migrate Existing Backups?</h3>
              </div>
              <button
                onClick={() => setMigrationModalOpen(false)}
                className="text-slate-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              You switched your active destination to{" "}
              <strong>{migrationTarget === "backblaze_b2" ? "Backblaze B2" : "Koofr"}</strong>. Would you like to copy
              all existing backup archives from {migrationSource === "backblaze_b2" ? "Backblaze B2" : "Koofr"} to ensure
              your history is consolidated?
            </p>

            <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMigrationModalOpen(false);
                  window.location.reload();
                }}
                className="py-2 px-3 rounded-lg text-slate-300 hover:text-white text-xs"
              >
                Keep Separated
              </button>
              <button
                type="button"
                onClick={handleMigrate}
                disabled={isPending}
                className="py-2 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition inline-flex items-center gap-1.5"
              >
                {isPending && <RotateCw className="w-3.5 h-3.5 animate-spin" />}
                Migrate Archives Now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
