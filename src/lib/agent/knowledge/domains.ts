import type { CommerceBusinessModelId } from "./ontology";

export type KnowledgeDomainCode =
  | "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I" | "J" | "K" | "L"
  | "M" | "N" | "O" | "P" | "Q" | "R" | "S" | "T" | "U" | "V" | "W";

export type KnowledgeReliability =
  | "official_platform"
  | "industry_standard"
  | "payment_provider_docs"
  | "regulatory_guidance";

export interface KnowledgeDocument {
  id: string;
  domainCode: KnowledgeDomainCode;
  domainName: string;
  version: string;
  title: string;
  origin: string;
  originUrl?: string;
  updatedAt: string;
  reliability: KnowledgeReliability;
  applicableModels: Array<CommerceBusinessModelId | "all">;
  jurisdictions: string[];
  verifiedFacts: string[];
  jurisdictionNotes: string[];
  recommendedWorkflows: string[];
  keywords: string[];
}

export const KNOWLEDGE_DOMAINS_CATALOG: Record<KnowledgeDomainCode, string> = {
  A: "Commerce fundamentals",
  B: "Product management",
  C: "Catalog and merchandising",
  D: "Inventory and warehousing",
  E: "Order management",
  F: "Payment operations",
  G: "Fulfillment and shipping",
  H: "Returns and refunds",
  I: "Customer relationship management",
  J: "Marketing and advertising",
  K: "Search engine optimization",
  L: "Conversion optimization",
  M: "Store design and merchandising",
  N: "Pricing and promotions",
  O: "Analytics and reporting",
  P: "Customer support",
  Q: "Finance and bookkeeping workflows",
  R: "B2B and wholesale operations",
  S: "International commerce",
  T: "Subscription management",
  U: "Digital commerce",
  V: "Marketplace operations",
  W: "Retail and POS operations",
};

export const KNOWLEDGE_DOCUMENTS: KnowledgeDocument[] = [
  {
    id: "know_A_fundamentals_v1",
    domainCode: "A",
    domainName: KNOWLEDGE_DOMAINS_CATALOG.A,
    version: "1.0.0",
    title: "Multi-Tenant Store Ledger, Atomic Checkout & Contribution Margin",
    origin: "AxesHub Commerce Architecture & Unit Economics Standard",
    updatedAt: "2026-03-01",
    reliability: "official_platform",
    applicableModels: ["all"],
    jurisdictions: ["GLOBAL"],
    verifiedFacts: [
      "Every store operation MUST scope queries and mutations strictly by store_id; customer PII, orders, and credentials never cross store boundaries.",
      "Atomic checkout engines compute subtotal, validated discounts, shipping, and tax server-side rather than trusting client-submitted totals.",
      "True contribution margin = Net Revenue - COGS - Payment Processing Fees - Shipping Subsidy - Discount Cost - Ad Spend.",
    ],
    jurisdictionNotes: [
      "Local consumer protection laws govern mandatory display of taxes-inclusive vs taxes-exclusive pricing (EU/UK/PK typically display VAT/GST inclusive or clearly broken out at checkout).",
    ],
    recommendedWorkflows: [
      "Verify store profile, currency, and active tax/shipping configuration before creating bulk discounts or editing pricing.",
      "Inspect existing order/inventory constraints prior to bulk status changes.",
    ],
    keywords: ["fundamentals", "unit economics", "margin", "checkout", "store", "tenant"],
  },
  {
    id: "know_B_product_mgmt_v1",
    domainCode: "B",
    domainName: KNOWLEDGE_DOMAINS_CATALOG.B,
    version: "1.0.0",
    title: "Product Lifecycle, Variants, SKUs, Barcodes & COGS Modeling",
    origin: "GS1 / Schema.org Product Standard & AxesHub Catalog Model",
    originUrl: "https://schema.org/Product",
    updatedAt: "2026-03-01",
    reliability: "industry_standard",
    applicableModels: ["all"],
    jurisdictions: ["GLOBAL"],
    verifiedFacts: [
      "Every sellable variation (size, color, material) should carry a unique SKU for unambiguous inventory, fulfillment, and COGS tracking.",
      "Compare-at price must be strictly greater than sale price to represent an authentic markdown; false reference pricing violates consumer law in the US (FTC), UK (CMA), and EU.",
      "Storing cost-per-item (COGS) on products/variants enables accurate gross-profit reporting.",
    ],
    jurisdictionNotes: [
      "FTC Guides Against Deceptive Pricing (US) & EU Omnibus Directive require prior-price transparency when advertising compare-at markdowns.",
    ],
    recommendedWorkflows: [
      "Audit products missing SKU, price, category, images, or COGS before running ad campaigns.",
      "Use draft/archived status rather than hard-deleting products linked to historical orders.",
    ],
    keywords: ["product", "sku", "variant", "cogs", "barcode", "gtin", "compare_at_price"],
  },
  {
    id: "know_C_merchandising_v1",
    domainCode: "C",
    domainName: KNOWLEDGE_DOMAINS_CATALOG.C,
    version: "1.0.0",
    title: "Collections, Faceted Navigation, Bundles & Cross-Sell Architecture",
    origin: "Baymard Institute Ecommerce UX Guidelines",
    updatedAt: "2026-03-01",
    reliability: "industry_standard",
    applicableModels: ["b2c_ecommerce", "d2c_brands", "omnichannel", "marketplace"],
    jurisdictions: ["GLOBAL"],
    verifiedFacts: [
      "Grouping items into curated manual or automated rule collections reduces zero-result searches and lifts category browse conversion.",
      "Product bundles raise Average Order Value when component stock is checked dynamically against the lowest-available component SKU.",
    ],
    jurisdictionNotes: [],
    recommendedWorkflows: [
      "Pair hero collections with clean top-level navigation menu links and related-product upsells.",
    ],
    keywords: ["collection", "bundle", "upsell", "cross-sell", "navigation", "merchandising"],
  },
  {
    id: "know_D_inventory_v1",
    domainCode: "D",
    domainName: KNOWLEDGE_DOMAINS_CATALOG.D,
    version: "1.0.0",
    title: "Multi-Location Inventory States, Safety Stock & Stockout Prevention",
    origin: "AxesHub Inventory Parity Engine Spec (Migration 020 / 029)",
    updatedAt: "2026-03-01",
    reliability: "official_platform",
    applicableModels: ["b2c_ecommerce", "d2c_brands", "wholesale", "retail_pos", "omnichannel", "pre_orders"],
    jurisdictions: ["GLOBAL"],
    verifiedFacts: [
      "Inventory is tracked cleanly via On Hand = Available + Committed + Reserved/Damaged across named `inventory_locations`.",
      "Atomic row-level stock deduction during checkout prevents overselling under concurrent traffic.",
      "Re-order Point = (Average Daily Units Sold × Supplier Lead Time Days) + Safety Buffer.",
    ],
    jurisdictionNotes: [],
    recommendedWorkflows: [
      "Run low-stock and dead-stock velocity checks weekly; initiate `inventory_transfers` between high-surplus and stockout branches before marking items unavailable.",
    ],
    keywords: ["inventory", "stock", "warehouse", "transfer", "safety stock", "oversell", "location"],
  },
  {
    id: "know_E_orders_v1",
    domainCode: "E",
    domainName: KNOWLEDGE_DOMAINS_CATALOG.E,
    version: "1.0.0",
    title: "Order State Machine, Draft Orders, Split Fulfillments & Timeline Integrity",
    origin: "AxesHub Checkout & Order Outbox Architecture (Migration 027 / 029)",
    updatedAt: "2026-03-01",
    reliability: "official_platform",
    applicableModels: ["all"],
    jurisdictions: ["GLOBAL"],
    verifiedFacts: [
      "Financial status (`pending`, `authorized`, `paid`, `partially_refunded`, `refunded`, `voided`) and fulfillment status (`unfulfilled`, `partial`, `fulfilled`, `restocked`) are independent axes on an order.",
      "Draft orders allow merchant-created phone/B2B quotes that lock inventory only once converted or explicitly reserved.",
      "Every state transition should record an immutable timeline/audit event and dispatch downstream domain events.",
    ],
    jurisdictionNotes: [
      "Orders paid via COD remain financially pending until courier cash remittance reconciles.",
    ],
    recommendedWorkflows: [
      "Verify payment settlement status before dispatching high-ticket orders; require high-risk approval checkpoints prior to order cancellation or refunds.",
    ],
    keywords: ["order", "fulfillment", "draft order", "cancel", "timeline", "cod", "state machine"],
  },
  {
    id: "know_F_payments_v1",
    domainCode: "F",
    domainName: KNOWLEDGE_DOMAINS_CATALOG.F,
    version: "1.0.0",
    title: "Payment Authorization, Capture, PCI Boundaries & Fraud Screening",
    origin: "PCI Security Standards Council & Payment Gateway Integration Standards",
    originUrl: "https://www.pcisecuritystandards.org/",
    updatedAt: "2026-03-01",
    reliability: "payment_provider_docs",
    applicableModels: ["all"],
    jurisdictions: ["GLOBAL"],
    verifiedFacts: [
      "Raw PAN/CVV cardholder data must NEVER be logged, stored in `stores`, or inspected by AI agents; only tokenized payment references and gateway statuses belong in store ledgers.",
      "Card authorizations typically expire after 7 days (standard network window) — delayed pre-orders must capture upfront deposits or re-authorize.",
      "3D Secure / SCA is mandatory for most EEA/UK online card transactions under PSD2.",
    ],
    jurisdictionNotes: [
      "EEA/UK: PSD2 Strong Customer Authentication applies to customer-initiated card payments.",
      "PK/MENA/SEA: COD fraud mitigation (OTP confirmation, high-RTO blocklists) sharply reduces courier return losses.",
    ],
    recommendedWorkflows: [
      "Validate active store payment gateways and manual payment instructions before advising buyers or troubleshooting checkout failures.",
    ],
    keywords: ["payment", "pci", "gateway", "authorize", "capture", "cod", "3ds", "fraud"],
  },
  {
    id: "know_G_fulfillment_v1",
    domainCode: "G",
    domainName: KNOWLEDGE_DOMAINS_CATALOG.G,
    version: "1.0.0",
    title: "Shipping Zones, Rate Structures, Carrier Tracking & SLA Exceptions",
    origin: "Carrier & Fulfillment Operations Best Practices",
    updatedAt: "2026-03-01",
    reliability: "industry_standard",
    applicableModels: ["b2c_ecommerce", "d2c_brands", "b2b_ecommerce", "omnichannel", "cross_border"],
    jurisdictions: ["GLOBAL"],
    verifiedFacts: [
      "Free-shipping thresholds positioned ~15–25% above current AOV reliably lift basket size while covering carrier cost.",
      "Dimensional weight (`(L × W × H) / divisor`) governs parcel carrier billing when box volume exceeds actual scale weight.",
    ],
    jurisdictionNotes: [],
    recommendedWorkflows: [
      "Attach valid tracking number + carrier code when marking fulfillments shipped so customer portal & notification templates populate live tracking.",
    ],
    keywords: ["shipping", "zone", "rate", "carrier", "tracking", "fulfillment", "dimensional weight"],
  },
  {
    id: "know_H_returns_v1",
    domainCode: "H",
    domainName: KNOWLEDGE_DOMAINS_CATALOG.H,
    version: "1.0.0",
    title: "RMA Workflows, Restocking Logic & Refund Guardrails",
    origin: "AxesHub Returns Engine & Merchant Risk Policy",
    updatedAt: "2026-03-01",
    reliability: "official_platform",
    applicableModels: ["b2c_ecommerce", "d2c_brands", "retail_pos", "omnichannel", "rental_commerce"],
    jurisdictions: ["GLOBAL"],
    verifiedFacts: [
      "Refunds are irreversible financial mutations: total refunded amount cannot exceed net captured payment minus prior refunds.",
      "Returns should differentiate restockable condition (incrementing `available` inventory) from damaged/defective condition (written off without polluting sellable stock).",
      "Exchanges or bonus store credit preserve revenue better than straight cash refunds.",
    ],
    jurisdictionNotes: [
      "EU/UK Consumer Contracts Regulations generally grant consumers a 14-day statutory cooling-off return right for distance physical goods (with exemptions for custom/perishable/opened digital items).",
    ],
    recommendedWorkflows: [
      "Always trigger explicit human approval checkpoint (`orders.refund`) displaying order ID, refundable balance, and restock choice before executing any refund.",
    ],
    keywords: ["return", "rma", "refund", "exchange", "restock", "store credit"],
  },
  {
    id: "know_I_crm_v1",
    domainCode: "I",
    domainName: KNOWLEDGE_DOMAINS_CATALOG.I,
    version: "1.0.0",
    title: "RFM Customer Segmentation, Loyalty Points & GDPR Privacy Requests",
    origin: "AxesHub Customer Profiles & Privacy Compliance Engine (Migration 026 / 028)",
    updatedAt: "2026-03-01",
    reliability: "official_platform",
    applicableModels: ["all"],
    jurisdictions: ["GLOBAL", "EU", "UK", "US-CA"],
    verifiedFacts: [
      "RFM segmentation scores customers on Recency, Frequency, and Monetary spend to distinguish VIP advocates from at-risk churners.",
      "Explicit opt-in consent timestamps must be checked before sending promotional emails or SMS campaigns.",
      "GDPR/CCPA Data Export and Erasure requests must preserve mandatory financial invoice ledger integrity via anonymization rather than breaking foreign keys.",
    ],
    jurisdictionNotes: [
      "EU/UK GDPR & California CCPA/CPRA grant statutory access/deletion rights within legally defined turnaround windows (typically 30–45 days).",
    ],
    recommendedWorkflows: [
      "Use verified `customers` segment queries to design VIP win-back offers without exposing raw PII into untrusted channels.",
    ],
    keywords: ["customer", "crm", "rfm", "vip", "loyalty", "gdpr", "privacy", "consent"],
  },
  {
    id: "know_J_marketing_v1",
    domainCode: "J",
    domainName: KNOWLEDGE_DOMAINS_CATALOG.J,
    version: "1.0.0",
    title: "Lifecycle Automations, UTM Attribution & Incrementality Discipline",
    origin: "Lifecycle Retention & Attribution Standards",
    updatedAt: "2026-03-01",
    reliability: "industry_standard",
    applicableModels: ["b2c_ecommerce", "d2c_brands", "subscription_commerce", "digital_products"],
    jurisdictions: ["GLOBAL"],
    verifiedFacts: [
      "High-ROI owned lifecycle flows: Welcome Series, Abandoned Checkout Recovery, Post-Purchase Onboarding, and 60-Day Win-Back.",
      "Consistent UTM tagging (`utm_source`, `utm_medium`, `utm_campaign`) prevents attribution blind spots across paid and email channels.",
    ],
    jurisdictionNotes: [
      "CAN-SPAM (US), PECR (UK), and GDPR require working unsubscribe mechanisms on every marketing broadcast.",
    ],
    recommendedWorkflows: [
      "Create targeted abandoned-cart and VIP loyalty automations inside store automation rules before increasing paid acquisition budgets.",
    ],
    keywords: ["marketing", "campaign", "email", "abandoned cart", "utm", "attribution", "automation"],
  },
  {
    id: "know_K_seo_v1",
    domainCode: "K",
    domainName: KNOWLEDGE_DOMAINS_CATALOG.K,
    version: "1.0.0",
    title: "Technical Ecommerce SEO, Structured Data & Canonical Hygiene",
    origin: "Google Search Central Ecommerce Best Practices & Schema.org",
    originUrl: "https://developers.google.com/search/docs/specialty/ecommerce",
    updatedAt: "2026-03-01",
    reliability: "industry_standard",
    applicableModels: ["all"],
    jurisdictions: ["GLOBAL"],
    verifiedFacts: [
      "Every storefront product page should emit accurate `Product`, `Offer` (price, currency, availability), and `AggregateRating` JSON-LD matching visible page values.",
      "Faceted filter URLs (`?color=red&sort=price`) must canonicalize to clean collection URLs to avoid crawl-budget dilution.",
      "Unique title tags (~50–60 chars) and meta descriptions (~145–155 chars) prevent duplicate snippet cannibalization.",
    ],
    jurisdictionNotes: [],
    recommendedWorkflows: [
      "Audit product descriptions, SEO metadata, alt text, and collection slugs when launching new categories.",
    ],
    keywords: ["seo", "schema", "json-ld", "canonical", "meta title", "sitemap", "organic search"],
  },
  {
    id: "know_L_cro_v1",
    domainCode: "L",
    domainName: KNOWLEDGE_DOMAINS_CATALOG.L,
    version: "1.0.0",
    title: "Conversion Rate Optimization, Trust Signals & Checkout Friction Removal",
    origin: "Baymard Checkout Usability Benchmark",
    updatedAt: "2026-03-01",
    reliability: "industry_standard",
    applicableModels: ["b2c_ecommerce", "d2c_brands", "subscription_commerce", "digital_products", "custom_made_to_order"],
    jurisdictions: ["GLOBAL"],
    verifiedFacts: [
      "Surprise shipping fees and mandatory account creation are the top UX causes of checkout abandonment; always support guest checkout and upfront shipping estimates.",
      "Above-the-fold PDP clarity requires crisp value headline, clear price, stock urgency only when factual, size/spec guide, and sticky primary CTA.",
    ],
    jurisdictionNotes: [],
    recommendedWorkflows: [
      "Inspect storefront funnel metrics (view -> add-to-cart -> checkout -> paid order) to target the steepest drop-off step.",
    ],
    keywords: ["conversion", "cro", "checkout", "abandonment", "pdp", "funnel", "guest checkout"],
  },
  {
    id: "know_M_storefront_design_v1",
    domainCode: "M",
    domainName: KNOWLEDGE_DOMAINS_CATALOG.M,
    version: "1.0.0",
    title: "Storefront Page Architecture, Visual Hierarchy & Accessibility",
    origin: "WCAG 2.1 AA & Axes Builder VFS Spec (Migration 030 / 031)",
    originUrl: "https://www.w3.org/TR/WCAG21/",
    updatedAt: "2026-03-01",
    reliability: "official_platform",
    applicableModels: ["all"],
    jurisdictions: ["GLOBAL"],
    verifiedFacts: [
      "Text contrast ratio must meet >= 4.5:1 (or 3:1 for large display text) under WCAG 2.1 AA.",
      "Custom storefront HTML/JS sections generated via Axes Builder must remain sanitized and isolated inside the store's theme/page record without injecting unsafe external credential exfiltrators.",
      "Draft-vs-publish separation ensures visual edits are previewed cleanly before going live to shoppers.",
    ],
    jurisdictionNotes: [
      "ADA (US) & European Accessibility Act (EU) increasingly require accessible navigation, alt text, and keyboard-navigable checkouts.",
    ],
    recommendedWorkflows: [
      "Use real store products/collections inside builder sections via live store IDs rather than hardcoded dummy items.",
    ],
    keywords: ["design", "theme", "builder", "wcag", "accessibility", "hero", "storefront", "layout"],
  },
  {
    id: "know_N_pricing_promos_v1",
    domainCode: "N",
    domainName: KNOWLEDGE_DOMAINS_CATALOG.N,
    version: "1.0.0",
    title: "Discount Stacking Guardrails, BOGO Logic & Margin Floors",
    origin: "AxesHub Discount Engine Spec (Migration 019)",
    updatedAt: "2026-03-01",
    reliability: "official_platform",
    applicableModels: ["b2c_ecommerce", "d2c_brands", "retail_pos", "omnichannel"],
    jurisdictions: ["GLOBAL"],
    verifiedFacts: [
      "Discount rules must explicitly define stacking eligibility (`combines_with`), usage caps (`usage_limit`), minimum subtotal, and expiration timestamp to prevent unintended negative-margin orders.",
      "Dollar/fixed-off or tiered spend thresholds (`Spend 5,000 save 750`) generally protect gross margin better than site-wide blanket percentage discounts.",
    ],
    jurisdictionNotes: [],
    recommendedWorkflows: [
      "Verify product COGS margin floor before activating >20% promotional codes or BOGO campaigns.",
    ],
    keywords: ["pricing", "discount", "coupon", "bogo", "promo", "stacking", "margin floor"],
  },
  {
    id: "know_O_analytics_v1",
    domainCode: "O",
    domainName: KNOWLEDGE_DOMAINS_CATALOG.O,
    version: "1.0.0",
    title: "Cohort LTV, Revenue Reconciliation & Anomaly Detection",
    origin: "AxesHub Analytics & KPI Standard",
    updatedAt: "2026-03-01",
    reliability: "official_platform",
    applicableModels: ["all"],
    jurisdictions: ["GLOBAL"],
    verifiedFacts: [
      "Always state the exact time window, order status filter (gross placed vs net paid minus refunds), and currency when reporting revenue or AOV.",
      "Cohorts measured at 30/60/90 days reveal whether acquisition discounts actually generate profitable repeat buyers.",
    ],
    jurisdictionNotes: [],
    recommendedWorkflows: [
      "Report real database aggregates (`orders`, `order_items`, `products`) with explicit counts and currency codes; never extrapolate missing dates.",
    ],
    keywords: ["analytics", "kpi", "cohort", "aov", "ltv", "revenue", "reporting"],
  },
  {
    id: "know_P_support_v1",
    domainCode: "P",
    domainName: KNOWLEDGE_DOMAINS_CATALOG.P,
    version: "1.0.0",
    title: "WISMO Deflection, Escalation SLAs & Policy-Grounded Resolutions",
    origin: "Ecommerce Customer Operations Playbook",
    updatedAt: "2026-03-01",
    reliability: "industry_standard",
    applicableModels: ["all"],
    jurisdictions: ["GLOBAL"],
    verifiedFacts: [
      "'Where Is My Order' (WISMO) inquiries account for the highest support ticket volume and drop sharply with proactive dispatch/delivery status notifications.",
      "Support agents must verify customer ownership (email/order number match) before disclosing shipping address details or issuing credits.",
    ],
    jurisdictionNotes: [],
    recommendedWorkflows: [
      "Check order fulfillment timeline + tracking first when resolving delivery inquiries.",
    ],
    keywords: ["support", "ticket", "wismo", "escalation", "policy", "resolution"],
  },
  {
    id: "know_Q_finance_v1",
    domainCode: "Q",
    domainName: KNOWLEDGE_DOMAINS_CATALOG.Q,
    version: "1.0.0",
    title: "Gross-to-Net Sales Bridge, COGS, Payout Reconciliation & Expense Tracking",
    origin: "GAAP / IFRS Ecommerce Bookkeeping Workflow Standard",
    updatedAt: "2026-03-01",
    reliability: "industry_standard",
    applicableModels: ["all"],
    jurisdictions: ["GLOBAL"],
    verifiedFacts: [
      "Gross Sales - Discounts - Returns/Allowances = Net Sales; Net Sales + Shipping + Tax Collected = Total Tendered.",
      "Payment gateway payouts deposit net of processing fees and reserves; bank reconciliation must separate gross sales from gateway fee expenses.",
      "Agents should distinguish management estimates from formal tax/statutory filings and recommend CPA verification for tax returns.",
    ],
    jurisdictionNotes: [
      "Recognize revenue at fulfillment/delivery (or digital activation) rather than deposit receipt per accrual standards (IFRS 15 / ASC 606).",
    ],
    recommendedWorkflows: [
      "Cross-check order totals, refunds, payouts table, and product COGS when producing P&L summaries.",
    ],
    keywords: ["finance", "bookkeeping", "accounting", "payout", "reconcile", "gross profit", "cogs"],
  },
  {
    id: "know_R_b2b_v1",
    domainCode: "R",
    domainName: KNOWLEDGE_DOMAINS_CATALOG.R,
    version: "1.0.0",
    title: "B2B Companies, Locations, Contract Catalogs & Net Terms Enforcement",
    origin: "AxesHub B2B Parity Engine (Migration 020 / 022)",
    updatedAt: "2026-03-01",
    reliability: "official_platform",
    applicableModels: ["b2b_ecommerce", "wholesale", "hybrid"],
    jurisdictions: ["GLOBAL"],
    verifiedFacts: [
      "`b2b_companies` organize commercial buyers with separate `b2b_company_locations`, `b2b_company_contacts`, and `b2b_catalogs` price overrides.",
      "Net-terms approval requires enforcing per-company credit limits and checking open unpaid AR balances before releasing new freight orders.",
    ],
    jurisdictionNotes: [],
    recommendedWorkflows: [
      "Assign B2B company contacts and contract price catalogs before generating wholesale draft quotes.",
    ],
    keywords: ["b2b", "wholesale", "company", "net terms", "credit limit", "moq", "catalog"],
  },
  {
    id: "know_S_international_v1",
    domainCode: "S",
    domainName: KNOWLEDGE_DOMAINS_CATALOG.S,
    version: "1.0.0",
    title: "Markets, Multi-Currency FX, DDP vs DDU & Customs Duties",
    origin: "AxesHub Markets Architecture (Migration 020) & ICC Incoterms 2020",
    updatedAt: "2026-03-01",
    reliability: "regulatory_guidance",
    applicableModels: ["cross_border", "d2c_brands", "b2c_ecommerce", "b2b_ecommerce"],
    jurisdictions: ["EU", "UK", "US", "PK", "GLOBAL"],
    verifiedFacts: [
      "Each configured Market binds target countries, settlement/presentment currency, and localized price adjustments.",
      "DDP (Delivered Duty Paid) collects import duties and VAT/GST at checkout, reducing customs refusal rates compared to DDU (Delivered Duty Unpaid).",
    ],
    jurisdictionNotes: [
      "EU IOSS simplifies VAT collection on imported consignments <= €150 into EU member states.",
      "US Section 321 de minimis exemption rules and reciprocal tariffs depend on HS code & country of origin.",
    ],
    recommendedWorkflows: [
      "Verify `markets` table currencies and HS Tariff codes before enabling cross-border shipping zones.",
    ],
    keywords: ["international", "cross-border", "markets", "currency", "fx", "ddp", "customs", "vat", "hs code"],
  },
  {
    id: "know_T_subscriptions_v1",
    domainCode: "T",
    domainName: KNOWLEDGE_DOMAINS_CATALOG.T,
    version: "1.0.0",
    title: "Recurring Billing Plans, Dunning Retries & Ethical Cancellation",
    origin: "Subscription Economy Standards & Card Network Stored-Credential Rules",
    updatedAt: "2026-03-01",
    reliability: "payment_provider_docs",
    applicableModels: ["subscription_commerce", "recurring_billing", "hybrid"],
    jurisdictions: ["US", "EU", "UK", "GLOBAL"],
    verifiedFacts: [
      "Stored-credential mandates (MIT/CIT flags) and clear renewal-price/cadence disclosures at checkout are required by Visa/Mastercard.",
      "Smart dunning schedules (e.g., Day 1, 3, 7 retry + pre-expiry card updater emails) recover significant involuntary churn.",
    ],
    jurisdictionNotes: [
      "US FTC Click-to-Cancel & EU consumer directives require cancellation mechanisms to be as simple and accessible as initial signup.",
    ],
    recommendedWorkflows: [
      "Offer self-serve skip/pause options alongside instant cancel rather than hiding cancellation controls.",
    ],
    keywords: ["subscription", "recurring", "billing", "dunning", "churn", "mrr", "renewal"],
  },
  {
    id: "know_U_digital_v1",
    domainCode: "U",
    domainName: KNOWLEDGE_DOMAINS_CATALOG.U,
    version: "1.0.0",
    title: "Signed Asset Delivery, License Pools & Digital Product Checkout",
    origin: "Cloud Object Storage Security & Digital VAT Rules",
    updatedAt: "2026-03-01",
    reliability: "industry_standard",
    applicableModels: ["digital_products", "downloadable_products", "online_services"],
    jurisdictions: ["GLOBAL", "EU", "UK"],
    verifiedFacts: [
      "Digital checkout skips shipping-address & carrier-rate steps to minimize friction.",
      "Download assets must be served via short-lived signed URLs rather than public unguessable static bucket paths.",
    ],
    jurisdictionNotes: [
      "EU/UK digital services VAT is determined by customer location evidence (billing address + IP country/card BIN).",
    ],
    recommendedWorkflows: [
      "Mark digital SKUs as non-physical (`requires_shipping = false`) so checkout bypasses freight steps cleanly.",
    ],
    keywords: ["digital", "downloadable", "license key", "signed url", "ebook", "course", "saas"],
  },
  {
    id: "know_V_marketplace_v1",
    domainCode: "V",
    domainName: KNOWLEDGE_DOMAINS_CATALOG.V,
    version: "1.0.0",
    title: "Multi-Vendor Sub-Orders, Split Payouts & Facilitator Compliance",
    origin: "Marketplace Facilitator & Split-Settlement Standards",
    updatedAt: "2026-03-01",
    reliability: "regulatory_guidance",
    applicableModels: ["marketplace", "multi_vendor_marketplace", "hybrid"],
    jurisdictions: ["US", "EU", "UK", "GLOBAL"],
    verifiedFacts: [
      "A single customer checkout containing items from N vendors must split fulfillment sub-orders per vendor while maintaining one parent payment reference.",
      "Vendor payouts should clear a configurable return/holdback escrow window so dispute refunds don't leave negative platform balances.",
    ],
    jurisdictionNotes: [
      "US Marketplace Facilitator Laws & EU VAT Deemed Supplier provisions make the marketplace platform liable for sales tax/VAT collection in covered jurisdictions.",
    ],
    recommendedWorkflows: [
      "Reconcile commission rate + refund reversals prior to releasing vendor settlement batches.",
    ],
    keywords: ["marketplace", "multi-vendor", "vendor", "commission", "split payout", "escrow"],
  },
  {
    id: "know_W_retail_pos_v1",
    domainCode: "W",
    domainName: KNOWLEDGE_DOMAINS_CATALOG.W,
    version: "1.0.0",
    title: "POS Register Shifts, Cash Drawer Audits & Manager PIN Overrides",
    origin: "AxesHub POS & Staff RBAC Architecture (Migration 019 / 023)",
    updatedAt: "2026-03-01",
    reliability: "official_platform",
    applicableModels: ["retail_pos", "omnichannel", "booking_appointments", "hybrid"],
    jurisdictions: ["GLOBAL"],
    verifiedFacts: [
      "Every POS register session tracks opening float, cash tender inflows, cash drops, and closing blind count variance inside `pos_register_sessions` and `pos_cash_logs`.",
      "High-risk POS overrides (blind discounts above staff threshold, cash refunds, register adjustments) require manager approval (`grant_manager_approval`) under store RBAC.",
    ],
    jurisdictionNotes: [
      "Physical point-of-sale purchases are taxed based on the store branch location address.",
    ],
    recommendedWorkflows: [
      "Audit register cash-log variances alongside branch stock levels during end-of-day store closeouts.",
    ],
    keywords: ["pos", "register", "cash drawer", "shift", "retail", "bopis", "boris", "pin override"],
  },
];
