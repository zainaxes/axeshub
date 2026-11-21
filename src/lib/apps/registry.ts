import type { AppDefinition } from "./types";

export const APP_REGISTRY: Record<string, AppDefinition> = {
  // --- Phase 1: Storefront Foundations ---
  blocks: {
    slug: "blocks",
    name: "Blocks",
    tagline: "Reusable page sections and templates for AxesBuilder",
    category: "storefront",
    version: "1.0.0",
    description: "Adds an approved catalog of conversion-tested page sections, hero layouts, grids, and storefront templates directly into the native AxesBuilder editor.",
    features: [
      "Curated library of modular storefront sections",
      "One-click section insertion into current page draft",
      "Automatic synchronization with store theme tokens",
      "Import and export of custom reusable section packs",
    ],
    permissions: [
      { key: "builder.read", label: "Read pages", description: "View existing pages to render preview insertions." },
      { key: "builder.write", label: "Modify drafts", description: "Insert section blocks into merchant-edited page drafts." },
    ],
    dependencies: [],
    routePath: "/dashboard/apps/blocks/manage",
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>`,
  },

  rank: {
    slug: "rank",
    name: "Rank",
    tagline: "Technical SEO audits, sitemaps, canonicals, and structured data",
    category: "storefront",
    version: "1.0.0",
    description: "Maintains search engine discoverability with automated XML sitemaps, robots.txt management, canonical URL validation, 301 redirects, and JSON-LD schema generation.",
    features: [
      "Automated XML sitemap generation for products and collections",
      "Configurable robots.txt rule builder",
      "Canonical URL enforcement to prevent duplicate indexing",
      "Structured product and organization JSON-LD schemas",
      "301 URL redirect manager with hit counters",
    ],
    permissions: [
      { key: "products.read", label: "Read catalog", description: "Generate structured product metadata and sitemaps." },
      { key: "pages.read", label: "Read pages", description: "Index published builder pages for search engines." },
    ],
    dependencies: [],
    routePath: "/dashboard/apps/rank/manage",
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>`,
  },

  find: {
    slug: "find",
    name: "Find",
    tagline: "Instant storefront search, facet filters, and synonym rules",
    category: "storefront",
    version: "1.0.0",
    description: "Fast, relevant product search powered by PostgreSQL full-text search with price/attribute facets, synonym expansion, and search merchandising.",
    features: [
      "Sub-50ms storefront autocomplete and search suggestions",
      "Multi-facet filtering by category, price, variant, and tag",
      "Synonym dictionary to capture alternate shopper phrasing",
      "Zero-result query analytics and search phrase tracking",
    ],
    permissions: [
      { key: "catalog.read", label: "Read catalog", description: "Index active products, tags, and variants for query matching." },
    ],
    dependencies: [],
    routePath: "/dashboard/apps/find/manage",
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
  },

  keeps: {
    slug: "keeps",
    name: "Keeps",
    tagline: "Customer and guest wishlists with shareable links",
    category: "storefront",
    version: "1.0.0",
    description: "Allows shoppers to bookmark favorite products for later. Supports guest browsing via secure browser storage and automatic synchronization upon customer sign-in.",
    features: [
      "One-tap bookmarking on product cards and detail pages",
      "Guest-to-customer list synchronization upon login",
      "Shareable public wishlist links",
      "Merchant dashboard tracking aggregate product demand",
    ],
    permissions: [
      { key: "catalog.read", label: "Read products", description: "Display saved items with current price and availability." },
      { key: "customers.read", label: "Read customers", description: "Link wishlists to authenticated customer accounts." },
    ],
    dependencies: [],
    routePath: "/dashboard/apps/keeps/manage",
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`,
  },

  account: {
    slug: "account",
    name: "Account",
    tagline: "Customer self-service portal, order history, and profile manager",
    category: "storefront",
    version: "1.0.0",
    description: "Provides an authentic, branded customer portal where shoppers can view order timelines, track packages, manage shipping addresses, and download invoices.",
    features: [
      "Customer order history with live status timelines",
      "Address book management for fast checkout prefill",
      "Self-service order cancellation and reorder shortcuts",
      "Invoice and receipt download views",
    ],
    permissions: [
      { key: "customers.read_write", label: "Manage customers", description: "View and update customer profiles and addresses." },
      { key: "orders.read", label: "Read orders", description: "Display past purchases and line-item details." },
    ],
    dependencies: [],
    routePath: "/dashboard/apps/account/manage",
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
  },

  pocket: {
    slug: "pocket",
    name: "Pocket",
    tagline: "Installable Progressive Web App (PWA) storefront",
    category: "storefront",
    version: "1.0.0",
    description: "Configures your storefront as an installable mobile app with custom app manifest, branded home-screen icon, and strict offline asset caching.",
    features: [
      "Web app manifest generation with theme-colored splash screens",
      "Safe service-worker caching for static assets and storefront shell",
      "Offline fallback screen when shopper loses internet connectivity",
      "Custom installation prompt banner controls",
    ],
    permissions: [
      { key: "store.read", label: "Read store settings", description: "Use store branding, icons, and colors in manifest." },
    ],
    dependencies: [],
    routePath: "/dashboard/apps/pocket/manage",
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>`,
  },

  // --- Phase 2: Merchandising and Trust ---
  stack: {
    slug: "stack",
    name: "Stack",
    tagline: "Product bundles, tiered quantity discounts, and BOGO offers",
    category: "merchandising",
    version: "1.0.0",
    description: "Drive higher average order values with custom product bundles, buy-one-get-one deals, and tiered quantity volume incentives calculated at checkout.",
    features: [
      "Fixed and percentage-discount product bundles",
      "Tiered volume pricing (e.g. buy 2 get 10% off, buy 3 get 15% off)",
      "BOGO (Buy X Get Y) rules with automated discount application",
      "Real-time cart incentive banners and progress bars",
    ],
    permissions: [
      { key: "discounts.read_write", label: "Manage discounts", description: "Create and validate promotional cart discount calculations." },
      { key: "catalog.read", label: "Read products", description: "Select products and bundles for merchandising." },
    ],
    dependencies: [],
    routePath: "/dashboard/apps/stack/manage",
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></svg>`,
  },

  match: {
    slug: "match",
    name: "Match",
    tagline: "Product recommendations, related items, and cross-sells",
    category: "merchandising",
    version: "1.0.0",
    description: "Display relevant product recommendations on product pages and in the cart drawer based on collection affinities and purchase history.",
    features: [
      "Frequently bought together recommendation widget",
      "Collection-based and tag-based related items",
      "Cart drawer cross-sell recommendation slots",
      "Manual product override recommendations per item",
    ],
    permissions: [
      { key: "catalog.read", label: "Read catalog", description: "Query products and attributes to assemble recommendation cards." },
      { key: "orders.read", label: "Read orders", description: "Analyze product co-occurrence in historical carts." },
    ],
    dependencies: [],
    routePath: "/dashboard/apps/match/manage",
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`,
  },

  nudge: {
    slug: "nudge",
    name: "Nudge",
    tagline: "Sticky add-to-cart, badges, size guides, and announcement bars",
    category: "merchandising",
    version: "1.0.0",
    description: "Non-transactional conversion and merchandising widgets designed to reduce friction and clarify product details without clutter.",
    features: [
      "Sticky add-to-cart bar visible upon scrolling past main CTA",
      "Product badges (New, Bestseller, Staff Pick, Limited)",
      "Interactive size guides and measurement modal tables",
      "Free-shipping progress indicator inside cart",
    ],
    permissions: [
      { key: "store.read", label: "Read store config", description: "Match widget colors and fonts to store theme." },
      { key: "catalog.read", label: "Read products", description: "Display badges and size charts on product detail pages." },
    ],
    dependencies: [],
    routePath: "/dashboard/apps/nudge/manage",
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>`,
  },

  proof: {
    slug: "proof",
    name: "Proof",
    tagline: "Verified product reviews, star ratings, and photo testimonials",
    category: "merchandising",
    version: "1.0.0",
    description: "Collect, moderate, and display authentic customer reviews with verified purchase badges, rating summaries, and customer photo uploads.",
    features: [
      "Verified purchase badge verification linked to real order records",
      "Moderation dashboard with approve, spam, and reply actions",
      "Star rating aggregates and distribution breakdown on product pages",
      "Customer photo submission support with size validation",
    ],
    permissions: [
      { key: "orders.read", label: "Read orders", description: "Verify that review authors actually purchased the item." },
      { key: "catalog.read", label: "Read products", description: "Bind reviews to canonical product IDs." },
    ],
    dependencies: [],
    routePath: "/dashboard/apps/proof/manage",
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
  },

  restock: {
    slug: "restock",
    name: "Restock",
    tagline: "Back-in-stock waitlists and automatic replenishment alerts",
    category: "merchandising",
    version: "1.0.0",
    description: "Captures shopper demand on sold-out variants with a waitlist button and notifies waiting customers as soon as inventory is replenished.",
    features: [
      "Variant-level back-in-stock subscription modal",
      "Automatic trigger when variant inventory increases above threshold",
      "Batch notification dispatch with rate-limiting",
      "Demand forecasting reports showing unfulfilled revenue opportunities",
    ],
    permissions: [
      { key: "inventory.read", label: "Read inventory", description: "Listen to inventory changes and trigger restock alerts." },
      { key: "customers.read_write", label: "Manage waitlist", description: "Collect customer email or phone for waitlist subscriptions." },
    ],
    dependencies: [],
    routePath: "/dashboard/apps/restock/manage",
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>`,
  },

  // --- Phase 3: Customer Value and Engagement ---
  purse: {
    slug: "purse",
    name: "Purse",
    tagline: "Digital gift cards, store credit balances, and redemption ledger",
    category: "marketing",
    version: "1.0.0",
    description: "Issue digital gift cards and manage customer store credit balances with an immutable, append-only financial ledger and secure checkout redemption.",
    features: [
      "Gift card generation with masked codes and initial balances",
      "Customer store credit ledger for refunds and goodwill adjustments",
      "Partial redemption and remaining balance tracking",
      "Auditable transaction ledger recording every credit and debit",
    ],
    permissions: [
      { key: "checkout.read_write", label: "Apply credit", description: "Redeem gift card codes and store credit at checkout." },
      { key: "customers.read", label: "Read customers", description: "Associate credit balances with customer profiles." },
    ],
    dependencies: [],
    routePath: "/dashboard/apps/purse/manage",
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`,
  },

  perk: {
    slug: "perk",
    name: "Perk",
    tagline: "Customer loyalty points, VIP tiers, and referral rewards",
    category: "marketing",
    version: "1.0.0",
    description: "Reward repeat shoppers with points per dollar spent, birthday bonuses, multi-level VIP tiers, and two-sided referral incentives.",
    features: [
      "Automated points calculation on completed order payments",
      "Configurable VIP tiers with custom rewards and perks",
      "Two-sided customer referral links and attribution tracking",
      "Points redemption for discount coupons or store rewards",
    ],
    permissions: [
      { key: "orders.read", label: "Read orders", description: "Award points based on paid line item subtotals." },
      { key: "customers.read_write", label: "Manage points", description: "Track customer points balances, tiers, and referral codes." },
    ],
    dependencies: [],
    routePath: "/dashboard/apps/perk/manage",
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/></svg>`,
  },

  capture: {
    slug: "capture",
    name: "Capture",
    tagline: "Newsletter signups, contact forms, and lead generation popups",
    category: "marketing",
    version: "1.0.0",
    description: "Design and place conversion-oriented newsletter signup forms, slide-in banners, and contact forms with strict consent timestamp logging.",
    features: [
      "Customizable signup forms and slide-in lead capture banners",
      "Exit-intent and scroll-depth placement triggers",
      "Consent evidence recording with timestamp and policy version",
      "Automated customer tag assignment upon successful submission",
    ],
    permissions: [
      { key: "customers.write", label: "Create leads", description: "Add new newsletter subscribers and update marketing consent." },
    ],
    dependencies: [],
    routePath: "/dashboard/apps/capture/manage",
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>`,
  },

  cohort: {
    slug: "cohort",
    name: "Cohort",
    tagline: "Dynamic customer segmentation and audience rule evaluation",
    category: "marketing",
    version: "1.0.0",
    description: "Segment your customer base dynamically using flexible rules (total spend, order count, days since last order, tags, and product affinities).",
    features: [
      "Dynamic rule-based audience builder (e.g. VIPs, At-Risk, High AOV)",
      "Automated membership re-evaluation upon order completion",
      "Audience export for email campaigns and marketing sync",
      "Segment sizing and average customer lifetime value metrics",
    ],
    permissions: [
      { key: "customers.read", label: "Read customers", description: "Evaluate rule criteria against customer histories." },
      { key: "orders.read", label: "Read orders", description: "Calculate spend totals, frequency, and recency." },
    ],
    dependencies: [],
    routePath: "/dashboard/apps/cohort/manage",
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  },

  signal: {
    slug: "signal",
    name: "Signal",
    tagline: "Web push notifications and scheduled campaign broadcasts",
    category: "marketing",
    version: "1.0.0",
    description: "Re-engage shoppers with browser push notifications for order updates, price drops, flash sales, and restock alerts with standard VAPID key management.",
    features: [
      "Browser web push subscription management with VAPID keys",
      "Scheduled broadcast campaigns with title, message, and URL",
      "Event-driven trigger notifications (Order Shipped, Back in Stock)",
      "Delivery and click-through tracking with consent compliance",
    ],
    permissions: [
      { key: "notifications.write", label: "Send push", description: "Dispatch web push payloads to subscribed browser endpoints." },
    ],
    dependencies: [],
    routePath: "/dashboard/apps/signal/manage",
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
  },

  flow: {
    slug: "flow",
    name: "Flow",
    tagline: "Event-driven automation workflows and scheduled trigger actions",
    category: "marketing",
    version: "1.0.0",
    description: "Automate repetitive store operations and marketing journeys with trigger-condition-action workflow graphs backed by durable job scheduling.",
    features: [
      "Visual workflow builder with triggers, filters, delays, and actions",
      "Triggers on core events (Order Placed, Customer Registered, Inventory Low)",
      "Actions including tagging customers, sending notifications, and webhooks",
      "Execution log with step-by-step audit trails and error retry handling",
    ],
    permissions: [
      { key: "events.read", label: "Listen to events", description: "Subscribe to platform event envelope stream." },
      { key: "actions.write", label: "Execute actions", description: "Perform customer tagging, notifications, and status mutations." },
    ],
    dependencies: [],
    routePath: "/dashboard/apps/flow/manage",
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="15" width="6" height="6" rx="1"/><path d="M6 9v3a3 3 0 0 0 3 3h6"/></svg>`,
  },

  // --- Phase 4: Service and Operations ---
  trace: {
    slug: "trace",
    name: "Trace",
    tagline: "Branded shipment tracking portal and carrier status timeline",
    category: "operations",
    version: "1.0.0",
    description: "Give shoppers an authentic, branded package tracking experience on your own domain with normalized carrier status updates and order milestones.",
    features: [
      "Branded tracking page hosted directly on store domain",
      "Normalized status steps (Order Confirmed, Dispatched, In Transit, Delivered)",
      "Multi-carrier tracking number resolution with manual and API updates",
      "Direct link integration in order confirmation emails and SMS",
    ],
    permissions: [
      { key: "orders.read", label: "Read orders", description: "Fetch fulfillment details and tracking numbers." },
    ],
    dependencies: [],
    routePath: "/dashboard/apps/trace/manage",
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>`,
  },

  return: {
    slug: "return",
    name: "Return",
    tagline: "Customer return portal, exchange requests, and RMA management",
    category: "operations",
    version: "1.0.0",
    description: "Streamline returns and exchanges with a customer self-service portal, customizable return policies, RMA approvals, and store credit issuance.",
    features: [
      "Self-service return request portal for eligible delivered orders",
      "Configurable return windows (e.g. 14, 30 days) and non-returnable items",
      "RMA approval workflow with reason tracking and return label notes",
      "One-click exchange creation or store credit resolution",
    ],
    permissions: [
      { key: "orders.read_write", label: "Manage order lines", description: "Verify order eligibility and mark lines returned or refunded." },
    ],
    dependencies: [],
    routePath: "/dashboard/apps/return/manage",
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>`,
  },

  ping: {
    slug: "ping",
    name: "Ping",
    tagline: "Realtime storefront live chat and visitor messaging",
    category: "operations",
    version: "1.0.0",
    description: "Connect with shoppers in real time while they browse. Features a lightweight storefront chat widget, merchant agent inbox, and presence indicators.",
    features: [
      "Lightweight, responsive storefront live chat widget",
      "Merchant realtime chat dashboard with active visitor sessions",
      "Quick reply canned responses for frequently asked questions",
      "One-click conversation export to support ticket in Desk",
    ],
    permissions: [
      { key: "chat.read_write", label: "Manage conversations", description: "Transmit and store chat messages between merchant and shoppers." },
    ],
    dependencies: [],
    routePath: "/dashboard/apps/ping/manage",
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
  },

  desk: {
    slug: "desk",
    name: "Desk",
    tagline: "Support tickets, customer inquiry inbox, and staff assignments",
    category: "operations",
    version: "1.0.0",
    description: "Unify customer support inquiries from forms, emails, and chat into an organized ticket queue with priority statuses, staff assignments, and internal notes.",
    features: [
      "Multi-channel ticket queue (Open, Pending, Resolved, Closed)",
      "Staff assignment and ticket priority tagging (Low, Medium, High, Urgent)",
      "Threaded message history with private staff notes",
      "Direct customer order lookup inside ticket sidebar",
    ],
    permissions: [
      { key: "support.read_write", label: "Manage support tickets", description: "Read, reply to, and resolve support cases." },
      { key: "customers.read", label: "Read customer profiles", description: "Display past purchases alongside support threads." },
    ],
    dependencies: [],
    routePath: "/dashboard/apps/desk/manage",
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>`,
  },

  pulse: {
    slug: "pulse",
    name: "Pulse",
    tagline: "Advanced store performance, conversion funnels, and analytics",
    category: "analytics",
    version: "1.0.0",
    description: "Deep commerce analytics beyond standard totals: explore conversion funnels, customer cohort retention, channel attribution, and saved custom reports.",
    features: [
      "Storefront funnel visualization (Visitor → Product → Cart → Checkout → Paid)",
      "Cohort repeat purchase rate analysis over 30, 60, and 90 days",
      "UTM campaign channel attribution and sales breakdown",
      "Exportable CSV reports for inventory velocity and gross margins",
    ],
    permissions: [
      { key: "analytics.read", label: "Read analytics", description: "Aggregate and query anonymized visit, cart, and order metrics." },
      { key: "orders.read", label: "Read orders", description: "Analyze customer cohort spend patterns and repeat purchases." },
    ],
    dependencies: [],
    routePath: "/dashboard/apps/pulse/manage",
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>`,
  },

  split: {
    slug: "split",
    name: "Split",
    tagline: "Storefront A/B testing and controlled conversion experiments",
    category: "analytics",
    version: "1.0.0",
    description: "Test storefront variants, headlines, button placements, and hero layouts with statistically sound traffic splitting and conversion goal tracking.",
    features: [
      "Zero-flicker client assignment with stable visitor hashing",
      "Custom conversion goals (Product Click, Add to Cart, Checkout Completed)",
      "Statistical confidence interval evaluation and Bayesian probability calculator",
      "One-click winner declaration applying winning variant to live store",
    ],
    permissions: [
      { key: "experiments.read_write", label: "Manage experiments", description: "Define variant splits, assign traffic, and evaluate conversion rates." },
      { key: "pages.read_write", label: "Manage page variants", description: "Create variant page versions inside AxesBuilder." },
    ],
    dependencies: [],
    routePath: "/dashboard/apps/split/manage",
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="20" y2="20"/><path d="M9 18h6a4 4 0 0 0 4-4V6"/></svg>`,
  },
};

export const APP_LIST: AppDefinition[] = Object.values(APP_REGISTRY);

export function getAppBySlug(slug: string): AppDefinition | undefined {
  return APP_REGISTRY[slug];
}
