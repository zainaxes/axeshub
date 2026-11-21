# Axes Hub App Market specification pack

This pack contains one global standard, one App Market system specification, one separate existing-module enhancement specification, one open-source/license review and 23 standalone app specifications.

## Read first

1. `GLOBAL_AGENT_PROMPT.md` — mandatory instructions for every coding agent.
2. `APP_MARKET_SPEC.md` — registry, install lifecycle, UI and modular architecture.
3. `OPEN_SOURCE_AND_LICENSE_REVIEW.md` — where reuse is appropriate and where copying is risky.
4. `EXISTING_MODULES_ENHANCEMENTS.md` — enhancements to existing Axes Hub areas without duplicating optional apps.
5. `apps/` — each optional app is specified separately.

## Apps

| File | App | Purpose |
|---|---|---|
| `apps/proof.md` | **Proof** | Verified product reviews and testimonials. |
| `apps/stack.md` | **Stack** | Bundles, volume offers and cart incentives. |
| `apps/keeps.md` | **Keeps** | Customer wishlists and saved items. |
| `apps/find.md` | **Find** | Fast product search, filters and merchandising. |
| `apps/perk.md` | **Perk** | Points, referrals and customer reward tiers. |
| `apps/purse.md` | **Purse** | Gift cards and store-credit balances. |
| `apps/capture.md` | **Capture** | Forms, popups and lead-capture placements. |
| `apps/cohort.md` | **Cohort** | Dynamic customer segments and audience rules. |
| `apps/flow.md` | **Flow** | Event-based customer workflows and scheduled actions. |
| `apps/desk.md` | **Desk** | Tickets, assignments and customer support history. |
| `apps/ping.md` | **Ping** | Storefront live chat and visitor conversations. |
| `apps/return.md` | **Return** | Returns, exchanges and warranty cases. |
| `apps/trace.md` | **Trace** | Branded shipment tracking and delivery updates. |
| `apps/pulse.md` | **Pulse** | Advanced store performance and customer analytics. |
| `apps/split.md` | **Split** | Controlled storefront A/B experiments. |
| `apps/rank.md` | **Rank** | Technical SEO and structured storefront metadata. |
| `apps/match.md` | **Match** | Relevant product recommendations and cross-sells. |
| `apps/restock.md` | **Restock** | Back-in-stock and variant waitlists. |
| `apps/nudge.md` | **Nudge** | Storefront conversion widgets and merchandising cues. |
| `apps/account.md` | **Account** | A secure customer account and order portal. |
| `apps/pocket.md` | **Pocket** | Installable, app-like storefront experience. |
| `apps/signal.md` | **Signal** | Browser push subscriptions and notifications. |
| `apps/blocks.md` | **Blocks** | Reusable sections, templates and builder extensions. |

## How to use this pack

Give the coding agent `GLOBAL_AGENT_PROMPT.md` and `APP_MARKET_SPEC.md` as mandatory context. Then implement exactly one app specification at a time. The agent must inspect the current Axes Hub repository before changing code, map the specification to the existing schema/services, list conflicts, and implement without recreating the platform. For changes to existing modules, use `EXISTING_MODULES_ENHANCEMENTS.md` as a separate task.

Do not ask the agent to build all 23 at once. Complete, test and review one app before starting the next.
