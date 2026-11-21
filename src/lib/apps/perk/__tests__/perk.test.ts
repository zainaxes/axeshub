import assert from "assert";
import {
  PerkService,
  LoyaltyAccount,
  PointsLedgerEntry,
  VIPTier,
  RewardDefinition,
  EarningRule,
  Referral,
  RewardRedemption,
} from "../service";

function createMockClient() {
  const accounts: LoyaltyAccount[] = [];
  const ledgerEntries: PointsLedgerEntry[] = [];
  const tiers: VIPTier[] = [
    {
      id: "tier-bronze",
      store_id: "store-perk-test-01",
      name: "Bronze",
      tier_level: 1,
      entry_points_threshold: 0,
      points_multiplier: 1.0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: "tier-gold",
      store_id: "store-perk-test-01",
      name: "Gold VIP",
      tier_level: 2,
      entry_points_threshold: 500,
      points_multiplier: 1.5,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  ];
  const rules: EarningRule[] = [
    {
      id: "rule-spend",
      store_id: "store-perk-test-01",
      name: "Order Spend Points",
      rule_type: "order_spend",
      points_amount: 1, // 1 point per dollar
      min_spend_cents: 0,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: "rule-referral",
      store_id: "store-perk-test-01",
      name: "Referral Bonus",
      rule_type: "referral_reward",
      points_amount: 250,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  ];
  const rewards: RewardDefinition[] = [
    {
      id: "reward-10-off",
      store_id: "store-perk-test-01",
      title: "$10 Voucher",
      points_cost: 200,
      reward_type: "fixed_discount",
      discount_value_cents: 1000,
      discount_percent: 0,
      min_order_cents: 0,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  ];
  const redemptions: RewardRedemption[] = [];
  const referrals: Referral[] = [];

  return {
    from: (table: string) => {
      let currentFilter: any = {};
      let lteFilters: any = {};
      let orderField: string | null = null;
      let orderAscending = true;
      let limitCount: number | null = null;
      let updatePayload: any = null;
      let isHeadCount = false;

      const getTable = (): any[] => {
        if (table === "loyalty_accounts") return accounts;
        if (table === "points_ledger") return ledgerEntries;
        if (table === "vip_tiers") return tiers;
        if (table === "earning_rules") return rules;
        if (table === "reward_definitions") return rewards;
        if (table === "reward_redemptions") return redemptions;
        if (table === "referrals") return referrals;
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
        lte: (col: string, val: any) => {
          lteFilters[col] = val;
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
          for (const [k, v] of Object.entries(lteFilters)) {
            target = target.filter((item: any) => item[k] <= (v as any));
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

async function runPerkTests() {
  console.log("=== RUNNING PERK APP VALIDATION SUITE ===");
  const storeId = "store-perk-test-01";
  const mockClient = createMockClient();
  const service = new PerkService(mockClient as any);

  // 1. Account Initialization and Referral Code Generation
  console.log("\n[Test 1] Account Init & High-Entropy Referral Code...");
  const customerA = "cust-alice-01";
  const accountA = await service.getOrCreateLoyaltyAccount(storeId, customerA);
  assert.ok(accountA.id, "Loyalty account must have an ID");
  assert.strictEqual(accountA.customer_id, customerA);
  assert.strictEqual(accountA.points_balance, 0);
  assert.ok(accountA.referral_code.startsWith("REF-"), "Referral code format REF-XXXX");
  console.log(`✓ Account initialized with referral code: ${accountA.referral_code}`);

  // 2. Awarding Points & Append-Only Ledger with Idempotency
  console.log("\n[Test 2] Points Awarding with Idempotency...");
  const award1 = await service.awardPoints(storeId, {
    customerId: customerA,
    points: 300,
    reason: "order_purchase",
    sourceEvent: "order.paid",
    orderId: "order-101",
    idempotencyKey: "evt-order-101-paid",
  });
  assert.strictEqual(award1.account.points_balance, 300);
  assert.strictEqual(award1.ledgerEntry.balance_after, 300);
  assert.strictEqual(award1.ledgerEntry.points_change, 300);

  // Replay same event with identical idempotencyKey
  const replay = await service.awardPoints(storeId, {
    customerId: customerA,
    points: 300,
    reason: "order_purchase",
    sourceEvent: "order.paid",
    orderId: "order-101",
    idempotencyKey: "evt-order-101-paid",
  });
  assert.strictEqual(replay.account.points_balance, 300, "Replayed event must not duplicate points");
  console.log("✓ Idempotency protected points balance against duplicate event replay");

  // 3. VIP Tier Upgrade on Points Threshold
  console.log("\n[Test 3] Automatic VIP Tier Upgrade...");
  const award2 = await service.awardPoints(storeId, {
    customerId: customerA,
    points: 250, // 300 + 250 = 550 lifetime points -> qualifies for Gold VIP (>= 500 threshold)
    reason: "review_submitted",
    sourceEvent: "review.approved",
    idempotencyKey: "evt-review-501",
  });
  assert.strictEqual(award2.account.points_balance, 550);
  assert.ok(award2.tierUpgradedTo, "Customer should be upgraded to Gold tier");
  assert.strictEqual(award2.tierUpgradedTo?.name, "Gold VIP");
  assert.strictEqual(award2.tierUpgradedTo?.points_multiplier, 1.5);
  console.log(`✓ Upgraded to ${award2.tierUpgradedTo?.name} (1.5x points multiplier)`);

  // 4. Calculate Order Points with VIP Multiplier
  console.log("\n[Test 4] Calculate Order Points with Multiplier...");
  // Order of $100.00 (10000 cents) -> base 100 points * 1.5 multiplier = 150 points
  const pointsToEarn = await service.calculateOrderPoints(storeId, customerA, 10000);
  assert.strictEqual(pointsToEarn, 150, "Order points calculation must apply 1.5x VIP multiplier");
  console.log(`✓ $100 order calculates to ${pointsToEarn} points for Gold member`);

  // 5. Reward Redemption
  console.log("\n[Test 5] Atomic Reward Redemption & Coupon Generation...");
  const redeemRes = await service.redeemReward(storeId, {
    customerId: customerA,
    rewardId: "reward-10-off", // costs 200 points
  });
  assert.strictEqual(redeemRes.remainingPoints, 350, "550 - 200 = 350 points remaining");
  assert.ok(redeemRes.discountCode.startsWith("PERK-"), "Generates PERK coupon code");
  assert.strictEqual(redeemRes.redemption.status, "issued");
  console.log(`✓ Redeemed reward voucher with single-use coupon: ${redeemRes.discountCode}`);

  // Test Insufficient points rejection
  try {
    // Attempt to redeem another 2 rewards (400 points) when remaining is 350
    await service.redeemReward(storeId, {
      customerId: customerA,
      rewardId: "reward-10-off",
    });
    // Second redemption should succeed (350 - 200 = 150)
    await service.redeemReward(storeId, {
      customerId: customerA,
      rewardId: "reward-10-off",
    });
    assert.fail("Should have rejected third redemption due to insufficient points");
  } catch (err: any) {
    assert.match(err.message, /Insufficient points/);
    console.log("✓ Insufficient points redemption prevented: " + err.message);
  }

  // 6. Points Reversal on Refund
  console.log("\n[Test 6] Refund Points Reversal...");
  const reverseRes = await service.reversePoints(storeId, {
    customerId: customerA,
    pointsToReverse: 50,
    orderId: "order-101",
    reason: "refund_reversal",
  });
  assert.strictEqual(reverseRes.account.points_balance, 100, "150 - 50 = 100 points balance");
  assert.strictEqual(reverseRes.ledgerEntry.points_change, -50);
  console.log("✓ Refund points reversed accurately in append-only ledger");

  // 7. Referral System & Fraud Safeguards
  console.log("\n[Test 7] Referrals & Anti-Self-Referral Guard...");
  const customerBob = "cust-bob-02";
  await service.getOrCreateLoyaltyAccount(storeId, customerBob);

  // Attempt self-referral (Alice using Alice's code)
  try {
    await service.registerReferral(storeId, {
      referralCode: accountA.referral_code,
      refereeCustomerId: customerA,
    });
    assert.fail("Should have blocked self-referral");
  } catch (err: any) {
    assert.match(err.message, /Self-referral is prohibited/);
    console.log("✓ Self-referral prevented: " + err.message);
  }

  // Bob registers Alice's referral code
  const referral = await service.registerReferral(storeId, {
    referralCode: accountA.referral_code,
    refereeCustomerId: customerBob,
  });
  assert.strictEqual(referral.status, "pending");
  assert.strictEqual(referral.referrer_customer_id, customerA);
  assert.strictEqual(referral.referee_customer_id, customerBob);

  // Bob completes qualifying first order -> awards Alice 250 points
  const qualification = await service.qualifyReferralOrder(storeId, customerBob, "order-bob-001");
  assert.strictEqual(qualification.rewarded, true);
  assert.strictEqual(qualification.pointsAwarded, 250);

  // Check Alice's balance: was 100 + 250 referral reward = 350
  const aliceUpdated = await service.getOrCreateLoyaltyAccount(storeId, customerA);
  assert.strictEqual(aliceUpdated.points_balance, 350);
  console.log("✓ Referral successfully attributed and rewarded upon qualifying order");

  // 8. Analytics Verification
  console.log("\n[Test 8] Analytics & Liability Ledger...");
  const analytics = await service.getPerkAnalytics(storeId);
  assert.strictEqual(analytics.totalMembersCount, 2, "Alice and Bob");
  assert.strictEqual(analytics.referralsConvertedCount, 1, "1 referral converted");
  assert.strictEqual(analytics.totalRedemptionsCount, 2, "2 successful redemptions");
  console.log("✓ Analytics and liability ledger reporting verified");

  console.log("\n🎉 ALL PERK TESTS PASSED WITH 100% SUCCESS!");
}

runPerkTests().catch((err) => {
  console.error("Perk test failed:", err);
  process.exit(1);
});
