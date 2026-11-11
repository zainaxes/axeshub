"use client";

import React, { useState } from "react";
import Link from "next/link";
import { showFeedback } from "@/components/ui/feedback";
import {
  Info,
  Volume2,
  VolumeX,
  Bell,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
  ShieldAlert,
  Play,
  Smartphone,
} from "lucide-react";
import { StorePushPreferences } from "@/lib/settings/privacy-policy-types";
import { updateStorePushPreferences } from "@/app/dashboard/settings/privacy-policy-actions";

interface PushNotificationsViewProps {
  initialPrefs: StorePushPreferences;
}

export function PushNotificationsView({ initialPrefs }: PushNotificationsViewProps) {
  const [prefs, setPrefs] = useState<StorePushPreferences>(initialPrefs);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [permissionStatus, setPermissionStatus] = useState<string>(
    typeof window !== "undefined" && "Notification" in window
      ? Notification.permission
      : "default"
  );
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  const showNotification = (type: "success" | "error", message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleToggle = async (key: keyof StorePushPreferences) => {
    const currentVal = !!prefs[key];
    const nextVal = !currentVal;
    const updated = { ...prefs, [key]: nextVal };
    setPrefs(updated);

    try {
      const res = await updateStorePushPreferences({ [key]: nextVal });
      if (!res.success) {
        showNotification("error", res.error || "Failed to update preference");
        setPrefs((p) => ({ ...p, [key]: currentVal }));
      }
    } catch {
      showNotification("error", "Network error updating preference");
      setPrefs((p) => ({ ...p, [key]: currentVal }));
    }
  };

  // Task 69: OS / Browser Notification Bridge
  const handleOpenSettingsOrRequestPermission = async () => {
    if (typeof window !== "undefined" && "Notification" in window) {
      try {
        const result = await Notification.requestPermission();
        setPermissionStatus(result);
        if (result === "granted") {
          showNotification("success", "Push notifications enabled on this device.");
        } else if (result === "denied") {
          showNotification("error", "Notifications were blocked in your browser or phone settings.");
        }
      } catch {
        showNotification("error", "Could not request device permissions.");
      }
    } else {
      showFeedback(
        "To enable mobile notifications: open device Settings > Apps > Axes Hub > Notifications and allow alerts.",
        "info",
        "Notification permissions"
      );
    }
  };

  // Task 71: Notification Sounds (Cha-Ching Synthesizer using Web Audio API)
  const playChaChingSound = () => {
    try {
      setIsPlayingAudio(true);
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();

      // Coin 1 (high ping)
      const osc1 = audioCtx.createOscillator();
      const gain1 = audioCtx.createGain();
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(987.77, audioCtx.currentTime); // B5
      osc1.frequency.exponentialRampToValueAtTime(1318.51, audioCtx.currentTime + 0.08); // E6
      gain1.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gain1.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.35);
      osc1.connect(gain1);
      gain1.connect(audioCtx.destination);
      osc1.start();
      osc1.stop(audioCtx.currentTime + 0.35);

      // Coin 2 (register chime bell)
      setTimeout(() => {
        const osc2 = audioCtx.createOscillator();
        const gain2 = audioCtx.createGain();
        osc2.type = "triangle";
        osc2.frequency.setValueAtTime(1318.51, audioCtx.currentTime); // E6
        osc2.frequency.exponentialRampToValueAtTime(1975.53, audioCtx.currentTime + 0.15); // B6
        gain2.gain.setValueAtTime(0.4, audioCtx.currentTime);
        gain2.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.6);
        osc2.connect(gain2);
        gain2.connect(audioCtx.destination);
        osc2.start();
        osc2.stop(audioCtx.currentTime + 0.6);
        setIsPlayingAudio(false);
      }, 90);
    } catch {
      setIsPlayingAudio(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto pb-20">
      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center gap-2.5 p-3.5 rounded-xl text-xs font-medium border ${
            feedback.type === "success"
              ? "bg-[#c6d4d2] border-[#8fb3b0] text-[#005454]"
              : "bg-[#fef2f2] border-[#fecaca] text-[#991b1b]"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#005454]" strokeWidth={1.5} />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-[#991b1b]" strokeWidth={1.5} />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* TOP PERMISSION NOTICE CARD */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5 space-y-3.5">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#bbb4c4] border border-[#a59cb0] text-[#000000] flex items-center justify-center shrink-0 mt-0.5">
            <Info className="w-4 h-4" strokeWidth={1.5} />
          </div>
          <div className="space-y-1">
            <p className="text-xs text-[#000000] font-medium leading-relaxed">
              To allow notifications from Axes Hub, configure your device or browser notification permissions.
            </p>
            <p className="text-[11px] text-[#1f1c24]">
              Current system state:{" "}
              <strong className="capitalize font-medium text-[#000000]">{permissionStatus}</strong>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenSettingsOrRequestPermission}
          className="w-full h-9 px-4 text-xs font-medium rounded-lg bg-[#bbb4c4] border border-[#968da3] text-[#000000] hover:bg-[#bbb4c4] transition-colors text-center"
        >
          Open settings
        </button>
      </div>

      {/* SECTION 1: MOBILE NOTIFICATIONS */}
      <div className="space-y-2.5">
        <h2 className="text-sm font-semibold text-[#000000] px-1">Mobile notifications</h2>

        <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] divide-y divide-[#a59cb0] overflow-hidden">
          {/* Critical alerts */}
          <div className="flex items-center justify-between p-4">
            <div className="space-y-0.5 pr-4">
              <h3 className="text-xs font-medium text-[#000000]">Critical alerts</h3>
            <p className="text-[11px] text-[#1f1c24]">
                Issues like an expiring domain or a payment failure
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={prefs.critical_alerts_enabled}
                onChange={() => handleToggle("critical_alerts_enabled")}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-[#ada4b8] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#d6d1dc] after:rounded-full after:h-4 after:w-4 after:transition-transform peer-checked:bg-[#15803d]" />
            </label>
          </div>

          {/* Fulfillments */}
          <div className="flex items-center justify-between p-4">
            <h3 className="text-xs font-medium text-[#000000]">Fulfillments</h3>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={prefs.fulfillments_enabled}
                onChange={() => handleToggle("fulfillments_enabled")}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-[#ada4b8] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#d6d1dc] after:rounded-full after:h-4 after:w-4 after:transition-transform peer-checked:bg-[#15803d]" />
            </label>
          </div>

          {/* New orders */}
          <div className="flex items-center justify-between p-4">
            <h3 className="text-xs font-medium text-[#000000]">New orders</h3>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={prefs.new_orders_enabled}
                onChange={() => handleToggle("new_orders_enabled")}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-[#ada4b8] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#d6d1dc] after:rounded-full after:h-4 after:w-4 after:transition-transform peer-checked:bg-[#15803d]" />
            </label>
          </div>

          {/* Setup tips */}
          <div className="flex items-center justify-between p-4">
            <h3 className="text-xs font-medium text-[#000000]">Setup tips</h3>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={prefs.setup_tips_enabled}
                onChange={() => handleToggle("setup_tips_enabled")}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-[#ada4b8] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#d6d1dc] after:rounded-full after:h-4 after:w-4 after:transition-transform peer-checked:bg-[#15803d]" />
            </label>
          </div>

          {/* Timeline mentions */}
          <div className="flex items-center justify-between p-4">
            <h3 className="text-xs font-medium text-[#000000]">Timeline mentions</h3>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={prefs.timeline_mentions_enabled}
                onChange={() => handleToggle("timeline_mentions_enabled")}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-[#ada4b8] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#d6d1dc] after:rounded-full after:h-4 after:w-4 after:transition-transform peer-checked:bg-[#15803d]" />
            </label>
          </div>
        </div>
      </div>

      {/* SECTION 2: NOTIFICATION SOUNDS */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5 space-y-3">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-xs font-semibold text-[#000000]">
              Axes Hub order notification tones
            </h3>
            <p className="text-[11px] text-[#1f1c24]">
              Enable notification chimes for order arrivals, register receipts, and return requests.
            </p>
          </div>

          <button
            type="button"
            onClick={playChaChingSound}
            disabled={isPlayingAudio}
            className="h-8 px-3 rounded-lg border border-[#968da3] bg-[#d6d1dc] text-[#000000] hover:bg-[#bbb4c4] text-xs font-medium flex items-center gap-1.5 shrink-0 transition-colors"
          >
            <Play className={`w-3.5 h-3.5 ${isPlayingAudio ? "text-[#005454]" : "text-[#1f1c24]"}`} strokeWidth={1.5} />
            <span>{isPlayingAudio ? "Playing..." : "Test sound"}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            handleToggle("sounds_installed");
            playChaChingSound();
          }}
          className="text-xs font-medium text-[#000000] hover:underline block"
        >
          {prefs.sounds_installed ? "Reinstall notification tones" : "Install notification tones"}
        </button>
      </div>

      {/* SECTION 3: ACCOUNT NOTIFICATIONS */}
      <div className="space-y-2.5">
        <h2 className="text-sm font-semibold text-[#000000] px-1">Account notifications</h2>

        <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] divide-y divide-[#a59cb0] overflow-hidden">
          {/* Security updates */}
          <div className="flex items-center justify-between p-4">
            <div className="space-y-0.5">
              <h3 className="text-xs font-medium text-[#000000]">Security updates</h3>
            <p className="text-[11px] text-[#1f1c24]">
                Alerts on login from new devices and administrative changes
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={prefs.security_updates_enabled}
                onChange={() => handleToggle("security_updates_enabled")}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-[#ada4b8] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#d6d1dc] after:rounded-full after:h-4 after:w-4 after:transition-transform peer-checked:bg-[#15803d]" />
            </label>
          </div>

          {/* Multi-factor authentication */}
          <div className="flex items-center justify-between p-4">
            <div className="space-y-0.5">
              <h3 className="text-xs font-medium text-[#000000]">Multi-factor authentication</h3>
            <p className="text-[11px] text-[#1f1c24]">
                Verification requests and two-step authentication alerts
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={prefs.mfa_notifications_enabled}
                onChange={() => handleToggle("mfa_notifications_enabled")}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-[#ada4b8] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#d6d1dc] after:rounded-full after:h-4 after:w-4 after:transition-transform peer-checked:bg-[#15803d]" />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
