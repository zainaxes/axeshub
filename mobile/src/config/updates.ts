import * as Updates from "expo-updates";
import { ENV } from "@/config/env";
import type { MobileRemoteConfig } from "@/api/types";

export async function fetchRemoteMobileConfig(signal?: AbortSignal): Promise<MobileRemoteConfig | null> {
  try {
    const res = await fetch(`${ENV.apiUrl}/api/mobile/config`, {
      cache: "no-store",
      signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as MobileRemoteConfig;
  } catch {
    return null;
  }
}

export function isUpdateAvailableFromConfig(
  cfg: MobileRemoteConfig | null,
  currentVersionCode = ENV.androidVersionCode
): { hasNewerApk: boolean; isMandatory: boolean } {
  if (!cfg) return { hasNewerApk: false, isMandatory: false };
  const hasNewerApk = cfg.latestVersionCode > currentVersionCode;
  const belowMin = cfg.minSupportedVersionCode > currentVersionCode;
  return {
    hasNewerApk,
    isMandatory: belowMin || (cfg.forceUpdate && hasNewerApk),
  };
}

export async function checkAndApplyOtaUpdate(): Promise<{
  status: "updated" | "up_to_date" | "unavailable" | "error";
  message: string;
}> {
  if (__DEV__ || !Updates.isEnabled) {
    return {
      status: "unavailable",
      message:
        "Instant OTA bundle checks activate automatically when configured with an EAS Updates project ID. Cloudflare APK version checks remain active.",
    };
  }
  try {
    const check = await Updates.checkForUpdateAsync();
    if (!check.isAvailable) {
      return { status: "up_to_date", message: "App bundle is already up to date." };
    }
    await Updates.fetchUpdateAsync();
    await Updates.reloadAsync();
    return { status: "updated", message: "Update downloaded and applied." };
  } catch (err: any) {
    return {
      status: "error",
      message: err?.message || "Failed checking for over-the-air updates.",
    };
  }
}
