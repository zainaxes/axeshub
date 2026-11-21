# Axes Hub App Market — Final implementation specification pack

This pack is the final product and engineering specification set for the first-party Axes Hub App Market and its 23 built-in, optional apps. It describes what a coding agent must implement. It is **not** a claim that the software has already been built.

## Read these shared files first

1. `GLOBAL_AGENT_PROMPT.md` — mandatory product, engineering, security, UI and copy rules.
2. `APP_MARKET_SPEC.md` — the catalogue, app detail screens, install/update/uninstall lifecycle and runtime activation rules.
3. `APP_BOUNDARIES_AND_CONTRACTS.md` — authoritative ownership map and cross-app contracts. Read this before implementing any integration.
4. `IMPLEMENTATION_ORDER.md` — phased implementation order and dependencies.
5. `OPEN_SOURCE_AND_LICENSE_REVIEW.md` — reuse candidates, licensing cautions and infrastructure realities.
6. `EXISTING_MODULES_ENHANCEMENTS.md` — separate improvements to the six existing core areas; do not mix these into the optional apps.

## The 23 app specifications

| # | App | Scope | Specification |
|---:|---|---|---|
| 1 | **Proof** | Verified reviews and testimonials | [`apps/proof.md`](apps/proof.md) |
| 2 | **Stack** | Bundles, BOGO, quantity offers and incentivised add-ons | [`apps/stack.md`](apps/stack.md) |
| 3 | **Keeps** | Guest/customer wishlists and share links | [`apps/keeps.md`](apps/keeps.md) |
| 4 | **Find** | Product search, facets and search merchandising | [`apps/find.md`](apps/find.md) |
| 5 | **Perk** | Points, referrals and loyalty tiers | [`apps/perk.md`](apps/perk.md) |
| 6 | **Purse** | Gift cards and monetary store credit | [`apps/purse.md`](apps/purse.md) |
| 7 | **Capture** | Forms, popups and lead collection | [`apps/capture.md`](apps/capture.md) |
| 8 | **Cohort** | Customer segments and membership evaluation | [`apps/cohort.md`](apps/cohort.md) |
| 9 | **Flow** | Event-triggered workflows and durable actions | [`apps/flow.md`](apps/flow.md) |
| 10 | **Desk** | Support tickets and agent inbox | [`apps/desk.md`](apps/desk.md) |
| 11 | **Ping** | Storefront live chat | [`apps/ping.md`](apps/ping.md) |
| 12 | **Return** | Return, exchange and warranty cases | [`apps/return.md`](apps/return.md) |
| 13 | **Trace** | Branded shipment tracking | [`apps/trace.md`](apps/trace.md) |
| 14 | **Pulse** | Advanced store analytics and reports | [`apps/pulse.md`](apps/pulse.md) |
| 15 | **Split** | A/B experiment assignment and results | [`apps/split.md`](apps/split.md) |
| 16 | **Rank** | Technical SEO and metadata | [`apps/rank.md`](apps/rank.md) |
| 17 | **Match** | Non-discounted product recommendations | [`apps/match.md`](apps/match.md) |
| 18 | **Restock** | Back-in-stock variant waitlists | [`apps/restock.md`](apps/restock.md) |
| 19 | **Nudge** | Storefront conversion widgets | [`apps/nudge.md`](apps/nudge.md) |
| 20 | **Account** | Customer self-service portal | [`apps/account.md`](apps/account.md) |
| 21 | **Pocket** | PWA storefront support | [`apps/pocket.md`](apps/pocket.md) |
| 22 | **Signal** | Browser push subscriptions/campaigns | [`apps/signal.md`](apps/signal.md) |
| 23 | **Blocks** | Reusable AxesBuilder blocks/templates | [`apps/blocks.md`](apps/blocks.md) |

Every app file defines its own screen behavior, app-owned data contract, operations, workflows, permissions, integrations and app-specific test matrix. Shared security, multi-tenancy, visual rules, installation lifecycle and engineering standards are defined once in the global files.

## Implementation protocol

For each app, supply the coding agent with:

- `GLOBAL_AGENT_PROMPT.md`
- `APP_MARKET_SPEC.md`
- `APP_BOUNDARIES_AND_CONTRACTS.md`
- `OPEN_SOURCE_AND_LICENSE_REVIEW.md`
- exactly one selected `apps/<slug>.md` file

Then ask it to inspect the actual Axes Hub repository, report the files and services it will reuse, identify conflicts and external requirements, implement that one app, run the listed tests, fix failures, and provide an evidence-based completion report. Do not send all 23 app files as one giant implementation task.

Use `EXISTING_MODULES_ENHANCEMENTS.md` as a separate implementation stream for AxesBuilder, Products, Orders, Customers, core Analytics and Marketing. These areas must remain useful when every optional app is uninstalled.

## Important boundary

The apps are included in the Axes Hub codebase but are opt-in per store. Installing one app activates its own navigation, settings, permissions, API routes, storefront placements and jobs for that store only. Uninstalled apps must have no active storefront payload, background work or dashboard clutter. App code does not imply free unlimited infrastructure or automatically provide external delivery services.
