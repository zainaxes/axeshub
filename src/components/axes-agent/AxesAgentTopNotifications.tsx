"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Terminal, X } from "lucide-react";
import {
  DEFAULT_AXES_AGENT_SETTINGS,
  type AxesAgentNotification,
  type AxesAgentSettings,
} from "@/lib/axes-agent/types";

function playCompletionChime() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === "suspended") ctx.resume();

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(659.25, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(987.77, ctx.currentTime + 0.14);

    gain.gain.setValueAtTime(0.16, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Ignore audio errors
  }
}

export function AxesAgentTopNotifications() {
  const [settings, setSettings] = useState<AxesAgentSettings>(
    DEFAULT_AXES_AGENT_SETTINGS
  );
  const [notifications, setNotifications] = useState<AxesAgentNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [popupToast, setPopupToast] = useState<{
    title: string;
    message: string;
    conversationId?: string | null;
  } | null>(null);

  const loadNotifications = useCallback(async () => {
    try {
      const [sRes, nRes] = await Promise.all([
        fetch("/api/axes-agent/settings"),
        fetch("/api/axes-agent/notifications"),
      ]);
      const sData = await sRes.json();
      if (sData.success && sData.settings) {
        setSettings(sData.settings);
      }
      const nData = await nRes.json();
      if (nData.success) {
        setNotifications(nData.notifications || []);
        setUnreadCount(Number(nData.unreadCount || 0));
      }
    } catch {
      // Non-fatal
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/axes-agent/settings").then((r) => r.json()),
      fetch("/api/axes-agent/notifications").then((r) => r.json()),
    ])
      .then(([sData, nData]) => {
        if (!active) return;
        if (sData.success && sData.settings) {
          setSettings(sData.settings);
        }
        if (nData.success) {
          setNotifications(nData.notifications || []);
          setUnreadCount(Number(nData.unreadCount || 0));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onSettingsUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<AxesAgentSettings>).detail;
      if (detail) setSettings(detail);
    };

    const onBackgroundComplete = (ev: Event) => {
      const detail = (ev as CustomEvent<{
        conversationId?: string;
        title: string;
        message: string;
      }>).detail;
      if (!detail) return;

      void loadNotifications();

      const displayMode = settings.notificationDisplay || "popup_and_badge";
      if (displayMode === "off") return;

      if (settings.notificationSoundEnabled) {
        playCompletionChime();
      }

      if (displayMode === "popup_and_badge" || displayMode === "popup_only") {
        setPopupToast({
          title: detail.title,
          message: detail.message,
          conversationId: detail.conversationId,
        });
        setTimeout(() => {
          setPopupToast((curr) => (curr?.message === detail.message ? null : curr));
        }, 6500);
      }
    };

    window.addEventListener("axes-agent:settings-updated", onSettingsUpdated);
    window.addEventListener("axes-agent:background-complete", onBackgroundComplete);
    return () => {
      window.removeEventListener("axes-agent:settings-updated", onSettingsUpdated);
      window.removeEventListener("axes-agent:background-complete", onBackgroundComplete);
    };
  }, [loadNotifications, settings.notificationDisplay, settings.notificationSoundEnabled]);

  const handleMarkAllRead = async () => {
    await fetch("/api/axes-agent/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    setUnreadCount(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const showBadge =
    settings.notificationDisplay === "popup_and_badge" ||
    settings.notificationDisplay === "badge_only";

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setDropdownOpen((o) => !o)}
        aria-label="Notifications"
        className="relative w-8 h-8 rounded-lg bg-[#1b1e22] hover:bg-[#1d1a22] border border-white/10 flex items-center justify-center text-[#c8c2cf] hover:text-[#e1dde7] transition-colors cursor-pointer"
      >
        <Bell className="w-4 h-4 stroke-[1.5]" />
        {showBadge && unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#c8c2cf] text-[#000000] text-[10px] font-bold flex items-center justify-center tabular-nums">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {dropdownOpen && (
        <div className="absolute right-0 mt-2 w-80 rounded-xl border border-black/15 bg-[#d6d1dc] text-[#000000] shadow-2xl z-50 overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-black/10 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <Terminal className="w-3.5 h-3.5" />
              <span>Axes Agent</span>
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="text-[11px] text-[#1f1c24] hover:text-[#000000] inline-flex items-center gap-1 cursor-pointer"
                >
                  <CheckCheck className="w-3 h-3" />
                  Mark read
                </button>
              )}
              <Link
                href="/dashboard/settings/notifications"
                onClick={() => setDropdownOpen(false)}
                className="text-[11px] text-[#1e3f20] hover:underline"
              >
                Store alerts
              </Link>
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-black/10">
            {notifications.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#3d3745]">
                No alerts.
              </div>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    window.dispatchEvent(
                      new CustomEvent("axes-agent:open", {
                        detail: { conversationId: n.conversationId },
                      })
                    );
                  }}
                  className={`w-full text-left px-3.5 py-2.5 hover:bg-[#bbb4c4] transition-colors cursor-pointer ${
                    !n.isRead ? "bg-[#c8c2cf]/25" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#000000] truncate">
                      {n.title}
                    </span>
                    {!n.isRead && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#1e3f20] shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-[#1f1c24] line-clamp-2 mt-0.5">
                    {n.message}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {popupToast && (
        <div className="fixed top-16 right-4 z-50 max-w-sm rounded-xl border border-white/15 bg-[#000000] text-[#e1dde7] p-3.5 shadow-2xl">
          <div className="flex items-start justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                const cid = popupToast.conversationId;
                setPopupToast(null);
                window.dispatchEvent(
                  new CustomEvent("axes-agent:open", { detail: { conversationId: cid } })
                );
              }}
              className="text-left flex-1 cursor-pointer"
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#c8c2cf]">
                <Terminal className="w-3.5 h-3.5" />
                <span>{popupToast.title}</span>
              </div>
              <p className="text-xs text-[#e1dde7]/85 mt-1 line-clamp-2">
                {popupToast.message}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setPopupToast(null)}
              className="text-[#3d3745] hover:text-[#e1dde7] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
