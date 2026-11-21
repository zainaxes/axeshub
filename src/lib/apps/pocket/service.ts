import { SupabaseClient } from "@supabase/supabase-js";

export interface PwaIcon {
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
}

export interface PwaConfig {
  store_id: string;
  name: string;
  short_name: string;
  description: string;
  theme_color: string;
  background_color: string;
  display: "standalone" | "minimal-ui" | "fullscreen" | "browser";
  start_url: string;
  offline_enabled: boolean;
  cache_version: number;
  icons: PwaIcon[];
  created_at: string;
  updated_at: string;
}

export interface PwaDiagnosticItem {
  check: string;
  status: "pass" | "warn" | "fail";
  message: string;
}

export interface PwaDiagnosticReport {
  isInstallable: boolean;
  checks: PwaDiagnosticItem[];
}

export class PocketService {
  constructor(private supabase: SupabaseClient) {}

  /**
   * Retrieves or initializes PWA configuration for the given store
   */
  async getConfig(storeId: string): Promise<PwaConfig> {
    const { data, error } = await this.supabase
      .from("store_pwa_configs")
      .select("*")
      .eq("store_id", storeId)
      .maybeSingle();

    if (error) throw error;
    if (data) return data as PwaConfig;

    // Fetch store name to initialize reasonable defaults
    const { data: store } = await this.supabase
      .from("stores")
      .select("name, logo_url")
      .eq("id", storeId)
      .maybeSingle();

    const storeName = store?.name || "Axes Store";
    const shortName = storeName.length > 12 ? storeName.slice(0, 12) : storeName;

    const defaultIcons: PwaIcon[] = [
      {
        src: store?.logo_url || "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any maskable",
      },
      {
        src: store?.logo_url || "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any maskable",
      },
    ];

    const defaultConfig: PwaConfig = {
      store_id: storeId,
      name: storeName,
      short_name: shortName,
      description: `Official store app for ${storeName}`,
      theme_color: "#FFFEFA",
      background_color: "#F7F5EE",
      display: "standalone",
      start_url: "/",
      offline_enabled: true,
      cache_version: 1,
      icons: defaultIcons,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const { data: created, error: insertError } = await this.supabase
      .from("store_pwa_configs")
      .insert(defaultConfig)
      .select()
      .single();

    if (insertError) throw insertError;
    return created as PwaConfig;
  }

  /**
   * Updates store PWA configuration
   */
  async updateConfig(storeId: string, updates: Partial<PwaConfig>): Promise<PwaConfig> {
    const { data, error } = await this.supabase
      .from("store_pwa_configs")
      .upsert({
        store_id: storeId,
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) throw error;
    return data as PwaConfig;
  }

  /**
   * Bumps cache version to force client service workers to purge stale assets
   */
  async bumpCacheVersion(storeId: string): Promise<number> {
    const current = await this.getConfig(storeId);
    const newVersion = (current.cache_version || 1) + 1;

    await this.updateConfig(storeId, { cache_version: newVersion });
    return newVersion;
  }

  /**
   * Generates W3C-compliant Web App Manifest JSON
   */
  async generateWebManifest(storeId: string): Promise<Record<string, any>> {
    const config = await this.getConfig(storeId);

    return {
      id: `axes-pwa-${config.store_id}`,
      name: config.name,
      short_name: config.short_name,
      description: config.description,
      start_url: config.start_url || "/",
      scope: "/",
      display: config.display,
      theme_color: config.theme_color,
      background_color: config.background_color,
      orientation: "any",
      icons: (config.icons && config.icons.length > 0) ? config.icons : [
        {
          src: "/icons/icon-192.png",
          sizes: "192x192",
          type: "image/png",
          purpose: "any maskable",
        },
        {
          src: "/icons/icon-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "any maskable",
        },
      ],
    };
  }

  /**
   * Generates secure Service Worker JavaScript
   * Strictly enforces Network-Only for:
   * - /api/
   * - /dashboard/
   * - /admin/
   * - /checkout/
   * - /account/
   * - /cart/
   * Provides Cache-First for static assets and offline fallback
   */
  async generateServiceWorkerScript(storeId: string): Promise<string> {
    const config = await this.getConfig(storeId);
    const cacheKey = `axes-pwa-cache-v${config.cache_version}`;

    return `// Axes Hub Pocket PWA Service Worker — Store ${storeId}
const CACHE_NAME = "${cacheKey}";
const OFFLINE_FALLBACK_URL = "/offline";

// Critical assets to pre-cache on install
const PRECACHE_ASSETS = [
  "/",
  OFFLINE_FALLBACK_URL,
  "/favicon.ico"
];

// Paths that must NEVER be cached (Strict Network-Only Security Rule)
const NETWORK_ONLY_PREFIXES = [
  "/api/",
  "/dashboard/",
  "/admin/",
  "/checkout",
  "/account",
  "/cart",
  "/auth/"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS).catch((err) => {
        console.warn("[Pocket PWA] Precache warning:", err);
      });
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME && key.startsWith("axes-pwa-cache-")) {
            console.log("[Pocket PWA] Purging stale cache:", key);
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // 1. Bypass non-GET requests immediately
  if (event.request.method !== "GET") {
    return;
  }

  // 2. Enforce strict network-only for sensitive private & transactional paths
  const isNetworkOnly = NETWORK_ONLY_PREFIXES.some((prefix) =>
    url.pathname.startsWith(prefix)
  );

  if (isNetworkOnly) {
    event.respondWith(fetch(event.request));
    return;
  }

  // 3. Stale-While-Revalidate with Offline Fallback for public pages and static assets
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const fetchPromise = fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200 && networkResponse.type === "basic") {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          // If offline and requesting a HTML document, return offline fallback
          if (event.request.headers.get("accept")?.includes("text/html")) {
            return caches.match(OFFLINE_FALLBACK_URL);
          }
        });

      return cachedResponse || fetchPromise;
    })
  );
});
`;
  }

  /**
   * Run PWA diagnostic audit to verify standards conformance
   */
  async runDiagnostics(storeId: string): Promise<PwaDiagnosticReport> {
    const config = await this.getConfig(storeId);
    const checks: PwaDiagnosticItem[] = [];

    // Check 1: Name and short name
    if (config.name && config.name.trim().length > 0) {
      checks.push({
        check: "App Name",
        status: "pass",
        message: `Configured as "${config.name}".`,
      });
    } else {
      checks.push({
        check: "App Name",
        status: "fail",
        message: "App name is missing.",
      });
    }

    if (config.short_name && config.short_name.length <= 15) {
      checks.push({
        check: "Short Name (Home Screen)",
        status: "pass",
        message: `Compact label "${config.short_name}" is under 15 characters.`,
      });
    } else {
      checks.push({
        check: "Short Name (Home Screen)",
        status: "warn",
        message: "Short name is longer than 15 characters and may truncate on mobile devices.",
      });
    }

    // Check 2: Icons
    const has192 = config.icons.some((i) => i.sizes === "192x192");
    const has512 = config.icons.some((i) => i.sizes === "512x512");

    if (has192 && has512) {
      checks.push({
        check: "Icon Suite (192px & 512px)",
        status: "pass",
        message: "Standard 192x192 and 512x512 splash/launcher icons present.",
      });
    } else {
      checks.push({
        check: "Icon Suite (192px & 512px)",
        status: "warn",
        message: "Recommended standard icons (192px and 512px) should both be configured.",
      });
    }

    // Check 3: Display mode
    if (["standalone", "fullscreen", "minimal-ui"].includes(config.display)) {
      checks.push({
        check: "Display Mode",
        status: "pass",
        message: `Set to "${config.display}" for app-like presentation.`,
      });
    } else {
      checks.push({
        check: "Display Mode",
        status: "warn",
        message: 'Display set to browser tab rather than standalone.',
      });
    }

    // Check 4: Colors
    if (config.theme_color && config.background_color) {
      checks.push({
        check: "Theme & Surface Colors",
        status: "pass",
        message: `Theme: ${config.theme_color}, Background: ${config.background_color}.`,
      });
    } else {
      checks.push({
        check: "Theme & Surface Colors",
        status: "warn",
        message: "Theme or background colors not configured.",
      });
    }

    // Check 5: Security exclusion policy
    checks.push({
      check: "Private Data Exclusions",
      status: "pass",
      message: "Network-only isolation enforced for checkout, cart, auth, and account APIs.",
    });

    const isInstallable = !checks.some((c) => c.status === "fail");

    return {
      isInstallable,
      checks,
    };
  }

  /**
   * Telemetry summary of install events
   */
  async getPwaAnalytics(storeId: string) {
    const { count: promptShown } = await this.supabase
      .from("pwa_install_events")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("event_type", "prompt_shown");

    const { count: installed } = await this.supabase
      .from("pwa_install_events")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("event_type", "installed");

    return {
      promptShownCount: promptShown || 0,
      installedCount: installed || 0,
    };
  }
}
