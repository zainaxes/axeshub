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
    <div className="min-h-screen bg-[#F6F6F7] text-[#1A1A1A]">
      {/* Top Header */}
      <div className="bg-white border-b border-[#E1E3E5] px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link 
              href="/dashboard/pos"
              className="p-1.5 text-zinc-500 hover:text-zinc-800 rounded-lg hover:bg-zinc-100 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-xl font-bold text-zinc-900">Devices</h1>
              <p className="text-xs text-zinc-500">Hardware terminals, barcode scanners, and mobile registers</p>
            </div>
          </div>
          <button
            onClick={handleOpenAddModal}
            className="px-4 py-2 bg-[#111111] hover:bg-black text-white rounded-lg text-sm font-semibold flex items-center gap-2 shadow-2xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add device
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-8">
        {devices.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#E1E3E5] shadow-2xs p-12 text-center max-w-xl mx-auto">
            {/* Terminal graphic */}
            <div className="w-20 h-20 rounded-2xl bg-zinc-50 border border-zinc-200 flex items-center justify-center mx-auto mb-5 text-zinc-500 shadow-2xs relative">
              <Tablet className="w-10 h-10 text-zinc-700" />
              <div className="absolute -bottom-1 -right-1 w-7 h-7 bg-[#111111] rounded-full flex items-center justify-center text-white ring-2 ring-white">
                <Wifi className="w-3.5 h-3.5" />
              </div>
            </div>

            <h2 className="text-lg font-bold text-zinc-900 mb-2">Manage POS devices</h2>
            <p className="text-sm text-zinc-600 mb-6 leading-relaxed">
              Devices appear here when they&apos;re registered to your store and running ZEDOT POS 1.5 or later.
            </p>

            <button
              onClick={handleOpenAddModal}
              className="px-5 py-2.5 bg-[#111111] hover:bg-black text-white rounded-lg text-sm font-semibold transition-colors shadow-2xs inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Add device
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-[#E1E3E5] shadow-2xs overflow-hidden">
            <div className="p-4 border-b border-[#E1E3E5] flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-700">Paired POS Hardware ({devices.length})</span>
            </div>
            <div className="divide-y divide-[#E1E3E5]">
              {devices.map((device) => (
                <div key={device.id} className="p-4 flex items-center justify-between hover:bg-zinc-50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-zinc-100 flex items-center justify-center text-zinc-600">
                      {device.device_type === "tablet" ? (
                        <Tablet className="w-5 h-5" />
                      ) : device.device_type === "phone" ? (
                        <Smartphone className="w-5 h-5" />
                      ) : (
                        <Monitor className="w-5 h-5" />
                      )}
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-zinc-900">{device.name}</div>
                      <div className="text-xs text-zinc-500 capitalize">
                        {device.device_type} &bull; Last active {device.last_seen_at ? new Date(device.last_seen_at).toLocaleDateString() : "Just now"}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#e9e9e0] text-[#111111] border border-[#d6d6cb]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#111111]"></span>
                      {device.status}
                    </span>
                    <button 
                      onClick={() => handleUnpair(device.id)}
                      className="text-xs text-zinc-700 hover:text-rose-600 font-medium"
                    >
                      Unpair
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Add / Pair Device Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-[#E1E3E5] max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-[#E1E3E5]">
              <h3 className="font-semibold text-zinc-900 text-sm">Pair New POS Device</h3>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-zinc-700 hover:text-zinc-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddDevice} className="space-y-4 pt-4">
              {errorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {errorMsg}
                </div>
              )}

              {/* Pairing code banner */}
              <div className="bg-[#fbfbfa] border border-[#d6d6cb] rounded-xl p-4 text-center">
                <div className="text-[11px] font-semibold text-[#55554e] uppercase tracking-wider mb-1">
                  One-Time Pairing Passcode
                </div>
                <div className="text-2xl font-mono font-bold text-[#111111] tracking-widest my-1">
                  {pairingOtp}
                </div>
                <div className="text-[11px] text-[#777770] flex items-center justify-center gap-1">
                  <Clock className="w-3 h-3" /> Valid for 10 minutes on mobile register
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Device label / register name
                </label>
                <input
                  type="text"
                  value={deviceName}
                  onChange={(e) => setDeviceName(e.target.value)}
                  placeholder="e.g. Counter 1 iPad"
                  className="w-full px-3 py-2 border border-[#D2D5D8] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-neutral-900"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Device hardware type
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setDeviceType("tablet")}
                    className={`p-2.5 rounded-lg border text-center text-xs font-medium transition-all ${
                      deviceType === "tablet"
                        ? "border-[#111111] bg-[#e9e9e0] text-[#111111] ring-1 ring-[#111111]"
                        : "border-[#D2D5D8] text-zinc-600 hover:bg-zinc-50"
                    }`}
                  >
                    <Tablet className="w-4 h-4 mx-auto mb-1" />
                    Tablet
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeviceType("terminal")}
                    className={`p-2.5 rounded-lg border text-center text-xs font-medium transition-all ${
                      deviceType === "terminal"
                        ? "border-[#111111] bg-[#e9e9e0] text-[#111111] ring-1 ring-[#111111]"
                        : "border-[#D2D5D8] text-zinc-600 hover:bg-zinc-50"
                    }`}
                  >
                    <Monitor className="w-4 h-4 mx-auto mb-1" />
                    Terminal
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeviceType("phone")}
                    className={`p-2.5 rounded-lg border text-center text-xs font-medium transition-all ${
                      deviceType === "phone"
                        ? "border-[#111111] bg-[#e9e9e0] text-[#111111] ring-1 ring-[#111111]"
                        : "border-[#D2D5D8] text-zinc-600 hover:bg-zinc-50"
                    }`}
                  >
                    <Smartphone className="w-4 h-4 mx-auto mb-1" />
                    Phone
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-1.5 border border-[#D2D5D8] text-zinc-700 rounded-lg text-xs font-medium hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-4 py-1.5 bg-[#111111] hover:bg-black text-white rounded-lg text-xs font-semibold disabled:opacity-50"
                >
                  {isPending ? "Pairing..." : "Confirm & Pair"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
