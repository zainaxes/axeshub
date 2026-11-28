export interface RemoteNavItem {
  label: string;
  href: string;
  section: "core" | "channels" | "apps";
  external?: boolean;
}

export interface MobileRemoteConfig {
  appId: string;
  appName: string;
  latestVersionCode: number;
  latestVersionName: string;
  minSupportedVersionCode: number;
  forceUpdate: boolean;
  apkUrl: string;
  releaseNotes: string;
  disabledFeatures: string[];
  customNavItems: RemoteNavItem[];
  announcement: {
    enabled: boolean;
    text: string;
    href?: string;
  };
  maintenanceMode: {
    enabled: boolean;
    message: string;
  };
  updatedAt: string;
  source: "default" | "env" | "cloudflare-r2";
}

const DEFAULT_R2_PUBLIC_URL =
  process.env.NEXT_PUBLIC_R2_PUBLIC_URL || "https://pub-2d74ef5720014a50b17f3a9a5cf2be0a.r2.dev";

export function getDefaultMobileRemoteConfig(): MobileRemoteConfig {
  return {
    appId: "com.zainaxes.axeshub",
    appName: "Axes Hub",
    latestVersionCode: Number(process.env.MOBILE_LATEST_VERSION_CODE || 12),
    latestVersionName: process.env.MOBILE_LATEST_VERSION_NAME || "2.0.0",
    minSupportedVersionCode: Number(process.env.MOBILE_MIN_VERSION_CODE || 1),
    forceUpdate: process.env.MOBILE_FORCE_UPDATE === "true",
    apkUrl:
      process.env.MOBILE_APK_URL || `${DEFAULT_R2_PUBLIC_URL.replace(/\/$/, "")}/updates/axeshub.apk`,
    releaseNotes: process.env.MOBILE_RELEASE_NOTES || "",
    disabledFeatures: (process.env.MOBILE_DISABLED_FEATURES || "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
    customNavItems: parseJsonArray<RemoteNavItem>(process.env.MOBILE_CUSTOM_NAV_ITEMS),
    announcement: {
      enabled: Boolean(process.env.MOBILE_ANNOUNCEMENT),
      text: process.env.MOBILE_ANNOUNCEMENT || "",
      href: process.env.MOBILE_ANNOUNCEMENT_HREF || undefined,
    },
    maintenanceMode: {
      enabled: process.env.MOBILE_MAINTENANCE_ENABLED === "true",
      message: process.env.MOBILE_MAINTENANCE_MESSAGE || "",
    },
    updatedAt: new Date().toISOString(),
    source:
      process.env.MOBILE_DISABLED_FEATURES ||
      process.env.MOBILE_CUSTOM_NAV_ITEMS ||
      process.env.MOBILE_ANNOUNCEMENT ||
      process.env.MOBILE_REMOTE_CONFIG_JSON
        ? "env"
        : "default",
  };
}

function parseJsonArray<T>(raw?: string): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function mergeRemoteConfig(
  base: MobileRemoteConfig,
  override: Partial<MobileRemoteConfig>,
  source: MobileRemoteConfig["source"]
): MobileRemoteConfig {
  return {
    ...base,
    ...override,
    disabledFeatures: Array.isArray(override.disabledFeatures)
      ? override.disabledFeatures.map((s) => String(s).trim().toLowerCase()).filter(Boolean)
      : base.disabledFeatures,
    customNavItems: Array.isArray(override.customNavItems)
      ? override.customNavItems.filter(
          (item) => item && typeof item.label === "string" && typeof item.href === "string"
        )
      : base.customNavItems,
    announcement: override.announcement
      ? { ...base.announcement, ...override.announcement }
      : base.announcement,
    maintenanceMode: override.maintenanceMode
      ? { ...base.maintenanceMode, ...override.maintenanceMode }
      : base.maintenanceMode,
    source,
  };
}

/**
 * Loads dynamic mobile/app configuration.
 * Precedence: defaults -> Cloudflare Worker env vars -> Cloudflare R2 remote JSON override.
 * Allows adding, hiding, or updating modules and OTA notices without rebuilding the APK.
 */
export async function loadMobileRemoteConfig(): Promise<MobileRemoteConfig> {
  let config = getDefaultMobileRemoteConfig();

  if (process.env.MOBILE_REMOTE_CONFIG_JSON) {
    try {
      const parsed = JSON.parse(process.env.MOBILE_REMOTE_CONFIG_JSON);
      if (parsed && typeof parsed === "object") {
        config = mergeRemoteConfig(config, parsed, "env");
      }
    } catch {
      // Ignore malformed env JSON override
    }
  }

  const remoteUrl =
    process.env.MOBILE_REMOTE_CONFIG_URL ||
    `${DEFAULT_R2_PUBLIC_URL.replace(/\/$/, "")}/updates/mobile-config.json`;

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch(remoteUrl, {
      signal: ctrl.signal,
      next: { revalidate: 30 },
    });
    clearTimeout(timer);

    if (res.ok) {
      const json = (await res.json()) as Partial<MobileRemoteConfig>;
      if (json && typeof json === "object") {
        config = mergeRemoteConfig(config, json, "cloudflare-r2");
      }
    }
  } catch {
    // R2 remote config is optional; fall back cleanly to env/defaults
  }

  return config;
}
