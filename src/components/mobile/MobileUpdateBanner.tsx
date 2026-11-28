"use client";

import React, { useEffect, useState } from "react";
import { ArrowUpRight, Download, X, AlertTriangle } from "lucide-react";
import type { MobileRemoteConfig } from "@/lib/mobile/remote-config";

const CURRENT_ANDROID_VERSION_CODE = 12;

export function MobileUpdateBanner() {
  const [config, setConfig] = useState<MobileRemoteConfig | null>(null);
  const [isNative, setIsNative] = useState(false);
  const [dismissedUpdate, setDismissedUpdate] = useState(false);
  const [dismissedAnnouncement, setDismissedAnnouncement] = useState(false);

  useEffect(() => {
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    setIsNative(Boolean(cap?.isNativePlatform?.()));

    let active = true;
    fetch("/api/mobile/config")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: MobileRemoteConfig | null) => {
        if (active && data) setConfig(data);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  if (!config) return null;

  const updateAvailable =
    isNative &&
    typeof config.latestVersionCode === "number" &&
    config.latestVersionCode > CURRENT_ANDROID_VERSION_CODE &&
    Boolean(config.apkUrl);

  const mustForceUpdate =
    isNative &&
    typeof config.minSupportedVersionCode === "number" &&
    CURRENT_ANDROID_VERSION_CODE < config.minSupportedVersionCode &&
    Boolean(config.apkUrl);

  if (config.maintenanceMode?.enabled && config.maintenanceMode.message) {
    return (
      <div className="border-b border-[#E5E5E5] bg-[#FAFAFA] px-4 py-2.5 text-xs text-black flex items-center gap-2">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0 stroke-[1.75]" />
        <span>{config.maintenanceMode.message}</span>
      </div>
    );
  }

  if ((mustForceUpdate || (updateAvailable && !dismissedUpdate)) && config.apkUrl) {
    return (
      <div className="border-b border-[#E5E5E5] bg-black text-white px-4 py-2.5 text-xs flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Download className="w-3.5 h-3.5 shrink-0 stroke-[1.75]" />
          <span className="truncate">
            Axes Hub v{config.latestVersionName} available
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={config.apkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="h-7 px-2.5 bg-white text-black font-medium inline-flex items-center gap-1 hover:bg-neutral-200 transition-colors"
          >
            <span>Update</span>
            <ArrowUpRight className="w-3 h-3 stroke-[1.75]" />
          </a>
          {!mustForceUpdate && !config.forceUpdate && (
            <button
              type="button"
              onClick={() => setDismissedUpdate(true)}
              aria-label="Dismiss update notice"
              className="p-1 text-[#A3A3A3] hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5 stroke-[1.75]" />
            </button>
          )}
        </div>
      </div>
    );
  }

  if (config.announcement?.enabled && config.announcement.text && !dismissedAnnouncement) {
    return (
      <div className="border-b border-[#E5E5E5] bg-[#FAFAFA] px-4 py-2 text-xs text-black flex items-center justify-between gap-3">
        <div className="min-w-0 truncate">
          {config.announcement.href ? (
            <a
              href={config.announcement.href}
              className="underline underline-offset-2 hover:text-[#525252]"
            >
              {config.announcement.text}
            </a>
          ) : (
            <span>{config.announcement.text}</span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setDismissedAnnouncement(true)}
          aria-label="Dismiss notice"
          className="p-1 text-[#737373] hover:text-black shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5 stroke-[1.75]" />
        </button>
      </div>
    );
  }

  return null;
}
