import assert from 'assert';
import { PulseService, PulseDailyStore, PulseEvent } from '../service';

function createMockClient() {
  const events: PulseEvent[] = [];
  const dailyStores: PulseDailyStore[] = [];
  const touches: any[] = [];

  return {
    from: (table: string) => {
      let currentFilter: Record<string, any> = {};
      let gteFilter: Record<string, any> = {};
      let updatePayload: Record<string, any> | null = null;

      const getTable = (): any[] => {
        if (table === 'pulse_events') return events;
        if (table === 'pulse_daily_store') return dailyStores;
        if (table === 'pulse_attribution_touches') return touches;
        return [];
      };

      const chain: any = {
        select: (cols = '*') => chain,
        eq: (col: string, val: any) => {
          currentFilter[col] = val;
          return chain;
        },
        gte: (col: string, val: any) => {
          gteFilter[col] = val;
          return chain;
        },
        order: () => chain,
        insert: (records: any | any[]) => {
          const recs = Array.isArray(records) ? records : [records];
          const target = getTable();
          const inserted: any[] = [];
          for (const rec of recs) {
            const row = {
              id: rec.id || `mock-${Math.random().toString(36).substring(2, 9)}`,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
              ...rec,
            };
            target.push(row);
            inserted.push(row);
          }
          return {
            select: () => ({
              single: async () => ({ data: inserted[0], error: null }),
            }),
            single: async () => ({ data: inserted[0], error: null }),
            then: (resolve: (v: any) => void) => resolve({ data: inserted, error: null }),
          };
        },
        update: (payload: any) => {
          updatePayload = payload;
          return chain;
        },
        single: async () => {
          const rows = getTable().filter((row) =>
            Object.entries(currentFilter).every(([k, v]) => row[k] === v)
          );
          if (updatePayload && rows[0]) {
            Object.assign(rows[0], updatePayload);
          }
          return { data: rows[0] || null, error: rows[0] ? null : { message: 'Not found' } };
        },
        maybeSingle: async () => {
          const rows = getTable().filter((row) =>
            Object.entries(currentFilter).every(([k, v]) => row[k] === v)
          );
          if (updatePayload && rows[0]) {
            Object.assign(rows[0], updatePayload);
          }
          return { data: rows[0] || null, error: null };
        },
        then: (resolve: (v: any) => void) => {
          let rows = getTable().filter((row) => {
            const matchesEq = Object.entries(currentFilter).every(([k, v]) => row[k] === v);
            const matchesGte = Object.entries(gteFilter).every(([k, v]) => row[k] >= v);
            return matchesEq && matchesGte;
          });

          if (updatePayload) {
            for (const r of rows) {
              Object.assign(r, updatePayload);
            }
          }

          resolve({ data: rows, error: null });
        },
      };

      return chain;
    },
  };
}

async function runTests() {
  console.log('--- Testing Pulse Service (App 22) ---');
  const mockClient = createMockClient() as any;
  const pulse = new PulseService(mockClient);

  const storeA = 'store-uuid-aaa';
  const storeB = 'store-uuid-bbb';

  // Test 1: Event Tracking with Idempotency
  console.log('1. Testing event tracking and idempotency...');
  const ev1 = await pulse.trackEvent({
    storeId: storeA,
    eventName: 'product_view',
    sessionId: 'sess-100',
    idempotencyKey: 'idem-pv-1',
    urlPath: '/products/artisan-vase',
  });
  assert(ev1.success, 'Event 1 tracking failed');

  // Duplicate replay
  const ev2 = await pulse.trackEvent({
    storeId: storeA,
    eventName: 'product_view',
    sessionId: 'sess-100',
    idempotencyKey: 'idem-pv-1',
    urlPath: '/products/artisan-vase',
  });
  assert(ev2.success, 'Duplicate event handling failed');
  assert.strictEqual(ev1.eventId, ev2.eventId, 'Duplicate replay must return existing event ID');
  console.log('✓ Idempotency deduplication verified');

  // Test 2: Financial Metric Reconciliation
  console.log('2. Testing financial math ledger (Gross, Discounts, Refunds, Net, COGS)...');
  const recordRes = await pulse.recordOrderMetrics({
    storeId: storeA,
    grossSalesCents: 10000, // $100.00
    discountsCents: 1000,   // $10.00
    shippingCents: 500,     // $5.00
    taxesCents: 800,        // $8.00
    refundsCents: 2000,     // $20.00
    cogsPercent: 30,        // 30%
  });
  assert(recordRes.success, 'Record order metrics failed: ' + recordRes.error);

  const finSummary = await pulse.getFinancialSummary(storeA, 30);
  assert(finSummary.success, 'Financial summary failed');
  assert.strictEqual(finSummary.summary.grossSalesCents, 10000, 'Gross sales must be 10000 cents');
  assert.strictEqual(finSummary.summary.discountsCents, 1000, 'Discounts must be 1000 cents');
  assert.strictEqual(finSummary.summary.refundsCents, 2000, 'Refunds must be 2000 cents');
  assert.strictEqual(finSummary.summary.netSalesCents, 7000, 'Net sales must be 7000 cents ($70.00)');
  assert.strictEqual(finSummary.summary.estimatedCogsCents, 3000, 'COGS must be 3000 cents ($30.00)');
  assert.strictEqual(finSummary.summary.estimatedProfitCents, 4000, 'Profit must be 4000 cents ($40.00)');
  console.log('✓ Financial integer arithmetic reconciles perfectly ($100 gross - $10 disc - $20 ref = $70 net)');

  // Test 3: Funnel Drop-off Calculation
  console.log('3. Testing canonical conversion funnel...');
  await pulse.trackEvent({ storeId: storeA, eventName: 'product_view', sessionId: 'sess-1' });
  await pulse.trackEvent({ storeId: storeA, eventName: 'product_view', sessionId: 'sess-2' });
  await pulse.trackEvent({ storeId: storeA, eventName: 'add_to_cart', sessionId: 'sess-1' });
  await pulse.trackEvent({ storeId: storeA, eventName: 'checkout_started', sessionId: 'sess-1' });
  await pulse.trackEvent({ storeId: storeA, eventName: 'order_paid', sessionId: 'sess-1' });

  const funnelRes = await pulse.getFunnel(storeA, 30);
  assert(funnelRes.success, 'Funnel calculation failed');
  const pv = funnelRes.funnel.find((f) => f.step === 'Product Views')?.count;
  const atc = funnelRes.funnel.find((f) => f.step === 'Add to Cart')?.count;
  const op = funnelRes.funnel.find((f) => f.step === 'Order Paid')?.count;
  assert(pv && pv >= 2, 'Must record product views');
  assert(atc && atc >= 1, 'Must record add to cart');
  assert(op && op >= 1, 'Must record order paid');
  console.log('✓ Funnel steps computed accurately');

  // Test 4: Attribution Touch Recording
  console.log('4. Testing UTM attribution...');
  const attrRes = await pulse.recordAttribution({
    storeId: storeA,
    orderId: 'order-999',
    sessionId: 'sess-1',
    utmSource: 'newsletter',
    utmMedium: 'email',
    utmCampaign: 'black_friday',
  });
  assert(attrRes.success, 'Attribution recording failed');

  const attrSummary = await pulse.getAttributionSummary(storeA);
  assert(attrSummary.success, 'Attribution summary failed');
  assert(attrSummary.sources.some((s) => s.source === 'newsletter'), 'Must list newsletter source');
  console.log('✓ Attribution touch recorded');

  // Test 5: Tenant Isolation
  console.log('5. Verifying store isolation...');
  const summaryStoreB = await pulse.getFinancialSummary(storeB, 30);
  assert.strictEqual(summaryStoreB.summary.totalOrders, 0, 'Store B must have 0 orders');
  assert.strictEqual(summaryStoreB.summary.grossSalesCents, 0, 'Store B must have 0 gross sales');
  console.log('✓ Multi-tenant isolation verified');

  console.log('\n--- All Pulse tests passed successfully! ---');
}

runTests().catch((e) => {
  console.error('Test error:', e);
  process.exit(1);
});
