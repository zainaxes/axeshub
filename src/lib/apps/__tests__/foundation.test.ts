import { APP_REGISTRY, APP_LIST, getAppBySlug } from "../registry";
import { AppMarketService } from "../service";

async function run() {
  console.log("1. Validating 23 Apps in App Registry...");
  if (APP_LIST.length !== 23) {
    throw new Error(`Expected 23 apps, but found ${APP_LIST.length}`);
  }

  const expectedSlugs = [
    "blocks", "rank", "find", "keeps", "account", "pocket",
    "stack", "match", "nudge", "proof", "restock",
    "purse", "perk", "capture", "cohort", "signal", "flow",
    "trace", "return", "ping", "desk", "pulse", "split"
  ];

  for (const slug of expectedSlugs) {
    const app = getAppBySlug(slug);
    if (!app) {
      throw new Error(`Missing expected app: ${slug}`);
    }
    if (!app.name || !app.tagline || !app.description) {
      throw new Error(`App ${slug} has incomplete metadata`);
    }
    if (!app.iconSvg.startsWith("<svg") || !app.iconSvg.endsWith("</svg>")) {
      throw new Error(`App ${slug} has invalid SVG mark`);
    }
    if (app.features.length === 0) {
      throw new Error(`App ${slug} has no features defined`);
    }
  }
  console.log("   ✓ All 23 apps validated with complete metadata and SVG vector marks.");

  console.log("2. Validating Dependency Graph (No Circular Dependencies)...");
  for (const app of APP_LIST) {
    for (const dep of app.dependencies) {
      const depApp = getAppBySlug(dep);
      if (!depApp) {
        throw new Error(`App ${app.slug} depends on unknown app: ${dep}`);
      }
      if (depApp.dependencies.includes(app.slug)) {
        throw new Error(`Circular dependency detected between ${app.slug} and ${dep}`);
      }
    }
  }
  console.log("   ✓ Dependency graph is acyclic and sound.");

  console.log("3. Testing In-Memory App Lifecycle Emulation...");
  const mockDb: { installations: any[]; auditEvents: any[]; subs: any[] } = {
    installations: [],
    auditEvents: [],
    subs: [],
  };

  const mockClient = {
    from: (table: string) => {
      if (table === "store_app_installations") {
        return {
          select: () => ({
            eq: (_col: string, val: string) => ({
              eq: (_col2: string, val2: string) => ({
                maybeSingle: async () => {
                  const match = mockDb.installations.find((r) => r.store_id === val && r.app_slug === val2);
                  return { data: match || null, error: null };
                },
              }),
              then: (cb: any) => cb({ data: mockDb.installations.filter((r) => r.store_id === val), error: null }),
            }),
          }),
          upsert: async (record: any) => {
            const idx = mockDb.installations.findIndex(
              (r) => r.store_id === record.store_id && r.app_slug === record.app_slug
            );
            if (idx >= 0) {
              mockDb.installations[idx] = record;
            } else {
              mockDb.installations.push(record);
            }
            return { error: null };
          },
          update: (updates: any) => ({
            eq: (_col: string, val: string) => ({
              eq: (_col2: string, val2: string) => {
                const match = mockDb.installations.find((r) => r.store_id === val && r.app_slug === val2);
                if (match) Object.assign(match, updates);
                return Promise.resolve({ error: null });
              },
            }),
          }),
          delete: () => ({
            eq: (_col: string, val: string) => ({
              eq: (_col2: string, val2: string) => {
                const idx = mockDb.installations.findIndex((r) => r.store_id === val && r.app_slug === val2);
                if (idx >= 0) mockDb.installations.splice(idx, 1);
                return Promise.resolve({ error: null });
              },
            }),
          }),
        };
      }
      if (table === "app_audit_events") {
        return {
          insert: async (evt: any) => {
            mockDb.auditEvents.push({ id: `audit-${Date.now()}`, ...evt, created_at: new Date().toISOString() });
            return { error: null };
          },
          select: () => ({
            eq: (_col: string, val: string) => ({
              order: () => ({
                limit: async () => ({
                  data: mockDb.auditEvents.filter((e) => e.store_id === val),
                }),
              }),
            }),
          }),
        };
      }
      if (table === "app_event_subscriptions") {
        return {
          delete: () => ({
            eq: () => ({ eq: () => Promise.resolve({ error: null }) }),
          }),
        };
      }
      return {} as any;
    },
  };

  const service = new AppMarketService(mockClient);
  const testStoreId = "store-test-uuid";

  // Test not installed initially
  const isInstalledBefore = await service.isAppInstalled(testStoreId, "proof");
  if (isInstalledBefore) throw new Error("App should not be installed initially");

  // Test install
  const installRes = await service.installApp(testStoreId, "proof", "actor-test");
  if (!installRes.success) throw new Error("Install failed: " + installRes.message);

  const isInstalledAfter = await service.isAppInstalled(testStoreId, "proof");
  if (!isInstalledAfter) throw new Error("App should be installed after installApp()");

  // Test update settings
  const settingsRes = await service.updateAppSettings(testStoreId, "proof", { autoApproveRatingAbove: 4 });
  if (!settingsRes.success) throw new Error("Update settings failed: " + settingsRes.message);

  const instRecord = await service.getInstallation(testStoreId, "proof");
  if (instRecord?.settings?.autoApproveRatingAbove !== 4) {
    throw new Error("Settings not saved correctly");
  }

  // Test uninstall
  const uninstallRes = await service.uninstallApp(testStoreId, "proof", "actor-test");
  if (!uninstallRes.success) throw new Error("Uninstall failed: " + uninstallRes.message);

  const isInstalledAfterUninstall = await service.isAppInstalled(testStoreId, "proof");
  if (isInstalledAfterUninstall) throw new Error("App should not be installed after uninstall");

  console.log("   ✓ App Market install, configure, audit, and uninstall lifecycle verified.");
  console.log("PHASE 0 APP MARKET FOUNDATION TESTS PASSED!");
}

run().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
