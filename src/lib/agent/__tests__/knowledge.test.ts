import assert from "node:assert/strict";
import test from "node:test";
import {
  COMMERCE_ONTOLOGY,
  CommerceKnowledgeEngine,
  KNOWLEDGE_DOCUMENTS,
  KNOWLEDGE_DOMAINS_CATALOG,
  createKnowledgeLookupTool,
  detectStoreBusinessProfile,
  formatKnowledgePromptDigest,
  listKnowledgeDomains,
  type KnowledgeDomainCode,
} from "../knowledge";
import type { AgentToolExecutionContext, StoreBusinessProfile } from "../types";

test("Commerce Ontology covers all 21 business models with all 14 required dimensions", () => {
  const expectedModels = [
    "b2c_ecommerce",
    "d2c_brands",
    "b2b_ecommerce",
    "wholesale",
    "dropshipping",
    "print_on_demand",
    "marketplace",
    "multi_vendor_marketplace",
    "subscription_commerce",
    "recurring_billing",
    "digital_products",
    "downloadable_products",
    "online_services",
    "booking_appointments",
    "rental_commerce",
    "retail_pos",
    "omnichannel",
    "cross_border",
    "pre_orders",
    "custom_made_to_order",
    "hybrid",
  ];

  assert.equal(Object.keys(COMMERCE_ONTOLOGY).length, 21);

  for (const id of expectedModels) {
    const model = COMMERCE_ONTOLOGY[id as keyof typeof COMMERCE_ONTOLOGY];
    assert.ok(model, `Missing model ${id}`);
    assert.ok(model.businessStructure.length > 10);
    assert.ok(model.productStructure.length > 10);
    assert.ok(model.customerRelationships.length > 10);
    assert.ok(model.pricingMethods.length >= 2);
    assert.ok(model.inventoryHandling.length > 10);
    assert.ok(model.orderLifecycle.length >= 3);
    assert.ok(model.paymentMethods.length >= 2);
    assert.ok(model.fulfillmentMethods.length >= 1);
    assert.ok(model.returnsAndRefunds.length > 10);
    assert.ok(model.taxConsiderations.length > 10);
    assert.ok(model.marketingStrategies.length >= 2);
    assert.ok(model.operationalWorkflows.length >= 2);
    assert.ok(model.commonProblems.length >= 2);
    assert.ok(model.businessMetrics.length >= 2);
  }
});

test("Knowledge Domains cover A through W with complete source provenance", () => {
  const domains = listKnowledgeDomains();
  assert.equal(domains.length, 23);

  const expectedCodes = "ABCDEFGHIJKLMNOPQRSTUVW".split("") as KnowledgeDomainCode[];
  for (const code of expectedCodes) {
    assert.ok(KNOWLEDGE_DOMAINS_CATALOG[code], `Missing domain ${code}`);
    const docs = KNOWLEDGE_DOCUMENTS.filter((d) => d.domainCode === code);
    assert.ok(docs.length >= 1, `No knowledge document for domain ${code}`);
    for (const doc of docs) {
      assert.ok(doc.origin.length > 5, `Missing origin for ${doc.id}`);
      assert.match(doc.updatedAt, /^\d{4}-\d{2}-\d{2}$/);
      assert.ok(["official_platform", "industry_standard", "payment_provider_docs", "regulatory_guidance"].includes(doc.reliability));
      assert.ok(doc.version.length >= 3);
      assert.ok(doc.verifiedFacts.length >= 2);
      assert.ok(doc.recommendedWorkflows.length >= 1);
    }
  }
});

test("Hybrid retrieval ranks domain docs, separates facts/jurisdictions/assumptions, and isolates tenant verifiedExamples", () => {
  const engine = new CommerceKnowledgeEngine();

  engine.registerVerifiedExample({
    id: "ex-store-a",
    storeId: "store-a",
    domainCode: "S",
    goal: "Configure EU VAT DDP checkout",
    verifiedSteps: ["Create EU market", "Enable DDP duties collection"],
    outcomeSummary: "EU market enabled with EUR currency",
    recordedAt: "2026-04-01T00:00:00Z",
  });
  engine.registerVerifiedExample({
    id: "ex-store-b",
    storeId: "store-b",
    domainCode: "S",
    goal: "Confidential store B tax config",
    verifiedSteps: ["Secret Store B step"],
    outcomeSummary: "Store B private result",
    recordedAt: "2026-04-01T00:00:00Z",
  });

  const storeAProfile: StoreBusinessProfile = {
    storeId: "store-a",
    storeName: "Alpha Global",
    storeSlug: "alpha-global",
    businessModels: ["b2c_ecommerce", "cross_border"],
    enabledFeatures: ["markets_multi_currency"],
    primaryCurrency: "USD",
    jurisdictions: ["EU", "US"],
    updatedAt: new Date().toISOString(),
  };

  const res = engine.retrieve({
    query: "EU VAT cross-border DDP landed cost duties",
    storeProfile: storeAProfile,
    topK: 3,
  });

  assert.ok(res.documents.length >= 1);
  assert.equal(res.documents[0].domainCode, "S");
  assert.ok(res.documents[0].verifiedFacts.length > 0);
  assert.ok(res.documents[0].jurisdictionRequirements.length > 0);
  assert.equal(res.distinctions.storeContextApplied, true);

  // Tenant isolation check: store-a receives ONLY store-a verified examples, never store-b
  assert.equal(res.verifiedExamples.length, 1);
  assert.equal(res.verifiedExamples[0].storeId, "store-a");
  assert.ok(!JSON.stringify(res).includes("Secret Store B step"));

  // Missing store profile populates explicit assumption notice
  const noProfileRes = engine.retrieve({
    query: "B2B net terms credit limit",
    topK: 2,
  });
  assert.equal(noProfileRes.distinctions.storeContextApplied, false);
  assert.ok(noProfileRes.distinctions.assumptions.length >= 1);

  const digest = formatKnowledgePromptDigest(res);
  assert.ok(digest.includes("COMMERCE DOMAIN KNOWLEDGE"));
  assert.ok(digest.includes("Jurisdiction Notes:"));
});

test("detectStoreBusinessProfile accurately classifies B2B, POS, Omnichannel, Cross-Border, Digital, Custom & Hybrid stores", async () => {
  const mockTables: Record<string, { data?: any[]; count?: number }> = {
    stores: {
      data: [{ id: "store-hybrid", name: "OmniCraft", slug: "omnicraft", currency: "EUR", theme_config: {} }],
    },
    inventory_locations: {
      data: [{ id: "loc-1", is_active: true }, { id: "loc-2", is_active: true }],
      count: 2,
    },
    markets: {
      data: [{ id: "m-1", currency: "EUR", countries: ["DE", "FR"] }],
      count: 1,
    },
    b2b_companies: { data: [], count: 3 },
    pos_devices: { data: [], count: 2 },
    discounts: { data: [], count: 4 },
    store_payment_gateways: { data: [{ id: "pg-1", provider: "stripe", is_enabled: true }], count: 1 },
    loyalty_accounts: { data: [], count: 5 },
    products: {
      data: [
        { id: "p-1", is_digital: true, custom_options: [], tags: ["download"] },
        { id: "p-2", is_digital: false, custom_options: [{ name: "Engraving" }], tags: ["pre-order"] },
      ],
      count: 2,
    },
  };

  const mockClient = {
    from(table: string) {
      const state = {
        select() { return this; },
        eq() { return this; },
        limit() { return this; },
        async maybeSingle() {
          const entry = mockTables[table];
          return { data: entry?.data?.[0] || null, error: null };
        },
        then(resolve: (val: any) => void) {
          const entry = mockTables[table] || { data: [], count: 0 };
          resolve({ data: entry.data || [], count: entry.count ?? (entry.data?.length || 0), error: null });
        },
      };
      return state;
    },
  };

  const profile = await detectStoreBusinessProfile({ client: mockClient, storeId: "store-hybrid" });
  assert.equal(profile.primaryCurrency, "EUR");
  assert.ok(profile.businessModels.includes("b2b_ecommerce"));
  assert.ok(profile.businessModels.includes("retail_pos"));
  assert.ok(profile.businessModels.includes("omnichannel"));
  assert.ok(profile.businessModels.includes("cross_border"));
  assert.ok(profile.businessModels.includes("digital_products"));
  assert.ok(profile.businessModels.includes("custom_made_to_order"));
  assert.ok(profile.businessModels.includes("pre_orders"));
  assert.ok(profile.businessModels.includes("hybrid"));
  assert.deepEqual(profile.jurisdictions, ["DE", "FR"]);
  assert.ok(profile.enabledFeatures.includes("loyalty_program"));
});

test("knowledge_lookup tool returns verified structured data with provenance", async () => {
  const tool = createKnowledgeLookupTool();
  const ctx: AgentToolExecutionContext = {
    runId: "run-1",
    actor: {
      storeId: "store-1",
      storeName: "Demo",
      storeSlug: "demo",
      userId: "user-1",
      userEmail: "owner@example.com",
      isSuperAdmin: false,
    },
    mode: "auto",
    client: {},
    signal: new AbortController().signal,
    workingMemory: {
      storeProfile: {
        storeId: "store-1",
        storeName: "Demo",
        storeSlug: "demo",
        businessModels: ["retail_pos", "omnichannel"],
        enabledFeatures: ["pos_retail"],
        primaryCurrency: "USD",
        jurisdictions: ["US"],
        updatedAt: new Date().toISOString(),
      },
    },
  };

  const res = await tool.handler({ query: "POS shift cash drawer reconciliation", domainCode: "W" }, ctx);
  assert.equal(res.success, true);
  assert.ok(res.data);
  const payload = res.data as any;
  assert.ok(payload.documents.length >= 1);
  assert.equal(payload.documents[0].domainCode, "W");
});
