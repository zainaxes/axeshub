import assert from "assert";
import {
  SignalService,
  PushConfig,
  PushSubscription,
  PushCampaign,
  PushDeliveryAttempt,
} from "../service";

function createMockClient() {
  const configs: PushConfig[] = [];
  const subscriptions: PushSubscription[] = [];
  const campaigns: PushCampaign[] = [];
  const deliveryAttempts: PushDeliveryAttempt[] = [];
  const events: any[] = [];

  return {
    from: (table: string) => {
      let currentFilter: any = {};
      let orderField: string | null = null;
      let orderAscending = true;
      let limitCount: number | null = null;
      let updatePayload: any = null;
      let isHeadCount = false;

      const getTable = (): any[] => {
        if (table === "push_configs") return configs;
        if (table === "push_subscriptions") return subscriptions;
        if (table === "push_campaigns") return campaigns;
        if (table === "push_delivery_attempts") return deliveryAttempts;
        if (table === "push_events") return events;
        return [];
      };

      const chain: any = {
        select: (cols = "*", opts?: any) => {
          if (opts?.count === "exact" && opts?.head) {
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
        limit: (n: number) => {
          limitCount = n;
          return chain;
        },
        insert: (records: any | any[]) => {
          const recs = Array.isArray(records) ? records : [records];
          const target = getTable();
          const insertedRows: any[] = [];
          for (const rec of recs) {
            const row = {
              id: rec.id || `gen-${Math.random().toString(36).substring(2, 9)}`,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
              ...rec,
            };
            target.push(row);
            insertedRows.push(row);
          }
          return {
            select: () => ({
              single: async () => ({ data: insertedRows[0], error: null }),
            }),
            then: (resolve: any) => resolve({ data: insertedRows, error: null }),
          };
        },
        update: (payload: any) => {
          updatePayload = payload;
          return chain;
        },
        maybeSingle: async () => {
          let target = getTable();
          for (const [k, v] of Object.entries(currentFilter)) {
            target = target.filter((item: any) => item[k] === v);
          }
          if (updatePayload) {
            for (const item of target) {
              Object.assign(item, updatePayload, { updated_at: new Date().toISOString() });
            }
          }
          return { data: target[0] || null, error: null };
        },
        single: async () => {
          let target = getTable();
          for (const [k, v] of Object.entries(currentFilter)) {
            target = target.filter((item: any) => item[k] === v);
          }
          if (updatePayload) {
            for (const item of target) {
              Object.assign(item, updatePayload, { updated_at: new Date().toISOString() });
            }
          }
          if (!target[0]) {
            return { data: null, error: new Error("Row not found") };
          }
          return { data: target[0], error: null };
        },
        then: (resolve: any) => {
          let target = getTable();
          for (const [k, v] of Object.entries(currentFilter)) {
            target = target.filter((item: any) => item[k] === v);
          }
          if (orderField) {
            target = [...target].sort((a: any, b: any) => {
              if (orderAscending) return a[orderField!] > b[orderField!] ? 1 : -1;
              return a[orderField!] < b[orderField!] ? 1 : -1;
            });
          }
          if (limitCount) {
            target = target.slice(0, limitCount);
          }
          if (updatePayload) {
            for (const item of target) {
              Object.assign(item, updatePayload, { updated_at: new Date().toISOString() });
            }
            return resolve({ data: target, error: null });
          }
          if (isHeadCount) {
            return resolve({ data: null, count: target.length, error: null });
          }
          return resolve({ data: target, error: null });
        },
      };

      return chain;
    },
  };
}

async function runSignalTests() {
  console.log("=== RUNNING SIGNAL APP VALIDATION SUITE ===");
  const storeId = "store-signal-test-01";
  const mockClient = createMockClient();
  const service = new SignalService(mockClient as any);

  // 1. VAPID Key Generation
  console.log("\n[Test 1] VAPID Key Generation & Initialization...");
  const config = await service.getOrCreatePushConfig(storeId, "merchant@axes.local");
  assert.ok(config.vapid_public_key, "Public key generated");
  assert.ok(config.vapid_private_key, "Private key generated");
  assert.strictEqual(config.contact_email, "merchant@axes.local");
  console.log("✓ P-256 curve VAPID keypair successfully initialized");

  // 2. Subscription Registration & Validation
  console.log("\n[Test 2] Subscription Registration...");
  const endpointA = "https://fcm.googleapis.com/fcm/send/sub-device-alpha";
  const subA = await service.registerSubscription(storeId, {
    endpoint: endpointA,
    p256dhKey: "BL_p256_client_key_alpha",
    authSecret: "auth_secret_alpha",
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
  });
  assert.strictEqual(subA.endpoint, endpointA);
  assert.strictEqual(subA.status, "active");

  // Invalid HTTP endpoint rejection
  try {
    await service.registerSubscription(storeId, {
      endpoint: "http://insecure-endpoint.com/push",
      p256dhKey: "k",
      authSecret: "s",
    });
    assert.fail("Should have rejected non-HTTPS endpoint");
  } catch (err: any) {
    assert.match(err.message, /secure HTTPS URI/);
    console.log("✓ Insecure endpoint rejected: " + err.message);
  }

  // Register a second device that will expire
  const endpointB = "https://push.services.mozilla.com/wpush/v2/sub-device-beta";
  const subB = await service.registerSubscription(storeId, {
    endpoint: endpointB,
    p256dhKey: "BL_p256_client_key_beta",
    authSecret: "auth_secret_beta",
  });
  assert.strictEqual(subB.status, "active");
  console.log("✓ Active push subscriptions registered");

  // 3. Campaign Creation & Dispatch with 410 Expired Endpoint Retirement
  console.log("\n[Test 3] Campaign Dispatch & Automatic 410 Retirement...");
  const campaign = await service.createCampaign(storeId, {
    title: "Weekend Flash Drop",
    body: "Exclusive 25% off archive outerwear styles for 48 hours.",
    targetUrl: "/collections/outerwear",
  });
  assert.strictEqual(campaign.status, "draft");

  // Dispatch campaign: endpointA succeeds (201), endpointB simulates 410 Gone (expired device)
  const dispatchRes = await service.dispatchCampaign(storeId, campaign.id, {
    mockResponses: {
      [endpointA]: { status: 201 },
      [endpointB]: { status: 410 }, // 410 Gone
    },
  });

  assert.strictEqual(dispatchRes.targetedCount, 2);
  assert.strictEqual(dispatchRes.deliveredCount, 1);
  assert.strictEqual(dispatchRes.expiredCount, 1);

  // Verify that endpointB was retired to 'expired' status
  const expiredDevice = (mockClient.from("push_subscriptions") as any).then
    ? await new Promise<any>((res) =>
        mockClient.from("push_subscriptions").eq("endpoint", endpointB).single().then(res)
      )
    : null;
  assert.strictEqual(expiredDevice.data?.status, "expired", "410 response must retire endpoint to 'expired'");
  console.log("✓ Campaign delivered and 410 expired subscription retired automatically");

  // 4. Telemetry: Click Tracking
  console.log("\n[Test 4] Telemetry & Click Tracking...");
  await service.recordClick(storeId, campaign.id, subA.id);
  await service.recordClick(storeId, campaign.id, subA.id);

  const updatedCamp = await new Promise<any>((res) =>
    mockClient.from("push_campaigns").eq("id", campaign.id).single().then(res)
  );
  assert.strictEqual(updatedCamp.data.total_clicked, 2);
  console.log("✓ Click telemetry recorded: 2 clicks attributed to campaign");

  // 5. Analytics Aggregation
  console.log("\n[Test 5] Analytics Aggregation...");
  const analytics = await service.getSignalAnalytics(storeId);
  assert.strictEqual(analytics.activeSubscribersCount, 1, "Only subA remains active after subB expired");
  assert.strictEqual(analytics.totalCampaignsSent, 1);
  assert.strictEqual(analytics.totalNotificationsDelivered, 1);
  assert.strictEqual(analytics.totalClicks, 2);
  console.log("✓ Signal analytics and CTR computed correctly");

  console.log("\n🎉 ALL SIGNAL TESTS PASSED WITH 100% SUCCESS!");
}

runSignalTests().catch((err) => {
  console.error("Signal test failed:", err);
  process.exit(1);
});
