# Axes Hub — App Ownership and Shared Contracts

**Status:** Final responsibility map. This file prevents optional apps from duplicating one another or replacing existing Axes Hub modules.

## 1. Core platform remains authoritative

| Existing core area/service | Owns | Optional apps must not recreate |
|---|---|---|
| Products / Variants | Product records, options, SKUs, descriptions, publication and media references | A second catalogue or product master |
| Inventory | Available/committed stock, reservations and adjustment history | Stock counters or independent reservation logic |
| Carts / Discounts / Checkout / Payments | Cart state, tax/discount calculation, payable total, payment attempts and refund execution | A second checkout or client-authoritative price engine |
| Orders / Fulfilments | Order and line snapshots, order status, fulfilment creation and payment/order history | A second order database or edits to historic paid lines |
| Customers / Authentication | Customer identity, login/session, addresses and customer master data | Separate customer identity/password/address records |
| AxesBuilder / Pages / Themes | Page documents, editing, publication, theme components/tokens and routing | A second page editor/theme system |
| Assets | Object-storage references, upload validation and image derivatives | Uncontrolled public file storage |
| Marketing / Campaign records | Cross-channel campaign planning/records, shared provider settings, templates and campaign-level administration | Channel-specific send engines, duplicate provider credentials or a second consent store |
| Analytics (core) | Essential sales/order overview and default business metrics | Duplicate primary sales dashboard totals |
| Staff / Permissions | Staff identities, roles and access checks | App-specific staff identity or role database |
| Consent / Privacy | Consent state, source, timestamp, policy version, suppression and privacy requests | A disconnected marketing-consent truth |

## 2. Exact ownership of each optional app

| App | Owns | Does not own |
|---|---|---|
| Proof | Review content, moderation, media, rating aggregates and review-request eligibility | Customers, orders, campaign delivery or support conversations |
| Stack | Bundle/volume offer definitions, offer eligibility and redemption attribution | Pricing engine, checkout, inventory or generic coupon authority |
| Keeps | Wishlists, saved items and share links | Customer master, products, carts or recommendations |
| Find | Storefront search index, facets, synonyms and search merchandising | Product catalogue, recommendations or product publication |
| Perk | Points ledger, tiers, referrals and loyalty rules | Cash/store-credit balance, gift cards or payment processing |
| Purse | Gift-card instruments, monetary store-credit ledger and redemption | Loyalty points, payment/refund authority or bank payouts |
| Capture | Signup/contact forms, popup placements, field schema and collection-consent evidence | Segments, campaign delivery, automation or live chat |
| Cohort | Segment definitions and membership evaluation | Customer master, campaign sending or workflow execution |
| Flow | Trigger/condition/action workflows and execution history | Campaign master, channel delivery infrastructure, forms or segment definitions |
| Desk | Support tickets, inbox, assignments, replies, internal notes and SLA state | Live chat transport, order master, returns or email infrastructure |
| Ping | Live chat widget, visitor sessions, realtime messages and presence | Ticket lifecycle, customer master, refunds or campaigns |
| Return | Return/exchange/warranty cases and eligibility workflow | Orders, payment/refund execution, inventory master or tracking portal |
| Trace | Shipment tracking references, normalized tracking events and tracking page | Fulfilment creation, carrier label purchase, returns or order master |
| Pulse | Advanced reports, funnels, attribution views, analytics aggregates and saved reports | Canonical order totals, experiments or customer segments |
| Split | Experiment assignment, exposure, goals and statistical evaluation | Builder/page ownership, broad analytics or discounts |
| Rank | Technical SEO policy, metadata audit, sitemap/robots/canonical/redirects/schema | Page content, builder, shopper search index or ranking guarantees |
| Match | Recommendation rules, slots, affinities and recommendation events | Offers/discounts, cart upsells, search or product master |
| Restock | Variant waitlists, restock notification batches and demand counts | Inventory balance, email/push provider or general workflows |
| Nudge | Sticky add-to-cart presentation, badges, size charts, announcement bars and cart progress UI | Discount logic, recommendations, review content, popups or product data |
| Account | Storefront account presentation and customer self-service screens | Customer identity, authentication, order master, points or credit master |
| Pocket | PWA manifest, safe service-worker caching and offline fallback | Push campaigns, checkout/order logic or a separate mobile app |
| Signal | Web Push configuration, subscriptions, push payload/schedule and push delivery state | Cross-channel campaign master, email/SMS, segment engine, workflow engine or live chat |
| Blocks | Reusable AxesBuilder sections/templates, versions, import/export compatibility | Core page editor, page publisher, theme engine or A/B testing |

## 3. Important overlap resolutions

- **AxesBuilder vs Blocks:** AxesBuilder remains the page editor and publisher. Blocks adds a reusable library of approved sections and templates inside that editor. Inserting a template creates editable page content; it does not create a second page system.
- **AxesBuilder vs Split:** AxesBuilder edits and publishes a page. Split assigns and evaluates controlled variants. A/B testing is not a core builder feature.
- **Products vs Stack/Match/Nudge/Restock:** Products owns product and inventory records. Stack defines offers through core pricing/checkout. Match recommends products. Nudge controls presentation widgets. Restock manages variant-specific waitlists.
- **Orders vs Return/Trace:** Orders owns the order and fulfilment source records. Return owns the RMA case lifecycle. Trace owns shipment tracking events and the branded tracking portal.
- **Customers vs Cohort/Perk/Purse/Account/Keeps:** Customers owns identity and profiles. Cohort owns saved segment rules/membership. Perk owns points (not money). Purse owns monetary stored value. Account is the customer-facing portal. Keeps owns wishlist records.
- **Marketing vs Capture/Cohort/Flow/Signal:** Marketing owns cross-channel campaign records, templates and shared provider connections. Capture collects forms. Cohort calculates audiences. Flow executes event workflows. Signal owns the browser-push payload, schedule, subscriptions and delivery records; Marketing links to Signal rather than duplicating its push composer or send state.
- **Desk vs Ping:** Ping is realtime conversation transport and visitor chat. Desk is the ticket inbox and long-running support case. Conversion from chat to ticket is an explicit action and preserves the original transcript reference.
- **Perk vs Purse:** Points are non-cash units in Perk. Gift cards/store credit are monetary instruments in Purse. They have separate ledgers and redemption rules. Return may request store credit through Purse, but never writes a credit balance itself.
- **Match vs Stack:** Match displays non-discounted product recommendations. Stack owns any offer, bundle, BOGO, quantity discount or incentive attached to products/cart.
- **Proof vs Rank/Blocks:** Proof owns actual review content and rating aggregates. Rank may output structured data only from real approved Proof data when Proof is installed. Blocks may include a review layout but must source actual content from Proof or merchant-authored material.
- **Restock vs Signal/Flow:** Restock owns the waitlist and restock event. It may call a configured notification channel or Flow/Signal, but it does not implement a general workflow or push platform.

## 4. Shared contracts

All app interactions use the existing Axes Hub service layer and versioned events. Do not directly write to another app's private tables. Read-only context panels use permission-aware projections from canonical services rather than copied records.

### Canonical event envelope

Every event must include:

- `event_id`: globally unique identifier for deduplication.
- `event_type`: namespaced, versioned type (for example `order.paid.v1`).
- `store_id`: mandatory tenant scope.
- `occurred_at` and `recorded_at`: UTC timestamps.
- `source`: core module or app slug.
- `actor_id`: nullable authenticated actor reference.
- `correlation_id`: request/workflow correlation.
- `idempotency_key`: stable key for retried side effects.
- `payload`: typed minimum-necessary data; never secrets or excessive PII.

Consumers validate version, schema, store scope and installation state. They deduplicate and tolerate safe replay/out-of-order delivery. Unknown event versions are rejected or parked, not guessed.

### App service interface

Each app exposes only documented operations: service methods, server routes/actions, permission scopes, events, and data projections. App-to-app calls use stable slugs and versioned contracts, not imports of private implementation code. Producers never assume every consumer is installed.

### Dependency policy

- A dependency is hard only when the app cannot provide its declared core function without it, and the App Market detail page must disclose it.
- Prefer optional adapters and graceful degradation. Restock can collect waitlist signups without Signal; Signal can run one-off campaigns without Flow.
- Never create circular hard dependencies. Flow may invoke Signal; Signal must not require Flow. Desk may import a Ping transcript; Ping must work without Desk.
- If a dependency is unavailable, hide only the dependent action unless the app's core purpose genuinely requires it.

### Money, consent and snapshots

- All final price calculations use Checkout/Discounts/Payments. Monetary balances use integer minor units and ISO currency.
- Points are not money. Store credit/gift cards are monetary instruments with append-only ledgers.
- Consent is centrally authoritative. Apps may record collection evidence or channel subscription data, but current marketing eligibility is checked immediately before delivery.
- Historical order, refund and redemption snapshots are immutable. App configuration changes never rewrite completed transactions.

## 5. UI copy ownership

App Market owns app descriptions and detail pages. Each app owns its operational settings and status. All surfaces follow `GLOBAL_AGENT_PROMPT.md`: short labels, short hints, direct actions, no emoji and no long explanations. Do not duplicate settings in Marketing and an individual channel app; link to the owner screen.
