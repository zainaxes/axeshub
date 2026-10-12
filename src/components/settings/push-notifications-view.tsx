"use client";

import React, { useState } from "react";
import Link from "next/link";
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
      alert(
        "To enable mobile notifications on your device:\n1. Open your phone Settings\n2. Navigate to Apps > zedot\n3. Select Notifications and toggle to Allowed."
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
              ? "bg-[#e9e9e0]/80 border-[#d6d6cb] text-[#111111] dark:text-neutral-200 dark:bg-neutral-800/30 dark:border-neutral-700 dark:text-neutral-700"
              : "bg-red-50/80 border-red-200 text-red-800 dark:bg-red-950/30 dark:border-red-800/50 dark:text-red-700"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-neutral-900 dark:text-neutral-100" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* TOP PERMISSION NOTICE CARD (Task 69) */}
      <div className="rounded-2xl border border-sky-200 dark:border-sky-900/50 bg-sky-50/60 dark:bg-sky-950/20 p-4 sm:p-5 space-y-3.5 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="p-1.5 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5">
            <Info className="w-4 h-4" />
          </div>
          <div className="space-y-1">
            <p className="text-xs text-foreground font-medium leading-relaxed">
              To allow notifications from zedot, configure your device or browser notification permissions.
            </p>
            <p className="text-[11px] text-muted-foreground">
              Current system state:{" "}
              <strong className="capitalize text-foreground">{permissionStatus}</strong>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenSettingsOrRequestPermission}
          className="w-full py-2.5 px-4 text-xs font-semibold rounded-xl bg-card border border-border text-foreground hover:bg-muted/80 transition-colors shadow-sm text-center"
        >
          Open settings
        </button>
      </div>

      {/* SECTION 1: MOBILE NOTIFICATIONS (Task 70) */}
      <div className="space-y-2.5">
        <h2 className="text-sm font-semibold text-foreground px-1">Mobile notifications</h2>

        <div className="rounded-2xl border border-border bg-card shadow-sm divide-y divide-border/60 overflow-hidden">
          {/* Critical alerts */}
          <div className="flex items-center justify-between p-4">
            <div className="space-y-0.5 pr-4">
              <h3 className="text-xs font-semibold text-foreground">Critical alerts</h3>
              <p className="text-[11px] text-muted-foreground">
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
              <div className="w-9 h-5 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-border after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-neutral-900 dark:bg-neutral-100"></div>
            </label>
          </div>

          {/* Fulfillments */}
          <div className="flex items-center justify-between p-4">
            <h3 className="text-xs font-semibold text-foreground">Fulfillments</h3>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={prefs.fulfillments_enabled}
                onChange={() => handleToggle("fulfillments_enabled")}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-border after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-neutral-900 dark:bg-neutral-100"></div>
            </label>
          </div>

          {/* New orders */}
          <div className="flex items-center justify-between p-4">
            <h3 className="text-xs font-semibold text-foreground">New orders</h3>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={prefs.new_orders_enabled}
                onChange={() => handleToggle("new_orders_enabled")}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-border after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-neutral-900 dark:bg-neutral-100"></div>
            </label>
          </div>

          {/* Setup tips */}
          <div className="flex items-center justify-between p-4">
            <h3 className="text-xs font-semibold text-foreground">Setup tips</h3>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={prefs.setup_tips_enabled}
                onChange={() => handleToggle("setup_tips_enabled")}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-border after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-neutral-900 dark:bg-neutral-100"></div>
            </label>
          </div>

          {/* Timeline mentions */}
          <div className="flex items-center justify-between p-4">
            <h3 className="text-xs font-semibold text-foreground">Timeline mentions</h3>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={prefs.timeline_mentions_enabled}
                onChange={() => handleToggle("timeline_mentions_enabled")}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-border after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-neutral-900 dark:bg-neutral-100"></div>
            </label>
          </div>
        </div>
      </div>

      {/* SECTION 2: NOTIFICATION SOUNDS (Task 71) */}
      <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-xs font-semibold text-foreground">
              Missing sounds like the zedot Cha-ching?
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Install custom notification tones for order events, receipts, and returns.
            </p>
          </div>

          <button
            type="button"
            onClick={playChaChingSound}
            disabled={isPlayingAudio}
            className="px-3 py-1.5 rounded-lg border border-border text-foreground hover:bg-muted text-xs font-medium flex items-center gap-1.5 shrink-0 transition-colors"
          >
            <Play className={`w-3.5 h-3.5 ${isPlayingAudio ? "text-neutral-700 dark:text-neutral-700 animate-pulse" : ""}`} />
            <span>Test Sound</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            handleToggle("sounds_installed");
            playChaChingSound();
          }}
          className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 dark:text-neutral-700 hover:underline block"
        >
          {prefs.sounds_installed ? "Reinstall zedot sounds" : "Install zedot sounds"}
        </button>
      </div>

      {/* SECTION 3: ACCOUNT NOTIFICATIONS (Task 72) */}
      <div className="space-y-2.5">
        <h2 className="text-sm font-semibold text-foreground px-1">Account notifications</h2>

        <div className="rounded-2xl border border-border bg-card shadow-sm divide-y divide-border/60 overflow-hidden">
          {/* Security updates */}
          <div className="flex items-center justify-between p-4">
            <div className="space-y-0.5">
              <h3 className="text-xs font-semibold text-foreground">Security updates</h3>
              <p className="text-[11px] text-muted-foreground">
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
              <div className="w-9 h-5 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-border after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-neutral-900 dark:bg-neutral-100"></div>
            </label>
          </div>

          {/* Multi-factor authentication */}
          <div className="flex items-center justify-between p-4">
            <div className="space-y-0.5">
              <h3 className="text-xs font-semibold text-foreground">Multi-factor authentication</h3>
              <p className="text-[11px] text-muted-foreground">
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
              <div className="w-9 h-5 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-border after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-neutral-900 dark:bg-neutral-100"></div>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
