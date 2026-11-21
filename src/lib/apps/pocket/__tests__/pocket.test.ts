import assert from "assert";
import { PocketService } from "../service";

function createMockClient() {
  const configs: any[] = [];
  const events: any[] = [];
  const stores: any[] = [
    {
      id: "store-test-pocket-1",
      name: "Axes Artisan Goods",
      logo_url: "https://example.com/logo.png",
    },
  ];

  return {
    from: (table: string) => {
      let currentFilter: any = {};
      let isHeadCount = false;

      const chain: any = {
        select: (columns = "*", options?: any) => {
          if (options?.head && options?.count === "exact") {
            isHeadCount = true;
          }
          return chain;
        },
        eq: (col: string, val: any) => {
          currentFilter[col] = val;
          return chain;
        },
        maybeSingle: async () => {
          let target = getTable();
          for (const [k, v] of Object.entries(currentFilter)) {
            target = target.filter((item) => item[k] === v);
          }
          return { data: target[0] || null, error: null };
        },
        single: async () => {
          let target = getTable();
          for (const [k, v] of Object.entries(currentFilter)) {
            target = target.filter((item) => item[k] === v);
          }
          if (target.length === 0) {
            return { data: null, error: new Error("Record not found") };
          }
          return { data: target[0], error: null };
        },
        insert: (data: any) => {
          const rows = Array.isArray(data) ? data : [data];
          const target = getTable();
          const createdRows = rows.map((r) => ({
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            ...r,
          }));
          target.push(...createdRows);

          return {
            select: () => ({
              single: async () => ({ data: createdRows[0], error: null }),
            }),
            then: (resolve: any) => resolve({ data: createdRows, error: null }),
          };
        },
        upsert: (data: any) => {
          const target = getTable();
          const existingIndex = target.findIndex((x) => x.store_id === data.store_id);

          if (existingIndex >= 0) {
            target[existingIndex] = {
              ...target[existingIndex],
              ...data,
              updated_at: new Date().toISOString(),
            };
            return {
              select: () => ({
                single: async () => ({ data: target[existingIndex], error: null }),
              }),
            };
          } else {
            const newRow = {
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
              ...data,
            };
            target.push(newRow);
            return {
              select: () => ({
                single: async () => ({ data: newRow, error: null }),
              }),
            };
          }
        },
        then: (resolve: any) => {
          let target = [...getTable()];
          for (const [k, v] of Object.entries(currentFilter)) {
            target = target.filter((item) => item[k] === v);
          }
          if (isHeadCount) {
            resolve({ count: target.length, error: null });
          } else {
            resolve({ data: target, error: null });
          }
        },
      };

      function getTable(): any[] {
        if (table === "store_pwa_configs") return configs;
        if (table === "pwa_install_events") return events;
        if (table === "stores") return stores;
        return [];
      }

      return chain;
    },
  } as any;
}

async function runTests() {
  console.log("1. Setting up Pocket Service Test Fixture...");
  const mockClient = createMockClient();
  const service = new PocketService(mockClient);
  const storeId = "store-test-pocket-1";

  console.log("2. Testing PWA Config Initialization & Defaults...");
  const config = await service.getConfig(storeId);
  assert.strictEqual(config.name, "Axes Artisan Goods");
  assert.strictEqual(config.display, "standalone");
  assert.strictEqual(config.cache_version, 1);
  assert(config.icons.length >= 2, "Default icons (192 and 512) must be present");
  console.log("   ✓ PWA default configuration initialized from store metadata.");

  console.log("3. Testing W3C Web App Manifest Generation...");
  const manifest = await service.generateWebManifest(storeId);
  assert.strictEqual(manifest.name, "Axes Artisan Goods");
  assert.strictEqual(manifest.start_url, "/");
  assert.strictEqual(manifest.display, "standalone");
  assert(Array.isArray(manifest.icons) && manifest.icons.length > 0);
  console.log("   ✓ Web App Manifest conforms to W3C specification.");

  console.log("4. Testing Service Worker Script & Strict Security Exclusions...");
  const swScript = await service.generateServiceWorkerScript(storeId);
  assert(swScript.includes('const CACHE_NAME = "axes-pwa-cache-v1";'), "Must include cache version");
  assert(swScript.includes('"/checkout"'), "Checkout must be strictly network-only");
  assert(swScript.includes('"/account"'), "Account portal must be strictly network-only");
  assert(swScript.includes('"/cart"'), "Cart must be strictly network-only");
  assert(swScript.includes('"/api/"'), "APIs must be strictly network-only");
  assert(swScript.includes('caches.delete(key)'), "Must purge stale cache versions on activate");
  console.log("   ✓ Service worker security exclusions and cache purge verified.");

  console.log("5. Testing Cache Version Bumping...");
  const newVersion = await service.bumpCacheVersion(storeId);
  assert.strictEqual(newVersion, 2);

  const updatedConfig = await service.getConfig(storeId);
  assert.strictEqual(updatedConfig.cache_version, 2);

  const updatedSw = await service.generateServiceWorkerScript(storeId);
  assert(updatedSw.includes('const CACHE_NAME = "axes-pwa-cache-v2";'));
  console.log("   ✓ Cache version bumping verified.");

  console.log("6. Testing PWA Install Diagnostics Audit...");
  const audit = await service.runDiagnostics(storeId);
  assert.strictEqual(audit.isInstallable, true, "Store with full icons and name must pass PWA audit");
  assert(audit.checks.length >= 4, "Must contain all standard conformance checks");
  console.log("   ✓ PWA diagnostic audit verified.");

  console.log("ALL POCKET APP TESTS PASSED!");
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
