import assert from "assert";
import { AccountService } from "../service";
import { AppMarketService } from "../../service";

function createMockClient() {
  const portalSettings: any[] = [];
  const customerAddresses: any[] = [];
  const customerPrivacyRequests: any[] = [];
  const customerProfiles: any[] = [];
  const orders: any[] = [];
  const installations: any[] = [];

  return {
    from: (table: string) => {
      let currentFilter: any = {};
      let orderField: string | null = null;
      let orderAscending = true;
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
        order: (col: string, opts?: { ascending?: boolean }) => {
          orderField = col;
          orderAscending = opts?.ascending !== false;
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
            id: r.id || `mock-id-${Date.now()}-${Math.random().toString(36).substring(7)}`,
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
          let existingIndex = -1;
          if (table === "customer_portal_settings") {
            existingIndex = target.findIndex((x) => x.store_id === data.store_id);
          } else if (table === "store_app_installations") {
            existingIndex = target.findIndex(
              (x) => x.store_id === data.store_id && x.app_slug === data.app_slug
            );
          } else if (data.id) {
            existingIndex = target.findIndex((x) => x.id === data.id);
          }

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
              then: (resolve: any) => resolve({ data: target[existingIndex], error: null }),
            };
          } else {
            const newRow = {
              id: data.id || `mock-id-${Date.now()}`,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
              ...data,
            };
            target.push(newRow);
            return {
              select: () => ({
                single: async () => ({ data: newRow, error: null }),
              }),
              then: (resolve: any) => resolve({ data: newRow, error: null }),
            };
          }
        },
        update: (updates: any) => {
          return {
            eq: (col: string, val: any) => {
              currentFilter[col] = val;
              return {
                eq: (col2: string, val2: any) => {
                  currentFilter[col2] = val2;
                  return {
                    eq: (col3: string, val3: any) => {
                      currentFilter[col3] = val3;
                      return {
                        then: (resolve: any) => {
                          const target = getTable();
                          for (const row of target) {
                            if (row[col] === val && row[col2] === val2 && row[col3] === val3) {
                              Object.assign(row, updates);
                            }
                          }
                          resolve({ error: null });
                        },
                      };
                    },
                    then: (resolve: any) => {
                      const target = getTable();
                      for (const row of target) {
                        if (row[col] === val && row[col2] === val2) {
                          Object.assign(row, updates);
                        }
                      }
                      resolve({ error: null });
                    },
                  };
                },
                then: (resolve: any) => {
                  const target = getTable();
                  for (const row of target) {
                    if (row[col] === val) {
                      Object.assign(row, updates);
                    }
                  }
                  resolve({ error: null });
                },
              };
            },
          };
        },
        delete: () => {
          return {
            eq: (col: string, val: any) => {
              currentFilter[col] = val;
              return {
                eq: (col2: string, val2: any) => {
                  currentFilter[col2] = val2;
                  return {
                    eq: (col3: string, val3: any) => {
                      currentFilter[col3] = val3;
                      return {
                        then: (resolve: any) => {
                          removeRows();
                          resolve({ error: null });
                        },
                      };
                    },
                    then: (resolve: any) => {
                      removeRows();
                      resolve({ error: null });
                    },
                  };
                },
                then: (resolve: any) => {
                  removeRows();
                  resolve({ error: null });
                },
              };
            },
          };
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
        if (table === "customer_portal_settings") return portalSettings;
        if (table === "customer_addresses") return customerAddresses;
        if (table === "customer_privacy_requests") return customerPrivacyRequests;
        if (table === "customer_profiles") return customerProfiles;
        if (table === "orders") return orders;
        if (table === "store_app_installations") return installations;
        return [];
      }

      function removeRows() {
        const target = getTable();
        for (let i = target.length - 1; i >= 0; i--) {
          const row = target[i];
          let match = true;
          for (const [k, v] of Object.entries(currentFilter)) {
            if (row[k] !== v) match = false;
          }
          if (match) target.splice(i, 1);
        }
      }

      return chain;
    },
  } as any;
}

async function runTests() {
  console.log("1. Setting up Account Service Test Fixture...");
  const mockClient = createMockClient();
  const service = new AccountService(mockClient);
  const appMarket = new AppMarketService(mockClient);
  const storeId = "store-test-account-1";

  console.log("2. Testing Portal Settings Default & Upsert...");
  const initialSettings = await service.getSettings(storeId);
  assert.strictEqual(initialSettings.allow_registration, true);

  const updatedSettings = await service.updateSettings(storeId, {
    allow_registration: false,
    require_email_verification: true,
  });
  assert.strictEqual(updatedSettings.allow_registration, false);
  assert.strictEqual(updatedSettings.require_email_verification, true);
  console.log("   ✓ Portal settings CRUD verified.");

  console.log("3. Testing Customer Addresses & Default Switching...");
  const custA = "cust-101";
  const addr1 = await service.addAddress(storeId, custA, {
    label: "Home",
    first_name: "Jane",
    last_name: "Doe",
    address1: "123 Main St",
    city: "San Francisco",
    postal_code: "94105",
    country_code: "US",
    is_default: true,
  });
  assert.strictEqual(addr1.is_default, true);

  // Add 2nd address as default - should unset addr1
  const addr2 = await service.addAddress(storeId, custA, {
    label: "Work",
    first_name: "Jane",
    last_name: "Doe",
    address1: "456 Market St",
    city: "San Francisco",
    postal_code: "94104",
    country_code: "US",
    is_default: true,
  });
  assert.strictEqual(addr2.is_default, true);

  // Check that addr1 is now false
  const addresses = await service.getAddresses(storeId, custA);
  const found1 = addresses.find((a) => a.id === addr1.id);
  const found2 = addresses.find((a) => a.id === addr2.id);
  assert.strictEqual(found1?.is_default, false, "Previous default must be unset");
  assert.strictEqual(found2?.is_default, true, "New address must be default");
  console.log("   ✓ Address default switching logic verified.");

  console.log("4. Testing IDOR Isolation for Addresses & Orders...");
  const custB = "cust-202";
  const bAddresses = await service.getAddresses(storeId, custB);
  assert.strictEqual(bAddresses.length, 0, "Customer B must not see Customer A addresses");

  // Seed order for custA
  await mockClient.from("orders").insert({
    store_id: storeId,
    customer_id: custA,
    order_number: "ORD-9999",
    total_amount: 15000,
  });

  const aOrders = await service.getCustomerOrders(storeId, custA);
  const bOrders = await service.getCustomerOrders(storeId, custB);
  assert.strictEqual(aOrders.length, 1, "Customer A sees their order");
  assert.strictEqual(bOrders.length, 0, "Customer B cannot see Customer A orders");
  console.log("   ✓ IDOR protection verified across customers.");

  console.log("5. Testing Dynamic Portal Navigation with Connected Apps...");
  // With no apps installed
  const initialNav = await service.getPortalNavigation(storeId, appMarket);
  assert.strictEqual(initialNav.length, 3, "Core navigation only (Orders, Addresses, Profile)");

  // Install Keeps app
  await appMarket.installApp(storeId, "keeps", "test-user");

  const integratedNav = await service.getPortalNavigation(storeId, appMarket);
  const keepsLink = integratedNav.find((n) => n.appSlug === "keeps");
  assert(keepsLink, "Keeps app navigation link must be present when installed");
  assert.strictEqual(keepsLink.href, "/account/wishlist");
  console.log("   ✓ Dynamic portal app navigation verified.");

  console.log("6. Testing Privacy Request Workflow...");
  const request = await service.submitPrivacyRequest(storeId, custA, "data_export", "GDPR Article 15");
  assert.strictEqual(request.request_type, "data_export");
  assert.strictEqual(request.status, "pending");

  const pendingRequests = await service.getPrivacyRequests(storeId);
  assert.strictEqual(pendingRequests.length, 1);
  console.log("   ✓ Privacy and data compliance requests verified.");

  console.log("ALL ACCOUNT APP TESTS PASSED!");
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
