import assert from "assert";
import crypto from "crypto";
import { PurseService, GiftCard, StoreCreditAccount, CreditLedgerEntry } from "../service";

function createMockClient() {
  const giftCards: GiftCard[] = [];
  const creditAccounts: StoreCreditAccount[] = [];
  const ledgerEntries: CreditLedgerEntry[] = [];

  return {
    from: (table: string) => {
      let currentFilter: any = {};
      let updatePayload: any = null;

      const getTable = (): any[] => {
        if (table === "gift_cards") return giftCards;
        if (table === "store_credit_accounts") return creditAccounts;
        if (table === "credit_ledger") return ledgerEntries;
        return [];
      };

      const chain: any = {
        select: (columns = "*") => {
          return chain;
        },
        eq: (col: string, val: any) => {
          currentFilter[col] = val;
          return chain;
        },
        order: (col: string, opts?: { ascending?: boolean }) => {
          return chain;
        },
        limit: (n: number) => {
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
          return { data: target[0] || null, error: null };
        },
        single: async () => {
          let target = getTable();
          for (const [k, v] of Object.entries(currentFilter)) {
            target = target.filter((item: any) => item[k] === v);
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

async function runPurseTests() {
  console.log("=== RUNNING PURSE APP VALIDATION SUITE ===");
  const storeId = "store-purse-test-01";
  const mockClient = createMockClient();
  const service = new PurseService(mockClient as any);

  // 1. Issue Gift Card with High-Entropy Code and SHA-256 Hashing at Rest
  console.log("\n[Test 1] Issue Gift Card with Secure Hashing...");
  const issueRes = await service.issueGiftCard(storeId, {
    amountCents: 10000, // $100.00
    currency: "USD",
    recipientEmail: "shopper@axes.local",
    message: "Happy Birthday!",
  });

  assert.ok(issueRes.giftCard, "Gift card record should be created");
  assert.ok(issueRes.plaintextCode, "Plaintext code should be returned upon issuance");
  assert.strictEqual(issueRes.plaintextCode.length, 19, "Formatted gift card code length matches XXXX-XXXX-XXXX-XXXX");
  assert.strictEqual(issueRes.giftCard.initial_balance_cents, 10000);
  assert.strictEqual(issueRes.giftCard.current_balance_cents, 10000);
  assert.strictEqual(issueRes.giftCard.status, "active");

  // Verify hash matches
  const expectedHash = crypto.createHash("sha256").update(issueRes.plaintextCode.replace(/[\s-]/g, "").toUpperCase()).digest("hex");
  assert.strictEqual(issueRes.giftCard.code_hash, expectedHash, "Code must be hashed with SHA-256 at rest");
  console.log("✓ Gift card generated with high-entropy SHA-256 hash");

  // 2. Lookup Gift Card by Plaintext Code
  console.log("\n[Test 2] Plaintext Code Balance Lookup...");
  const balanceCheckResult = await service.checkGiftCardBalance(storeId, issueRes.plaintextCode);
  assert.strictEqual(balanceCheckResult.isValid, true, "Gift card should be valid");
  assert.strictEqual(balanceCheckResult.currentBalanceCents, 10000);
  assert.strictEqual(balanceCheckResult.currency, "USD");
  assert.strictEqual(balanceCheckResult.status, "active");
  console.log("✓ Plaintext code balance lookup successful");

  // 3. Partial Redemption Across Multiple Orders
  console.log("\n[Test 3] Partial Redemption Across Orders...");
  // Order 1: Redeem $40.00
  const redeem1 = await service.redeemGiftCard(storeId, {
    rawCode: issueRes.plaintextCode,
    amountCents: 4000,
    currency: "USD",
    orderId: "order-101",
  });
  assert.strictEqual(redeem1.redeemedCents, 4000);
  assert.strictEqual(redeem1.remainingBalanceCents, 6000);

  // Order 2: Redeem $35.00
  const redeem2 = await service.redeemGiftCard(storeId, {
    rawCode: issueRes.plaintextCode,
    amountCents: 3500,
    currency: "USD",
    orderId: "order-102",
  });
  assert.strictEqual(redeem2.redeemedCents, 3500);
  assert.strictEqual(redeem2.remainingBalanceCents, 2500);
  console.log("✓ Multi-order partial redemptions tracked accurately ($100 -> $60 -> $25)");

  // 4. Currency Mismatch Protection
  console.log("\n[Test 4] Currency Mismatch Rejection...");
  try {
    await service.redeemGiftCard(storeId, {
      rawCode: issueRes.plaintextCode,
      amountCents: 1000,
      currency: "EUR", // Card is USD
      orderId: "order-104",
    });
    assert.fail("Should have rejected currency mismatch");
  } catch (err: any) {
    assert.match(err.message, /Currency mismatch/);
    console.log("✓ Currency mismatch rejected: " + err.message);
  }

  // 5. Complete Exhaustion (Depletion)
  console.log("\n[Test 5] Depleting Remaining Balance...");
  const redeemFinal = await service.redeemGiftCard(storeId, {
    rawCode: issueRes.plaintextCode,
    amountCents: 2500,
    currency: "USD",
    orderId: "order-105",
  });
  assert.strictEqual(redeemFinal.remainingBalanceCents, 0);
  assert.strictEqual(redeemFinal.redeemedCents, 2500);

  // Verify depleted card rejection on subsequent attempt
  try {
    await service.redeemGiftCard(storeId, {
      rawCode: issueRes.plaintextCode,
      amountCents: 100,
      currency: "USD",
      orderId: "order-106",
    });
    assert.fail("Should have rejected redemption against depleted card");
  } catch (err: any) {
    assert.match(err.message, /depleted/);
    console.log("✓ Depleted card redemption blocked: " + err.message);
  }

  // 6. Store Credit Accounts & Adjustments
  console.log("\n[Test 6] Store Credit Accounts & Adjustments...");
  const customerId = "cust-12345";
  const creditIssue = await service.adjustStoreCredit(storeId, {
    customerId,
    amountCents: 5000, // $50.00 credit
    currency: "USD",
    reason: "refund_to_credit",
    note: "Return item refund converted to store credit",
  });
  assert.strictEqual(creditIssue.newBalanceCents, 5000);

  const balanceCheck = await service.getCustomerCredit(storeId, customerId, "USD");
  assert.strictEqual(balanceCheck, 5000);

  // Redeem store credit
  const creditRedeem = await service.adjustStoreCredit(storeId, {
    customerId,
    amountCents: -2000, // Deduct $20.00
    currency: "USD",
    reason: "redemption",
    note: "Applied at checkout for order-201",
    orderId: "order-201",
  });
  assert.strictEqual(creditRedeem.newBalanceCents, 3000);

  // Store credit overdraw guard
  try {
    await service.adjustStoreCredit(storeId, {
      customerId,
      amountCents: -5000, // Remaining is 3000, attempting to deduct 5000
      currency: "USD",
      reason: "redemption",
      note: "Attempted overdraw",
    });
    assert.fail("Should have rejected store credit overdraw");
  } catch (err: any) {
    assert.match(err.message, /Insufficient store credit/);
    console.log("✓ Store credit overdraw prevented: " + err.message);
  }

  // 7. Immutable Ledger Reconciliation
  console.log("\n[Test 7] Immutable Ledger Reconciliation...");
  const ledger = await service.getLedger(storeId);
  assert.ok(ledger.length >= 5, "All gift card and credit operations must log to credit_ledger");

  // Total redemptions calculation
  const analytics = await service.getPurseAnalytics(storeId);
  assert.strictEqual(analytics.storeCreditLiabilityCents, 3000, "Store credit liability matches current customer balance");
  assert.strictEqual(analytics.giftCardLiabilityCents, 0, "Depleted gift card has 0 outstanding liability");
  assert.strictEqual(analytics.totalLifetimeRedeemedCents, 12000, "Total lifetime redeemed = $40 + $35 + $25 (gift card) + $20 (credit) = $120.00 (12000 cents)");
  console.log("✓ Ledger balances and monetary liabilities reconcile perfectly");

  console.log("\n🎉 ALL PURSE TESTS PASSED WITH 100% SUCCESS!");
}

runPurseTests().catch((err) => {
  console.error("Purse test failed:", err);
  process.exit(1);
});
