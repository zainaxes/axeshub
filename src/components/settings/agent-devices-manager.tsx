"use client";

import React, { useState, useEffect } from "react";
import {
  Laptop,
  Plus,
  ShieldAlert,
  ShieldCheck,
  RefreshCw,
  Copy,
  Check,
  AlertCircle,
  Clock,
  Terminal,
  Trash2,
  ExternalLink,
  Loader2,
  X,
  Download,
} from "lucide-react";

interface AgentDevice {
  id: string;
  deviceName: string;
  platform: "windows" | "macos" | "linux" | "unknown";
  clientVersion: string;
  status: "active" | "disconnected" | "revoked";
  lastSeenAt: string;
  lastAuthenticatedAt: string;
  createdAt: string;
}

export function AgentDevicesManager() {
  const [devices, setDevices] = useState<AgentDevice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [pairingModalOpen, setPairingModalOpen] = useState(false);
  const [pairingData, setPairingData] = useState<{
    rawCredential: string;
    expiresAt: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchDevices = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/agent/devices");
      const d = await res.json();
      if (d.success) {
        setDevices(d.devices || []);
      }
    } catch {
      setFeedback({ type: "error", text: "Failed to load registered devices." });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDevices();
  }, []);

  const handleGeneratePairingCode = async () => {
    setIsGenerating(true);
    setPairingData(null);
    setCopied(false);
    try {
      const res = await fetch("/api/agent/devices/pair", { method: "POST" });
      const d = await res.json();
      if (d.success && d.pairing) {
        setPairingData(d.pairing);
        setPairingModalOpen(true);
      } else {
        setFeedback({ type: "error", text: d.error || "Failed to generate pairing code." });
      }
    } catch {
      setFeedback({ type: "error", text: "Network error generating pairing code." });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyCode = () => {
    if (!pairingData) return;
    navigator.clipboard.writeText(pairingData.rawCredential);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleRevokeDevice = async (deviceId: string) => {
    if (!confirm("Are you sure you want to revoke this computer? It will be disconnected immediately.")) {
      return;
    }
    try {
      const res = await fetch("/api/agent/devices", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId }),
      });
      const d = await res.json();
      if (d.success) {
        setFeedback({ type: "success", text: "Device revoked successfully." });
        fetchDevices();
      } else {
        setFeedback({ type: "error", text: d.error || "Failed to revoke device." });
      }
    } catch {
      setFeedback({ type: "error", text: "Network error revoking device." });
    }
  };

  const handleRevokeAll = async () => {
    if (!confirm("EMERGENCY SECURITY ACTION: Revoke all registered computers and terminate active sessions?")) {
      return;
    }
    try {
      const res = await fetch("/api/agent/devices", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "revoke_all" }),
      });
      const d = await res.json();
      if (d.success) {
        setFeedback({ type: "success", text: "All devices have been revoked." });
        fetchDevices();
      }
    } catch {
      setFeedback({ type: "error", text: "Failed to revoke all devices." });
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`flex items-center gap-2 p-3 rounded-xl border text-sm ${
            feedback.type === "success"
              ? "bg-[#e2f1e4] border-[#87a987] text-[#1e3f20]"
              : "bg-[#fbe9e9] border-[#e8a5a5] text-[#801818]"
          }`}
        >
          {feedback.type === "success" ? (
            <ShieldCheck className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="ml-auto text-xs opacity-70 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Overview Card */}
      <div className="rounded-2xl border border-[#a59cb0] bg-[#d6d1dc] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#000000] flex items-center gap-2">
              <Laptop className="w-5 h-5 text-[#3d3745]" />
              Connected Developer Computers
            </h2>
            <p className="text-xs text-[#3d3745] max-w-xl leading-relaxed">
              Axes Agent executes development commands, builds, tests, and file edits locally on your personal computer through the installable Desktop Companion. The AxesHub web application coordinates execution while your computer performs the work.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <a
              href="/axes-agent-companion.zip"
              download="axes-agent-companion.zip"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1e3f20] hover:bg-[#142c16] text-[#e1dde7] text-xs font-medium transition-colors shadow-sm"
              title="Download Desktop Companion application"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download GUI Companion</span>
            </a>
            <button
              type="button"
              disabled={isGenerating}
              onClick={handleGeneratePairingCode}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#000000] hover:bg-[#1f1c24] text-[#e1dde7] text-xs font-medium transition-colors shadow-sm disabled:opacity-50"
            >
              {isGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              Connect New Device
            </button>
            <button
              type="button"
              onClick={fetchDevices}
              className="p-2 rounded-xl border border-[#a59cb0] hover:bg-[#bbb4c4] text-[#1f1c24] transition-colors"
              title="Refresh device list"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Devices List Table */}
      <div className="rounded-2xl border border-[#a59cb0] bg-[#d6d1dc] overflow-hidden">
        <div className="p-4 border-b border-[#a59cb0] flex items-center justify-between">
          <span className="text-xs font-semibold text-[#000000] uppercase tracking-wider">
            Registered Devices ({devices.length})
          </span>
          {devices.length > 0 && (
            <button
              type="button"
              onClick={handleRevokeAll}
              className="text-xs text-[#a83232] hover:text-[#7d1d1d] font-medium transition-colors"
            >
              Revoke All
            </button>
          )}
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-xs text-[#3d3745] flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#000000]" />
            Loading registered devices...
          </div>
        ) : devices.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <Laptop className="w-10 h-10 text-[#a59cb0] mx-auto stroke-[1.2]" />
            <p className="text-sm font-medium text-[#000000]">No computers connected yet</p>
            <p className="text-xs text-[#3d3745] max-w-md mx-auto">
              Install the Axes Agent Companion on your computer and generate a pairing credential to start executing tasks locally.
            </p>
            <button
              type="button"
              onClick={handleGeneratePairingCode}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#000000] text-[#e1dde7] text-xs font-medium hover:bg-[#1f1c24]"
            >
              <Plus className="w-3.5 h-3.5" />
              Pair First Computer
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#a59cb0]">
            {devices.map((device) => (
              <div
                key={device.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#d0cbd7] transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#bbb4c4] flex items-center justify-center text-[#1f1c24] shrink-0">
                    <Laptop className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#000000]">{device.deviceName}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-md font-medium uppercase tracking-wider ${
                          device.status === "active"
                            ? "bg-[#e2f1e4] text-[#1e3f20]"
                            : device.status === "revoked"
                              ? "bg-[#fbe9e9] text-[#801818]"
                              : "bg-[#bbb4c4] text-[#3d3745]"
                        }`}
                      >
                        {device.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#3d3745] flex items-center gap-2 mt-0.5">
                      <span>Platform: {device.platform}</span>
                      <span>•</span>
                      <span>Version: v{device.clientVersion}</span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Last seen: {new Date(device.lastSeenAt).toLocaleString()}
                      </span>
                    </p>
                  </div>
                </div>

                {device.status !== "revoked" && (
                  <button
                    type="button"
                    onClick={() => handleRevokeDevice(device.id)}
                    className="self-end sm:self-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#a59cb0] hover:bg-[#fbe9e9] hover:border-[#e8a5a5] hover:text-[#801818] text-xs text-[#3d3745] transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pairing Dialog Modal */}
      {pairingModalOpen && pairingData && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="rounded-2xl border border-[#a59cb0] bg-[#d6d1dc] max-w-lg w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#a59cb0]">
              <h3 className="text-sm font-semibold text-[#000000] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#1e3f20]" />
                Pair Companion Computer
              </h3>
              <button
                type="button"
                onClick={() => setPairingModalOpen(false)}
                className="p-1 rounded-lg hover:bg-[#bbb4c4] text-[#3d3745]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-[#3d3745] leading-relaxed">
                Paste this single-use credential into your <strong>Axes Agent Desktop Companion</strong>. This code is encrypted with 256 bits of entropy and expires in <strong>5 minutes</strong>. It will never be displayed again.
              </p>

              <div className="flex items-center gap-2 p-2.5 rounded-xl border border-[#a59cb0] bg-[#e1dde7]">
                <code className="text-xs font-mono text-[#000000] flex-1 break-all select-all">
                  {pairingData.rawCredential}
                </code>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="p-1.5 rounded-lg bg-[#000000] hover:bg-[#1f1c24] text-[#e1dde7] shrink-0 text-xs flex items-center gap-1"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
              </div>

              <div className="rounded-xl border border-[#a59cb0] bg-[#e1dde7]/60 p-3 text-[11px] text-[#3d3745] space-y-1.5 font-mono">
                <div className="font-semibold text-[#000000] font-sans flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5" />
                  Terminal Setup:
                </div>
                <div className="bg-[#d6d1dc] p-2 rounded-lg select-all">
                  axes-companion pair {pairingData.rawCredential}
                </div>
                <div className="bg-[#d6d1dc] p-2 rounded-lg select-all">
                  axes-companion start
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-[#801818] bg-[#fbe9e9] p-2.5 rounded-xl border border-[#e8a5a5]">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>Single-use credential. Multiple concurrent pairing attempts are rejected.</span>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => {
                  setPairingModalOpen(false);
                  fetchDevices();
                }}
                className="px-4 py-2 rounded-xl bg-[#000000] hover:bg-[#1f1c24] text-[#e1dde7] text-xs font-medium"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
