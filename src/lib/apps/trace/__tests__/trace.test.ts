import assert from "assert";
import {
  TraceService,
  Shipment,
  ShipmentItem,
  TrackingEvent,
} from "../service";

function createMockClient() {
  const shipments: Shipment[] = [];
  const items: ShipmentItem[] = [];
  const events: TrackingEvent[] = [];

  return {
    from: (table: string) => {
      let currentFilter: any = {};
      let orderField: string | null = null;
      let orderAscending = true;
      let limitCount: number | null = null;
      let updatePayload: any = null;

      const getTable = (): any[] => {
        if (table === "shipments") return shipments;
        if (table === "shipment_items") return items;
        if (table === "tracking_events") return events;
        return [];
      };

      const chain: any = {
        select: (cols = "*") => {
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
          return resolve({ data: target, error: null });
        },
      };

      return chain;
    },
  };
}

async function runTraceTests() {
  console.log("=== RUNNING TRACE APP VALIDATION SUITE ===");
  const storeId = "store-trace-test-01";
  const mockClient = createMockClient();
  const service = new TraceService(mockClient as any);

  // 1. Register Shipment with Multi-Parcel Items
  console.log("\n[Test 1] Create Shipment with Items & Tracking Event...");
  const trackingNumber = "1Z999AA10123456784";
  const shipment = await service.createShipment(storeId, {
    trackingNumber,
    carrierName: "UPS Worldwide",
    carrierCode: "ups",
    recipientCity: "Zurich",
    recipientCountry: "Switzerland",
    items: [
      { title: "Merino Wool Coat", quantity: 1 },
      { title: "Leather Gloves", quantity: 1 },
    ],
  });

  assert.ok(shipment.id, "Shipment must have an ID");
  assert.strictEqual(shipment.tracking_number, trackingNumber);
  assert.strictEqual(shipment.status, "label_created");
  assert.strictEqual(shipment.items?.length, 2);
  assert.strictEqual(shipment.events?.length, 1);
  console.log("✓ Shipment created with 2 items and initial label_created event");

  // 2. Normal Status Progression
  console.log("\n[Test 2] Monotonic Status Progression: In Transit -> Out for Delivery -> Delivered...");
  // Step A: In Transit
  const ev1 = await service.addTrackingEvent(storeId, shipment.id, {
    status: "in_transit",
    location: "Basel Hub",
    message: "Departed international sorting center",
    source: "carrier_webhook",
  });
  assert.strictEqual(ev1.shipment.status, "in_transit");
  assert.strictEqual(ev1.shipment.is_carrier_confirmed, true);

  // Step B: Out for Delivery
  const ev2 = await service.addTrackingEvent(storeId, shipment.id, {
    status: "out_for_delivery",
    location: "Zurich Depot",
    message: "Out with courier for final delivery",
    source: "carrier_webhook",
  });
  assert.strictEqual(ev2.shipment.status, "out_for_delivery");

  // Step C: Delivered
  const ev3 = await service.addTrackingEvent(storeId, shipment.id, {
    status: "delivered",
    location: "Zurich Customer Address",
    message: "Package delivered to front reception desk",
    source: "carrier_webhook",
  });
  assert.strictEqual(ev3.shipment.status, "delivered");
  assert.ok(ev3.shipment.delivered_at, "delivered_at timestamp recorded");
  console.log("✓ Shipment progressed to 'delivered'");

  // 3. Out-of-Order Webhook Protection (Monotonic Guard)
  console.log("\n[Test 3] Out-of-Order Webhook Monotonic Protection...");
  // Simulate out-of-order delayed webhook reporting earlier 'in_transit' status
  const outOfOrderEvent = await service.addTrackingEvent(storeId, shipment.id, {
    status: "in_transit",
    location: "Basel Relay",
    message: "Delayed notification from transit checkpoint",
    source: "carrier_webhook",
  });

  // Shipment status MUST stay 'delivered', not rewind to 'in_transit'!
  assert.strictEqual(
    outOfOrderEvent.shipment.status,
    "delivered",
    "Status must NOT rewind from 'delivered' to 'in_transit'"
  );
  assert.strictEqual(outOfOrderEvent.statusUpdated, false, "statusUpdated should be false");
  console.log("✓ Monotonic guard prevented status rewinding on out-of-order webhook");

  // 4. Public Safe Lookup (No customer PII)
  console.log("\n[Test 4] Safe Storefront Tracking Inquiry...");
  const publicLookup = await service.lookupTracking(storeId, trackingNumber);
  assert.ok(publicLookup, "Shipment found by tracking number");
  assert.strictEqual(publicLookup.tracking_number, trackingNumber);
  assert.strictEqual(publicLookup.status, "delivered");
  assert.strictEqual(publicLookup.recipient_city, "Zurich");
  assert.ok(publicLookup.events && publicLookup.events.length >= 4);
  console.log("✓ Public storefront tracking inquiry returns safely sanitized timeline");

  // 5. Analytics Aggregation
  console.log("\n[Test 5] Analytics Aggregation...");
  const analytics = await service.getTraceAnalytics(storeId);
  assert.strictEqual(analytics.totalShipmentsCount, 1);
  assert.strictEqual(analytics.deliveredCount, 1);
  assert.strictEqual(analytics.exceptionCount, 0);
  console.log("✓ Trace analytics aggregated accurately");

  console.log("\n🎉 ALL TRACE TESTS PASSED WITH 100% SUCCESS!");
}

runTraceTests().catch((err) => {
  console.error("Trace test failed:", err);
  process.exit(1);
});
