import assert from 'assert';
import { SplitService, SplitExperiment, SplitVariant } from '../service';

function createMockClient() {
  const experiments: SplitExperiment[] = [];
  const variants: SplitVariant[] = [];
  const assignments: any[] = [];
  const conversions: any[] = [];

  return {
    from: (table: string) => {
      let currentFilter: Record<string, any> = {};
      let updatePayload: Record<string, any> | null = null;

      const getTable = (): any[] => {
        if (table === 'split_experiments') return experiments;
        if (table === 'split_variants') return variants;
        if (table === 'split_assignments') return assignments;
        if (table === 'split_conversions') return conversions;
        return [];
      };

      const chain: any = {
        select: (cols = '*') => chain,
        eq: (col: string, val: any) => {
          currentFilter[col] = val;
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
          let rows = getTable().filter((row) =>
            Object.entries(currentFilter).every(([k, v]) => row[k] === v)
          );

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
  console.log('--- Testing Split Service (App 23) ---');
  const mockClient = createMockClient() as any;
  const split = new SplitService(mockClient);

  const storeA = 'store-uuid-aaa';
  const storeB = 'store-uuid-bbb';

  // Test 1: Deterministic Hashing
  console.log('1. Testing deterministic visitor hashing...');
  const hash1 = split.hashVisitor('visitor-123', 'exp-456');
  const hash2 = split.hashVisitor('visitor-123', 'exp-456');
  const hashDiff = split.hashVisitor('visitor-789', 'exp-456');

  assert.strictEqual(hash1, hash2, 'Identical visitor and experiment must produce identical hash');
  assert(hash1 >= 0 && hash1 < 100, 'Hash must be in 0..99 range');
  console.log('✓ Stable deterministic hash confirmed:', hash1);

  // Test 2: Experiment Creation with Variants
  console.log('2. Creating experiment with control and variant B...');
  const expRes = await split.createExperiment({
    storeId: storeA,
    name: 'Hero Value Proposition Test',
    hypothesis: 'Direct artisan story increases conversion rate by 20%',
    targetPageType: 'home',
    primaryMetric: 'conversion_rate',
    trafficAllocationPercent: 100,
    variants: [
      { variantKey: 'control', name: 'Original Hero', trafficWeight: 50, payload: { headline: 'Welcome' } },
      { variantKey: 'variant_b', name: 'Artisan Story', trafficWeight: 50, payload: { headline: 'Handcrafted Heritage' } },
    ],
  });

  assert(expRes.success, 'Experiment creation failed: ' + expRes.error);
  assert(expRes.experiment, 'Missing experiment');
  assert.strictEqual(expRes.experiment.status, 'draft', 'Initial status must be draft');
  console.log('✓ Experiment created in draft status');

  const expId = expRes.experiment.id;

  // Test 3: Assignment when draft serves control without enrolling
  console.log('3. Testing draft assignment behavior...');
  const draftAssign = await split.assignVariant({
    storeId: storeA,
    experimentId: expId,
    visitorId: 'vis-1',
  });
  assert(draftAssign.success, 'Draft assignment failed');
  assert.strictEqual(draftAssign.inExperiment, false, 'Draft test must not enroll visitor in experiment');
  console.log('✓ Draft test properly bypasses assignment enrollment');

  // Test 4: Running test assigns stably
  console.log('4. Starting test and verifying stable variant assignment...');
  await split.updateExperimentStatus(storeA, expId, 'running');

  const runAssign1 = await split.assignVariant({
    storeId: storeA,
    experimentId: expId,
    visitorId: 'vis-1',
  });
  assert(runAssign1.success, 'Running assignment failed');
  assert(runAssign1.inExperiment, 'Running test must enroll visitor');
  assert(runAssign1.variant, 'Must return assigned variant');

  // Repeated call for same visitor must return exact same variant (Idempotency)
  const runAssign2 = await split.assignVariant({
    storeId: storeA,
    experimentId: expId,
    visitorId: 'vis-1',
  });
  assert.strictEqual(runAssign1.variant.id, runAssign2.variant?.id, 'Subsequent calls must return identical variant');
  console.log('✓ Stable variant assignment and idempotency verified for visitor vis-1');

  // Test 5: Conversion recording and statistical results
  console.log('5. Recording conversions and evaluating results...');
  const convRes = await split.recordConversion({
    storeId: storeA,
    experimentId: expId,
    visitorId: 'vis-1',
    goalName: 'purchase',
    valueCents: 8500, // $85.00
  });
  assert(convRes.success, 'Conversion recording failed: ' + convRes.error);

  const resultsRes = await split.getExperimentResults(storeA, expId);
  assert(resultsRes.success, 'Results calculation failed');
  assert(resultsRes.results, 'Missing results object');
  assert.strictEqual(resultsRes.results.totalExposures, 1, 'Should have 1 exposure');
  assert.strictEqual(resultsRes.results.totalConversions, 1, 'Should have 1 conversion');
  console.log('✓ Conversion recorded and counted in variant results');

  // Test 6: Multi-tenant store isolation
  console.log('6. Verifying store isolation...');
  const storeBExps = await split.listExperiments(storeB);
  assert.strictEqual(storeBExps.experiments.length, 0, 'Store B must not see Store A experiments');
  console.log('✓ Strict multi-tenant store isolation confirmed');

  console.log('\n--- All Split tests passed successfully! ---');
}

runTests().catch((e) => {
  console.error('Test error:', e);
  process.exit(1);
});
