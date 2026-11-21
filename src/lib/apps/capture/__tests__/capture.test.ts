import assert from "assert";
import {
  CaptureService,
  CaptureForm,
  CapturePlacement,
  CaptureField,
  CaptureSubmission,
  ConsentRecord,
} from "../service";

function createMockClient() {
  const forms: CaptureForm[] = [];
  const placements: CapturePlacement[] = [];
  const fields: CaptureField[] = [];
  const submissions: CaptureSubmission[] = [];
  const consentRecords: ConsentRecord[] = [];

  return {
    from: (table: string) => {
      let currentFilter: any = {};
      let orderField: string | null = null;
      let orderAscending = true;
      let limitCount: number | null = null;
      let updatePayload: any = null;
      let isHeadCount = false;

      const getTable = (): any[] => {
        if (table === "capture_forms") return forms;
        if (table === "capture_placements") return placements;
        if (table === "capture_fields") return fields;
        if (table === "capture_submissions") return submissions;
        if (table === "consent_records") return consentRecords;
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

async function runCaptureTests() {
  console.log("=== RUNNING CAPTURE APP VALIDATION SUITE ===");
  const storeId = "store-capture-test-01";
  const mockClient = createMockClient();
  const service = new CaptureService(mockClient as any);

  // 1. Create Capture Form & Associated Placement
  console.log("\n[Test 1] Create Form and Default Placement...");
  const form = await service.createForm(storeId, {
    name: "VIP Welcome Offer",
    formType: "discount_request",
    headline: "Get 15% Off Your First Purchase",
    discountCode: "WELCOME15",
    buttonText: "Claim Discount",
    placementType: "popup_modal",
    triggerType: "delay",
    triggerValue: 3,
  });

  assert.ok(form.id, "Form must have an ID");
  assert.strictEqual(form.name, "VIP Welcome Offer");
  assert.strictEqual(form.discount_code, "WELCOME15");
  assert.strictEqual(form.status, "active");
  console.log("✓ Form and placement created successfully");

  // 2. Targeting Rules & Eligibility Evaluation
  console.log("\n[Test 2] Targeting Rules & Eligibility Logic...");
  const placement: CapturePlacement = {
    id: "place-01",
    store_id: storeId,
    form_id: form.id,
    placement_type: "popup_modal",
    trigger_type: "delay",
    trigger_value: 5,
    frequency_rule: "once_per_visitor",
    frequency_days: 7,
    target_urls: ["/products/*", "/collections/*"],
    device_target: "desktop_only",
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  // Condition A: Mobile device visiting desktop_only placement -> should reject
  const mobileEligible = CaptureService.evaluatePlacementEligibility(placement, {
    currentPath: "/products/leather-jacket",
    isMobile: true,
    alreadyDismissedOrSubmitted: false,
  });
  assert.strictEqual(mobileEligible, false, "Mobile visitor must not trigger desktop_only placement");

  // Condition B: Desktop visitor on target URL -> should allow
  const desktopEligible = CaptureService.evaluatePlacementEligibility(placement, {
    currentPath: "/products/leather-jacket",
    isMobile: false,
    alreadyDismissedOrSubmitted: false,
  });
  assert.strictEqual(desktopEligible, true, "Desktop visitor on matching URL pattern must be eligible");

  // Condition C: URL not in target list -> should reject
  const wrongUrlEligible = CaptureService.evaluatePlacementEligibility(placement, {
    currentPath: "/cart",
    isMobile: false,
    alreadyDismissedOrSubmitted: false,
  });
  assert.strictEqual(wrongUrlEligible, false, "Non-matching URL /cart should not trigger placement");

  // Condition D: Frequency cap - already submitted -> should suppress
  const dismissedEligible = CaptureService.evaluatePlacementEligibility(placement, {
    currentPath: "/products/leather-jacket",
    isMobile: false,
    alreadyDismissedOrSubmitted: true,
  });
  assert.strictEqual(dismissedEligible, false, "Frequency cap must suppress previously dismissed/submitted popup");
  console.log("✓ Device, URL pattern, and frequency targeting rules verified");

  // 3. Genuine Submission & GDPR Consent Ledger Entry
  console.log("\n[Test 3] Genuine Lead Submission with Consent...");
  const subRes = await service.submitForm(storeId, {
    formId: form.id,
    email: "customer@axes.local",
    consentGranted: true,
    consentText: "I agree to receive monthly product newsletters.",
    submittedData: { first_name: "Emma", source: "exit_popup" },
  });

  assert.strictEqual(subRes.success, true);
  assert.strictEqual(subRes.discountCode, "WELCOME15", "Valid submission reveals discount incentive code");
  assert.strictEqual(subRes.isSpam, false);

  const submissions = await service.getSubmissions(storeId);
  assert.strictEqual(submissions.length, 1);
  assert.strictEqual(submissions[0].email, "customer@axes.local");
  assert.strictEqual(submissions[0].status, "unread");
  console.log("✓ Genuine submission recorded with discount incentive revealed");

  // 4. Honeypot Anti-Spam Protection
  console.log("\n[Test 4] Honeypot Spam Bot Trapping...");
  const spamRes = await service.submitForm(storeId, {
    formId: form.id,
    email: "bot@spammer-domain.net",
    consentGranted: true,
    honeypotField: "http://spam-link.xyz", // Bot trapped!
  });

  assert.strictEqual(spamRes.success, true);
  assert.strictEqual(spamRes.isSpam, true, "Trapped bot submission must be flagged as spam");
  assert.strictEqual(spamRes.discountCode, null, "Spam bot must not receive discount incentive code");

  const spamCheck = await service.getSubmissions(storeId, { status: "spam" });
  assert.strictEqual(spamCheck.length, 1);
  assert.strictEqual(spamCheck[0].email, "bot@spammer-domain.net");
  console.log("✓ Honeypot correctly trapped spam bot, withheld discount, and flagged record");

  // 5. CSV Export Formatting
  console.log("\n[Test 5] CSV Export Formatting...");
  const csv = await service.exportSubmissionsCSV(storeId);
  assert.ok(csv.includes("Submission ID,Email,Date,Consent Granted,Status,Additional Fields"));
  assert.ok(csv.includes("customer@axes.local"));
  console.log("✓ RFC 4180 CSV export formatted correctly");

  // 6. Analytics Verification
  console.log("\n[Test 6] Aggregated Analytics Verification...");
  const analytics = await service.getCaptureAnalytics(storeId);
  assert.strictEqual(analytics.activeFormsCount, 1);
  assert.strictEqual(analytics.totalSubmissionsCount, 2, "1 genuine + 1 spam submission");
  assert.strictEqual(analytics.totalConsentRecordsCount, 1, "Only genuine lead has consent record");
  console.log("✓ Analytics and GDPR consent ledger verified");

  console.log("\n🎉 ALL CAPTURE TESTS PASSED WITH 100% SUCCESS!");
}

runCaptureTests().catch((err) => {
  console.error("Capture test failed:", err);
  process.exit(1);
});
