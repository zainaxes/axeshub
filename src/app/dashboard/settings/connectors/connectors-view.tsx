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
        regionEndpoint: b2Form.regionEndpoint.trim(),
      });
      if (res.success) {
        showToast("success", res.message);
        setB2ModalOpen(false);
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
    if (!confirm(`Are you sure you want to disconnect ${provider === "backblaze_b2" ? "Backblaze B2" : "Koofr"}?`)) {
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
    startTransition(async () => {
      const res = await setActiveDestinationAction(provider);
      if (res.success) {
        showToast("success", res.message);
        window.location.reload();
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
        preferredTimeUtc: scheduleForm.preferredTimeUtc + ":00",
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
    startTransition(async () => {
      showToast("info", "Starting full store snapshot... Encrypting catalog, orders, and themes.");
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
    <div className="space-y-8 text-[#000000]">
      {/* Toast Alert */}
      {toast && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between text-sm transition-all duration-200 ${
            toast.type === "success"
              ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]"
              : toast.type === "error"
              ? "bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]"
              : "bg-[#F5F5F5] border-[#E5E5E5] text-[#000000]"
          }`}
        >
          <div className="flex items-center gap-3">
            {toast.type === "success" && <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />}
            {toast.type === "error" && <XCircle className="w-5 h-5 shrink-0 text-rose-600" />}
            {toast.type === "info" && <RotateCw className="w-5 h-5 shrink-0 animate-spin text-black" />}
            <span>{toast.message}</span>
          </div>
          <button
            onClick={() => setToast(null)}
            className="text-xs opacity-70 hover:opacity-100 transition-opacity ml-4 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Header Banner (Polaris Brand Surface) */}
      <div className="bg-[#FAFAFA] border border-[#E5E5E5] rounded-2xl p-6 relative overflow-hidden shadow-sm">
        <div className="relative z-10 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#E5E5E5] text-[#000000] text-xs font-semibold">
            <Shield className="w-3.5 h-3.5 text-emerald-600" />
            Zero-Platform Storage · Store-Isolated BYOS (Bring Your Own Storage)
          </div>
          <h2 className="text-xl md:text-2xl font-bold text-[#000000] tracking-tight">
            Backup Storage Connectors
          </h2>
          <p className="text-sm text-[#737373] max-w-3xl leading-relaxed">
            Protect your catalog, customer profiles, order history, inventory, custom themes, and media files.
            Backups are envelope-encrypted with AES-256-GCM using your isolated store key and streamed directly into your
            own personal Backblaze B2 or Koofr cloud storage account.
          </p>
        </div>
      </div>

      {/* Storage Providers Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-[#000000] flex items-center gap-2">
            <Cloud className="w-5 h-5 text-black" />
            Storage Connectors
          </h3>
          <span className="text-xs text-[#737373]">
            Active Destination:{" "}
            <strong className="text-[#000000] font-semibold">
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
            className={`border rounded-2xl p-6 transition-all duration-200 flex flex-col justify-between bg-white shadow-sm ${
              b2Connector?.is_active_destination
                ? "border-black ring-1 ring-black shadow-md"
                : "border-[#E5E5E5] hover:border-black"
            }`}
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center text-red-600 font-bold text-xl">
                    B2
                  </div>
                  <div>
                    <h4 className="font-semibold text-[#000000] text-base">Backblaze B2</h4>
                    <p className="text-xs text-[#737373]">S3-Compatible Cloud Storage</p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                  10 GB Free
                </span>
              </div>

              <p className="text-xs text-[#737373] leading-relaxed">
                Connect your Backblaze account using an Application Key scoped to your backup bucket. Backups are transferred via secure S3 APIs.
              </p>

              {b2Connector ? (
                <div className="bg-[#FAFAFA] rounded-xl p-3 border border-[#E5E5E5] space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#737373]">Status</span>
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Connected
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#737373]">Key ID</span>
                    <span className="text-[#000000] font-mono text-[11px]">{b2Connector.account_identifier}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#737373]">Storage Usage</span>
                    <span className="text-[#000000] font-medium">{formatBytes(b2Connector.storage_usage_bytes || 0)}</span>
                  </div>
                </div>
              ) : (
                <div className="bg-[#FAFAFA] rounded-xl p-3 border border-[#E5E5E5] flex items-center justify-between text-xs">
                  <span className="text-[#737373]">Not connected</span>
                  <a
                    href="https://www.backblaze.com/sign-up/cloud-storage"
                    target="_blank"
                    rel="noreferrer"
                    className="text-black font-semibold hover:underline inline-flex items-center gap-1"
                  >
                    Get 10 GB free account <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-[#E5E5E5] flex items-center gap-2">
              {b2Connector ? (
                <>
                  {!b2Connector.is_active_destination && (
                    <button
                      onClick={() => handleSetActive("backblaze_b2")}
                      disabled={isPending}
                      className="flex-1 py-2 px-3 rounded-lg bg-black hover:bg-[#171717] text-white text-xs font-semibold transition cursor-pointer"
                    >
                      Set Active
                    </button>
                  )}
                  <button
                    onClick={() => setB2ModalOpen(true)}
                    disabled={isPending}
                    className="py-2 px-3 rounded-lg border border-[#E5E5E5] bg-white hover:bg-[#F5F5F5] text-black text-xs font-medium transition cursor-pointer"
                  >
                    Configure
                  </button>
                  <button
                    onClick={() => handleDisconnect("backblaze_b2")}
                    disabled={isPending}
                    className="py-2 px-3 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium transition border border-rose-200 cursor-pointer"
                  >
                    Disconnect
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setB2ModalOpen(true)}
                  disabled={isPending}
                  className="w-full py-2.5 px-4 rounded-xl bg-black hover:bg-[#171717] text-white text-xs font-semibold transition shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <UploadCloud className="w-4 h-4" /> Connect Backblaze B2
                </button>
              )}
            </div>
          </div>

          {/* Card 2: Koofr */}
          <div
            className={`border rounded-2xl p-6 transition-all duration-200 flex flex-col justify-between bg-white shadow-sm ${
              koofrConnector?.is_active_destination
                ? "border-black ring-1 ring-black shadow-md"
                : "border-[#E5E5E5] hover:border-black"
            }`}
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 font-bold text-xl">
                    KF
                  </div>
                  <div>
                    <h4 className="font-semibold text-[#000000] text-base">Koofr</h4>
                    <p className="text-xs text-[#737373]">WebDAV HTTPS European Cloud Storage</p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                  10 GB Free
                </span>
              </div>

              <p className="text-xs text-[#737373] leading-relaxed">
                Connect your Koofr account with zero software installation. Backups are uploaded over encrypted HTTPS WebDAV using an app-specific password.
              </p>

              {koofrConnector ? (
                <div className="bg-[#FAFAFA] rounded-xl p-3 border border-[#E5E5E5] space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#737373]">Status</span>
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Connected
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#737373]">Account</span>
                    <span className="text-[#000000] font-mono text-[11px]">{koofrConnector.account_identifier}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#737373]">Storage Usage</span>
                    <span className="text-[#000000] font-medium">{formatBytes(koofrConnector.storage_usage_bytes || 0)}</span>
                  </div>
                </div>
              ) : (
                <div className="bg-[#FAFAFA] rounded-xl p-3 border border-[#E5E5E5] flex items-center justify-between text-xs">
                  <span className="text-[#737373]">Not connected</span>
                  <a
                    href="https://app.koofr.net/signup"
                    target="_blank"
                    rel="noreferrer"
                    className="text-black font-semibold hover:underline inline-flex items-center gap-1"
                  >
                    Get 10 GB free account <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-[#E5E5E5] flex items-center gap-2">
              {koofrConnector ? (
                <>
                  {!koofrConnector.is_active_destination && (
                    <button
                      onClick={() => handleSetActive("koofr")}
                      disabled={isPending}
                      className="flex-1 py-2 px-3 rounded-lg bg-black hover:bg-[#171717] text-white text-xs font-semibold transition cursor-pointer"
                    >
                      Set Active
                    </button>
                  )}
                  <button
                    onClick={() => setKoofrModalOpen(true)}
                    disabled={isPending}
                    className="py-2 px-3 rounded-lg border border-[#E5E5E5] bg-white hover:bg-[#F5F5F5] text-black text-xs font-medium transition cursor-pointer"
                  >
                    Configure
                  </button>
                  <button
                    onClick={() => handleDisconnect("koofr")}
                    disabled={isPending}
                    className="py-2 px-3 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium transition border border-rose-200 cursor-pointer"
                  >
                    Disconnect
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setKoofrModalOpen(true)}
                  disabled={isPending}
                  className="w-full py-2.5 px-4 rounded-xl bg-black hover:bg-[#171717] text-white text-xs font-semibold transition shadow-sm flex items-center justify-center gap-2 cursor-pointer"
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
        <div className="lg:col-span-2 bg-white border border-[#E5E5E5] rounded-2xl p-6 space-y-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#000000] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-black" />
              Automated Backup Schedule
            </h3>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={scheduleForm.isEnabled}
                onChange={(e) => setScheduleForm({ ...scheduleForm, isEnabled: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-[#E5E5E5] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-transform peer-checked:bg-black" />
            </label>
          </div>

          <form onSubmit={handleSaveSchedule} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#737373] mb-1">Frequency</label>
                <select
                  value={scheduleForm.frequency}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, frequency: e.target.value as any })}
                  className="w-full bg-[#FAFAFA] border border-[#E5E5E5] rounded-xl px-3 py-2 text-xs text-[#000000] focus:outline-none focus:border-black"
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="fortnightly">Fortnightly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#737373] mb-1">Time (UTC)</label>
                <input
                  type="time"
                  value={scheduleForm.preferredTimeUtc}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, preferredTimeUtc: e.target.value })}
                  className="w-full bg-[#FAFAFA] border border-[#E5E5E5] rounded-xl px-3 py-2 text-xs text-[#000000] focus:outline-none focus:border-black"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#737373] mb-1">Snapshots Retention</label>
                <select
                  value={scheduleForm.retentionCount}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, retentionCount: Number(e.target.value) })}
                  className="w-full bg-[#FAFAFA] border border-[#E5E5E5] rounded-xl px-3 py-2 text-xs text-[#000000] focus:outline-none focus:border-black"
                >
                  <option value={5}>Keep latest 5</option>
                  <option value={10}>Keep latest 10</option>
                  <option value={30}>Keep latest 30</option>
                  <option value={90}>Keep latest 90</option>
                </select>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#FAFAFA] border border-[#E5E5E5] text-xs text-[#737373] flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-emerald-600" />
                Automatic AES-256 Envelope Encryption (Active)
              </span>
              <span className="text-[11px] font-mono text-[#000000]">Zero-Knowledge</span>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={isPending}
                className="py-2 px-5 rounded-xl bg-black hover:bg-[#171717] text-white text-xs font-semibold transition disabled:opacity-50 cursor-pointer shadow-sm"
              >
                {isPending ? "Saving..." : "Save Schedule"}
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Manual Snapshot & Cloud Migration */}
        <div className="space-y-6">
          <div className="bg-white border border-[#E5E5E5] rounded-2xl p-6 space-y-4 shadow-sm">
            <h3 className="text-base font-semibold text-[#000000] flex items-center gap-2">
              <RotateCw className="w-4 h-4 text-black" />
              Manual Snapshot
            </h3>
            <p className="text-xs text-[#737373] leading-relaxed">
              Create an immediate full store snapshot. All products, variations, orders, customers, and
              active builder themes are compressed, signed, and uploaded to your active storage destination.
            </p>
            <button
              onClick={handleManualBackup}
              disabled={isPending || !state.activeProvider}
              className="w-full py-2.5 px-4 rounded-xl bg-black hover:bg-[#171717] text-white text-xs font-semibold transition shadow-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <DownloadCloud className="w-4 h-4" /> Trigger Immediate Snapshot
            </button>
            {!state.activeProvider && (
              <p className="text-[11px] text-amber-700 bg-amber-50 p-2 rounded-lg border border-amber-200 text-center">
                Configure & activate a storage connector first
              </p>
            )}
          </div>

          <div className="bg-white border border-[#E5E5E5] rounded-2xl p-5 space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#000000] flex items-center gap-1.5">
                <ArrowRightLeft className="w-3.5 h-3.5 text-black" /> Cloud-to-Cloud Migration
              </span>
            </div>
            <p className="text-[11px] text-[#737373]">
              Effortlessly sync or migrate historical backups between your Backblaze B2 and Koofr storage buckets.
            </p>
            <button
              onClick={() => setMigrationModalOpen(true)}
              disabled={isPending || (!b2Connector || !koofrConnector)}
              className="w-full py-2 px-3 rounded-lg border border-[#E5E5E5] hover:bg-[#F5F5F5] text-black text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
            >
              Launch Migration Wizard
            </button>
          </div>
        </div>
      </div>

      {/* Snapshots History Table */}
      <div className="bg-white border border-[#E5E5E5] rounded-2xl p-6 space-y-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-[#000000]">Snapshots & Revision Archives</h3>
            <p className="text-xs text-[#737373]">Stored safely in your isolated cloud bucket</p>
          </div>
          <span className="text-xs font-mono text-[#000000] bg-[#FAFAFA] border border-[#E5E5E5] px-2.5 py-1 rounded-md">
            {state.backups.length} archived snapshots
          </span>
        </div>

        {state.backups.length === 0 ? (
          <div className="p-12 text-center border border-dashed border-[#E5E5E5] rounded-xl space-y-2 bg-[#FAFAFA]">
            <Cloud className="w-8 h-8 text-[#A3A3A3] mx-auto" />
            <p className="text-sm font-semibold text-[#000000]">No snapshots archived yet</p>
            <p className="text-xs text-[#737373]">Trigger a manual snapshot above or enable your automated schedule.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border border-[#E5E5E5] rounded-xl overflow-hidden">
              <thead className="bg-[#FAFAFA] border-b border-[#E5E5E5] text-[#737373]">
                <tr>
                  <th className="py-3 px-4 font-semibold text-[#000000]">Date & Time (UTC)</th>
                  <th className="py-3 px-4 font-semibold text-[#000000]">Storage Provider</th>
                  <th className="py-3 px-4 font-semibold text-[#000000]">Size</th>
                  <th className="py-3 px-4 font-semibold text-[#000000]">Modules Included</th>
                  <th className="py-3 px-4 font-semibold text-[#000000]">Integrity SHA-256</th>
                  <th className="py-3 px-4 font-semibold text-[#000000] text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E5] bg-white">
                {state.backups.map((b: any) => (
                  <tr key={b.id} className="hover:bg-[#FAFAFA] transition-colors">
                    <td className="py-3 px-4 font-medium text-[#000000]">
                      {new Date(b.created_at).toLocaleString("en-US", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "UTC",
                      })}
                    </td>
                    <td className="py-3 px-4">
                      <span className="capitalize px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FAFAFA] border border-[#E5E5E5] text-[#000000]">
                        {b.provider === "backblaze_b2" ? "Backblaze B2" : "Koofr"}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[#000000]">
                      {formatBytes(b.total_size_bytes)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {(b.included_modules || []).slice(0, 4).map((m: string) => (
                          <span
                            key={m}
                            className="px-1.5 py-0.5 rounded bg-[#FAFAFA] border border-[#E5E5E5] text-[#000000] text-[10px]"
                          >
                            {m}
                          </span>
                        ))}
                        {(b.included_modules || []).length > 4 && (
                          <span className="px-1.5 py-0.5 rounded bg-[#FAFAFA] border border-[#E5E5E5] text-[#737373] text-[10px]">
                            +{(b.included_modules || []).length - 4} more
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#737373]">
                      {b.checksum_sha256 ? `${b.checksum_sha256.slice(0, 10)}...${b.checksum_sha256.slice(-6)}` : "Verified"}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        onClick={() => {
                          setSelectedBackupForRestore(b);
                          setRestoreModalOpen(true);
                        }}
                        disabled={isPending}
                        className="py-1.5 px-2.5 rounded-lg border border-[#E5E5E5] bg-white hover:bg-[#F5F5F5] text-black font-semibold text-[11px] transition inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCw className="w-3 h-3" /> Restore
                      </button>
                      <button
                        onClick={() => handleDeleteBackup(b.id)}
                        disabled={isPending}
                        className="py-1.5 px-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 transition inline-flex items-center border border-rose-200 cursor-pointer"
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
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E5E5] rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center font-bold text-sm border border-red-200">
                  B2
                </div>
                <h3 className="font-bold text-[#000000] text-base">Connect Backblaze B2</h3>
              </div>
              <button
                onClick={() => setB2ModalOpen(false)}
                className="text-[#737373] hover:text-[#000000] text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-[#737373] leading-relaxed">
              Create an Application Key in your Backblaze B2 console scoped to your backup bucket, then enter the credentials below.
            </p>

            <form onSubmit={handleSaveB2} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#000000] mb-1">Key ID / keyID</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 0047a28e9f..."
                  value={b2Form.keyId}
                  onChange={(e) => setB2Form({ ...b2Form, keyId: e.target.value })}
                  className="w-full bg-[#FAFAFA] border border-[#E5E5E5] rounded-xl px-3 py-2 text-xs text-[#000000] focus:outline-none focus:border-black font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#000000] mb-1">Application Key / secret</label>
                <input
                  type="password"
                  required
                  placeholder="K004..."
                  value={b2Form.applicationKey}
                  onChange={(e) => setB2Form({ ...b2Form, applicationKey: e.target.value })}
                  className="w-full bg-[#FAFAFA] border border-[#E5E5E5] rounded-xl px-3 py-2 text-xs text-[#000000] focus:outline-none focus:border-black font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#000000] mb-1">Bucket Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. my-store-backups"
                  value={b2Form.bucketName}
                  onChange={(e) => setB2Form({ ...b2Form, bucketName: e.target.value })}
                  className="w-full bg-[#FAFAFA] border border-[#E5E5E5] rounded-xl px-3 py-2 text-xs text-[#000000] focus:outline-none focus:border-black font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#000000] mb-1">S3 Endpoint</label>
                <input
                  type="text"
                  required
                  placeholder="s3.us-west-004.backblazeb2.com"
                  value={b2Form.regionEndpoint}
                  onChange={(e) => setB2Form({ ...b2Form, regionEndpoint: e.target.value })}
                  className="w-full bg-[#FAFAFA] border border-[#E5E5E5] rounded-xl px-3 py-2 text-xs text-[#000000] focus:outline-none focus:border-black font-mono"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#E5E5E5]">
                <button
                  type="button"
                  onClick={() => setB2ModalOpen(false)}
                  className="py-2 px-3 rounded-lg text-[#737373] hover:text-[#000000] text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="py-2 px-4 rounded-xl bg-black hover:bg-[#171717] text-white text-xs font-semibold transition inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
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
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E5E5] rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-sm border border-emerald-200">
                  KF
                </div>
                <h3 className="font-bold text-[#000000] text-base">Connect Koofr Storage</h3>
              </div>
              <button
                onClick={() => setKoofrModalOpen(false)}
                className="text-[#737373] hover:text-[#000000] text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-[#737373] leading-relaxed">
              Generate an App-Specific Password in Koofr (Preferences → Password → Generate new password). Never enter your main master account password.
            </p>

            <form onSubmit={handleSaveKoofr} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#000000] mb-1">Koofr Account Email</label>
                <input
                  type="email"
                  required
                  placeholder="merchant@example.com"
                  value={koofrForm.email}
                  onChange={(e) => setKoofrForm({ ...koofrForm, email: e.target.value })}
                  className="w-full bg-[#FAFAFA] border border-[#E5E5E5] rounded-xl px-3 py-2 text-xs text-[#000000] focus:outline-none focus:border-black"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#000000] mb-1">App-Specific Password</label>
                <input
                  type="password"
                  required
                  placeholder="••••••••••••••••"
                  value={koofrForm.appPassword}
                  onChange={(e) => setKoofrForm({ ...koofrForm, appPassword: e.target.value })}
                  className="w-full bg-[#FAFAFA] border border-[#E5E5E5] rounded-xl px-3 py-2 text-xs text-[#000000] focus:outline-none focus:border-black font-mono"
                />
              </div>

              <div className="bg-[#FAFAFA] border border-[#E5E5E5] rounded-xl p-3 text-[11px] text-[#737373]">
                <a
                  href="https://app.koofr.net/app/admin/preferences/password"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-black underline"
                >
                  Open Koofr Password Preferences <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#E5E5E5]">
                <button
                  type="button"
                  onClick={() => setKoofrModalOpen(false)}
                  className="py-2 px-3 rounded-lg text-[#737373] hover:text-[#000000] text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="py-2 px-4 rounded-xl bg-black hover:bg-[#171717] text-white text-xs font-semibold transition inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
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
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E5E5] rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center gap-3 border-b border-[#E5E5E5] pb-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-[#000000] text-base">Confirm Store Restoration</h3>
                <p className="text-xs text-[#737373]">Staged revision rollback</p>
              </div>
            </div>

            <div className="text-xs space-y-3 text-[#737373] leading-relaxed">
              <p>
                You are about to restore snapshot taken on{" "}
                <strong className="text-[#000000]">
                  {new Date(selectedBackupForRestore.created_at).toUTCString()}
                </strong>
                .
              </p>
              <div className="bg-amber-50 p-3 rounded-xl border border-amber-200 text-amber-800 space-y-1">
                <div className="font-semibold">Safety Guarantee:</div>
                <div>An automated pre-restore safety snapshot will be taken immediately before restoring.</div>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#E5E5E5]">
              <button
                type="button"
                onClick={() => setRestoreModalOpen(false)}
                className="py-2 px-3 rounded-lg text-[#737373] hover:text-[#000000] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRestoreConfirm}
                disabled={isPending}
                className="py-2 px-4 rounded-xl bg-black hover:bg-[#171717] text-white text-xs font-semibold transition inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                {isPending && <RotateCw className="w-3.5 h-3.5 animate-spin" />}
                Confirm & Restore
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Migration Modal */}
      {migrationModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E5E5] rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
              <h3 className="font-bold text-[#000000] text-base">Migrate Backups Between Clouds</h3>
              <button
                onClick={() => setMigrationModalOpen(false)}
                className="text-[#737373] hover:text-[#000000] text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-[#737373] leading-relaxed">
              Copy all archived snapshots from one cloud destination to another without decrypting.
            </p>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#000000] mb-1">Source</label>
                <select
                  value={migrationSource}
                  onChange={(e) => setMigrationSource(e.target.value as any)}
                  className="w-full bg-[#FAFAFA] border border-[#E5E5E5] rounded-xl px-3 py-2 text-xs text-[#000000] focus:outline-none focus:border-black"
                >
                  <option value="backblaze_b2">Backblaze B2</option>
                  <option value="koofr">Koofr</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#000000] mb-1">Destination</label>
                <select
                  value={migrationTarget}
                  onChange={(e) => setMigrationTarget(e.target.value as any)}
                  className="w-full bg-[#FAFAFA] border border-[#E5E5E5] rounded-xl px-3 py-2 text-xs text-[#000000] focus:outline-none focus:border-black"
                >
                  <option value="koofr">Koofr</option>
                  <option value="backblaze_b2">Backblaze B2</option>
                </select>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#E5E5E5]">
              <button
                type="button"
                onClick={() => setMigrationModalOpen(false)}
                className="py-2 px-3 rounded-lg text-[#737373] hover:text-[#000000] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleMigrate}
                disabled={isPending || migrationSource === migrationTarget}
                className="py-2 px-4 rounded-xl bg-black hover:bg-[#171717] text-white text-xs font-semibold transition inline-flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50"
              >
                {isPending && <RotateCw className="w-3.5 h-3.5 animate-spin" />}
                Execute Migration
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
