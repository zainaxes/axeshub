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
    setPairingOtp(null);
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
        if (res.pairingCode) {
          setPairingOtp(res.pairingCode);
        } else {
          setIsModalOpen(false);
        }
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
    <div className="min-h-screen bg-[#FAFAFA] text-[#000000]">
      {/* Top header */}
      <div className="bg-white border-b border-[#E5E5E5] px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/pos"
              aria-label="Back to Point of Sale"
              className="p-1.5 text-black hover:text-[#000000] rounded-lg hover:bg-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
            </Link>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-[#000000]">Devices</h1>
              <p className="text-xs text-black">Hardware terminals, barcode scanners, and mobile registers</p>
            </div>
          </div>
          <button
            onClick={handleOpenAddModal}
            className="h-9 px-4 bg-black text-white hover:bg-neutral-800 text-white rounded-lg text-xs font-medium flex items-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4" strokeWidth={1.5} />
            Add device
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-8">
        {devices.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#E5E5E5] p-12 text-center max-w-xl mx-auto">
            {/* Terminal graphic */}
            <div className="w-16 h-16 rounded-xl bg-white border border-[#E5E5E5] flex items-center justify-center mx-auto mb-5 text-[#000000] relative">
              <Tablet className="w-8 h-8 text-[#000000]" strokeWidth={1.5} />
              <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-black text-white rounded-md flex items-center justify-center text-[#E5E5E5] ring-2 ring-[#FFFFFF]">
                <Wifi className="w-3 h-3" strokeWidth={1.5} />
              </div>
            </div>

            <h2 className="text-base font-semibold text-[#000000] mb-2">Manage POS devices</h2>
            <p className="text-xs text-black mb-6 leading-relaxed max-w-sm mx-auto">
              Devices appear here when registered to your store on Axes Hub POS 1.5 or later.
            </p>

            <button
              onClick={handleOpenAddModal}
              className="h-9 px-4 bg-black text-white hover:bg-neutral-800 text-white rounded-lg text-xs font-medium transition-colors inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" strokeWidth={1.5} />
              Add device
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-[#E5E5E5] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E5E5E5] bg-[#FAFAFA] flex items-center justify-between">
              <span className="text-xs font-medium text-black tabular-nums">
                Paired POS hardware ({devices.length})
              </span>
            </div>
            <div className="divide-y divide-[#E5E5E5]">
              {devices.map((device) => {
                const isActive = device.status === "active";
                return (
                  <div key={device.id} className="p-4 px-5 flex items-center justify-between hover:bg-[#FAFAFA]/60 transition-colors">
                    <div className="flex items-center gap-3.5">
                      <div className="w-9 h-9 rounded-lg bg-white border border-[#E5E5E5] flex items-center justify-center text-[#000000]">
                        {device.device_type === "tablet" ? (
                          <Tablet className="w-4 h-4" strokeWidth={1.5} />
                        ) : device.device_type === "phone" ? (
                          <Smartphone className="w-4 h-4" strokeWidth={1.5} />
                        ) : (
                          <Monitor className="w-4 h-4" strokeWidth={1.5} />
                        )}
                      </div>
                      <div>
                        <div className="text-sm font-medium text-[#000000]">{device.name}</div>
                        <div className="text-xs text-black capitalize tabular-nums">
                          {device.device_type} · Last active{" "}
                          {device.last_seen_at ? new Date(device.last_seen_at).toLocaleDateString() : "Just now"}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium capitalize border ${
                          isActive
                            ? "bg-[#F5F5F5] text-black border-[#E5E5E5]"
                            : "bg-white text-black border-[#E5E5E5]"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${isActive ? "bg-black text-white" : "bg-[#737373]"}`}
                        />
                        {device.status}
                      </span>
                      <button
                        onClick={() => handleUnpair(device.id)}
                        className="text-xs text-black hover:text-[#7f1d1d] font-medium transition-colors"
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
        <div className="fixed inset-0 z-50 bg-[#000000]/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E5E5E5] max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E5]">
              <h3 className="font-semibold text-[#000000] text-sm">Pair new POS device</h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close modal"
                className="text-black hover:text-[#000000] p-1 rounded-md hover:bg-white transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleAddDevice} className="space-y-4 pt-4">
              {errorMsg && (
                <div className="p-3 bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg text-xs text-[#7f1d1d] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  {errorMsg}
                </div>
              )}

              {pairingOtp ? (
                <div className="space-y-4">
                  <div className="bg-[#FAFAFA] border border-[#E5E5E5] rounded-xl p-5 text-center">
                <div className="text-[11px] font-medium text-black mb-1">
                      One-time pairing passcode for {deviceName}
                    </div>
                    <div className="text-3xl font-mono font-semibold text-[#000000] tabular-nums my-2 tracking-wider">
                      {pairingOtp}
                    </div>
                <div className="text-[11px] text-[#737373] flex items-center justify-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" strokeWidth={1.5} /> Valid for 10 minutes on mobile register
                    </div>
                  </div>
                  <div className="flex justify-end pt-3 border-t border-[#E5E5E5]">
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="h-8 px-4 bg-black text-white hover:bg-neutral-800 text-white rounded-lg text-xs font-medium transition-colors"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div>
                <label className="block text-xs font-medium text-[#000000] mb-1.5">
                      Device label / register name
                    </label>
                    <input
                      type="text"
                      value={deviceName}
                      onChange={(e) => setDeviceName(e.target.value)}
                      placeholder="e.g. Counter 1 iPad"
                  className="w-full h-9 px-3 bg-white border border-[#E5E5E5] rounded-lg text-xs text-[#000000] placeholder:text-[#A3A3A3] focus:outline-none focus:ring-2 focus:ring-[#000000]/20 focus:border-black"
                      required
                    />
                  </div>

                  <div>
                <label className="block text-xs font-medium text-[#000000] mb-1.5">
                      Device hardware type
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setDeviceType("tablet")}
                        className={`p-2.5 rounded-lg border text-center text-xs font-medium transition-colors ${
                          deviceType === "tablet"
                            ? "bg-[#F5F5F5] text-black border-[#E5E5E5]"
                        : "border-[#E5E5E5] bg-white text-black hover:bg-[#FAFAFA]"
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
                            ? "bg-[#F5F5F5] text-black border-[#E5E5E5]"
                        : "border-[#E5E5E5] bg-white text-black hover:bg-[#FAFAFA]"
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
                            ? "bg-[#F5F5F5] text-black border-[#E5E5E5]"
                        : "border-[#E5E5E5] bg-white text-black hover:bg-[#FAFAFA]"
                        }`}
                      >
                        <Smartphone className="w-4 h-4 mx-auto mb-1" strokeWidth={1.5} />
                        Phone
                      </button>
                    </div>
                  </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E5E5]">
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                  className="h-8 px-3 border border-[#E5E5E5] bg-white text-[#000000] rounded-lg text-xs font-medium hover:bg-white transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isPending}
                  className="h-8 px-4 bg-black text-white hover:bg-neutral-800 text-white rounded-lg text-xs font-medium disabled:opacity-50 transition-colors"
                    >
                      {isPending ? "Pairing..." : "Confirm & pair"}
                    </button>
                  </div>
                </>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
