"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { 
  ArrowLeft, 
  Smartphone, 
  Tablet, 
  Monitor, 
  Plus, 
  Clock, 
  AlertCircle,
  X,
  Wifi
} from "lucide-react";
import type { PosDevice } from "@/lib/types";
import { addPosDevice, deletePosDevice } from "../actions";

interface DevicesClientProps {
  initialDevices: PosDevice[];
}

export function DevicesClient({ initialDevices }: DevicesClientProps) {
  const [devices, setDevices] = useState<PosDevice[]>(initialDevices);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deviceName, setDeviceName] = useState("");
  const [deviceType, setDeviceType] = useState<"terminal" | "tablet" | "phone">("tablet");
  const [pairingOtp, setPairingOtp] = useState<string | null>(null);

  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleOpenAddModal = () => {
    // Generate randomized 6-digit OTP
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    setPairingOtp(`${code.slice(0, 3)} ${code.slice(3)}`);
    setDeviceName(`Register ${devices.length + 1}`);
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const handleAddDevice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deviceName) return;
    setErrorMsg(null);
    startTransition(async () => {
      const res = await addPosDevice(deviceName, deviceType);
      if (res.success && res.device) {
        setDevices([res.device, ...devices]);
        setIsModalOpen(false);
      } else {
        setErrorMsg(res.error || "Failed to pair device");
      }
    });
  };

  const handleUnpair = (deviceId: string) => {
    startTransition(async () => {
      await deletePosDevice(deviceId);
      setDevices(devices.filter(d => d.id !== deviceId));
    });
  };

  return (
    <div className="min-h-screen bg-[#f7f6f2] text-[#1a1917]">
      {/* Top header */}
      <div className="bg-[#fdfcf9] border-b border-[#e4e2da] px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/pos"
              aria-label="Back to Point of Sale"
              className="p-1.5 text-[#5c5952] hover:text-[#1a1917] rounded-lg hover:bg-[#efeee8] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
            </Link>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-[#1a1917]">Devices</h1>
              <p className="text-xs text-[#5c5952]">Hardware terminals, barcode scanners, and mobile registers</p>
            </div>
          </div>
          <button
            onClick={handleOpenAddModal}
            className="h-9 px-4 bg-[#1a1917] hover:bg-[#2c2a27] text-[#fdfcf9] rounded-lg text-xs font-medium flex items-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4" strokeWidth={1.5} />
            Add device
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-8">
        {devices.length === 0 ? (
          <div className="bg-[#fdfcf9] rounded-xl border border-[#e4e2da] p-12 text-center max-w-xl mx-auto">
            {/* Terminal graphic */}
            <div className="w-16 h-16 rounded-xl bg-[#efeee8] border border-[#e4e2da] flex items-center justify-center mx-auto mb-5 text-[#1a1917] relative">
              <Tablet className="w-8 h-8 text-[#1a1917]" strokeWidth={1.5} />
              <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-[#161513] rounded-md flex items-center justify-center text-[#4cc38a] ring-2 ring-[#fdfcf9]">
                <Wifi className="w-3 h-3" strokeWidth={1.5} />
              </div>
            </div>

            <h2 className="text-base font-semibold text-[#1a1917] mb-2">Manage POS devices</h2>
            <p className="text-xs text-[#5c5952] mb-6 leading-relaxed max-w-sm mx-auto">
              Devices appear here when registered to your store on Axes Hub POS 1.5 or later.
            </p>

            <button
              onClick={handleOpenAddModal}
              className="h-9 px-4 bg-[#1a1917] hover:bg-[#2c2a27] text-[#fdfcf9] rounded-lg text-xs font-medium transition-colors inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" strokeWidth={1.5} />
              Add device
            </button>
          </div>
        ) : (
          <div className="bg-[#fdfcf9] rounded-xl border border-[#e4e2da] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#e4e2da] bg-[#f7f6f2] flex items-center justify-between">
              <span className="text-xs font-medium text-[#5c5952] tabular-nums">
                Paired POS hardware ({devices.length})
              </span>
            </div>
            <div className="divide-y divide-[#e4e2da]">
              {devices.map((device) => {
                const isActive = device.status === "active";
                return (
                  <div key={device.id} className="p-4 px-5 flex items-center justify-between hover:bg-[#f7f6f2]/60 transition-colors">
                    <div className="flex items-center gap-3.5">
                      <div className="w-9 h-9 rounded-lg bg-[#efeee8] border border-[#e4e2da] flex items-center justify-center text-[#1a1917]">
                        {device.device_type === "tablet" ? (
                          <Tablet className="w-4 h-4" strokeWidth={1.5} />
                        ) : device.device_type === "phone" ? (
                          <Smartphone className="w-4 h-4" strokeWidth={1.5} />
                        ) : (
                          <Monitor className="w-4 h-4" strokeWidth={1.5} />
                        )}
                      </div>
                      <div>
                        <div className="text-sm font-medium text-[#1a1917]">{device.name}</div>
                        <div className="text-xs text-[#5c5952] capitalize tabular-nums">
                          {device.device_type} · Last active{" "}
                          {device.last_seen_at ? new Date(device.last_seen_at).toLocaleDateString() : "Just now"}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium capitalize border ${
                          isActive
                            ? "bg-[#f0f7f2] text-[#166534] border-[#cfe5d5]"
                            : "bg-[#efeee8] text-[#5c5952] border-[#e4e2da]"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${isActive ? "bg-[#15803d]" : "bg-[#68645b]"}`}
                        />
                        {device.status}
                      </span>
                      <button
                        onClick={() => handleUnpair(device.id)}
                        className="text-xs text-[#5c5952] hover:text-[#991b1b] font-medium transition-colors"
                      >
                        Unpair
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Add / pair device modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#161513]/50 flex items-center justify-center p-4">
          <div className="bg-[#fdfcf9] rounded-xl border border-[#e4e2da] max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#e4e2da]">
              <h3 className="font-semibold text-[#1a1917] text-sm">Pair new POS device</h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close modal"
                className="text-[#5c5952] hover:text-[#1a1917] p-1 rounded-md hover:bg-[#efeee8] transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleAddDevice} className="space-y-4 pt-4">
              {errorMsg && (
                <div className="p-3 bg-[#fef2f2] border border-[#fecaca] rounded-lg text-xs text-[#991b1b] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  {errorMsg}
                </div>
              )}

              {/* Pairing code banner */}
              <div className="bg-[#f7f6f2] border border-[#e4e2da] rounded-xl p-4 text-center">
                <div className="text-[11px] font-medium text-[#5c5952] mb-1">
                  One-time pairing passcode
                </div>
                <div className="text-2xl font-mono font-semibold text-[#1a1917] tabular-nums my-1">
                  {pairingOtp}
                </div>
                <div className="text-[11px] text-[#68645b] flex items-center justify-center gap-1.5">
                  <Clock className="w-3 h-3" strokeWidth={1.5} /> Valid for 10 minutes on mobile register
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1a1917] mb-1.5">
                  Device label / register name
                </label>
                <input
                  type="text"
                  value={deviceName}
                  onChange={(e) => setDeviceName(e.target.value)}
                  placeholder="e.g. Counter 1 iPad"
                  className="w-full h-9 px-3 bg-[#fdfcf9] border border-[#dcd9cf] rounded-lg text-xs text-[#1a1917] placeholder:text-[#68645b] focus:outline-none focus:ring-2 focus:ring-[#1a1917]/20 focus:border-[#1a1917]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1a1917] mb-1.5">
                  Device hardware type
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setDeviceType("tablet")}
                    className={`p-2.5 rounded-lg border text-center text-xs font-medium transition-colors ${
                      deviceType === "tablet"
                        ? "border-[#1a1917] bg-[#efeee8] text-[#1a1917]"
                        : "border-[#dcd9cf] bg-[#fdfcf9] text-[#5c5952] hover:bg-[#f7f6f2]"
                    }`}
                  >
                    <Tablet className="w-4 h-4 mx-auto mb-1" strokeWidth={1.5} />
                    Tablet
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeviceType("terminal")}
                    className={`p-2.5 rounded-lg border text-center text-xs font-medium transition-colors ${
                      deviceType === "terminal"
                        ? "border-[#1a1917] bg-[#efeee8] text-[#1a1917]"
                        : "border-[#dcd9cf] bg-[#fdfcf9] text-[#5c5952] hover:bg-[#f7f6f2]"
                    }`}
                  >
                    <Monitor className="w-4 h-4 mx-auto mb-1" strokeWidth={1.5} />
                    Terminal
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeviceType("phone")}
                    className={`p-2.5 rounded-lg border text-center text-xs font-medium transition-colors ${
                      deviceType === "phone"
                        ? "border-[#1a1917] bg-[#efeee8] text-[#1a1917]"
                        : "border-[#dcd9cf] bg-[#fdfcf9] text-[#5c5952] hover:bg-[#f7f6f2]"
                    }`}
                  >
                    <Smartphone className="w-4 h-4 mx-auto mb-1" strokeWidth={1.5} />
                    Phone
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#e4e2da]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="h-8 px-3 border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] rounded-lg text-xs font-medium hover:bg-[#efeee8] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="h-8 px-4 bg-[#1a1917] hover:bg-[#2c2a27] text-[#fdfcf9] rounded-lg text-xs font-medium disabled:opacity-50 transition-colors"
                >
                  {isPending ? "Pairing..." : "Confirm & pair"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
