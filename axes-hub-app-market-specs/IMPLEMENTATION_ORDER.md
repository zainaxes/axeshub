# Axes Hub App Market — Recommended Implementation Order

This order follows technical dependencies, not marketing priority. Implement one app at a time and pass its acceptance tests before moving on.

## Phase 0 — Shared foundation

Before optional apps, verify or implement once: tenant-safe app registry and lifecycle; staff permission registry; audit log; canonical service interfaces; event envelope/outbox/deduplication; bounded central scheduler; notification adapter interface; shared navigation and storefront-placement registry.

Do not create per-app versions of these services.

## Phase 1 — Storefront foundations

1. **Blocks** — integrate with the existing AxesBuilder document and component schema.
2. **Rank** — technical metadata, sitemap, canonical and redirect handling.
3. **Find** — search index and facets over canonical product data.
4. **Keeps** — guest and customer wishlists.
5. **Account** — secure customer portal using existing authentication.
6. **Pocket** — PWA manifest and strict cache policy.

## Phase 2 — Merchandising and trust

7. **Stack** — offers through the canonical discount and checkout services.
8. **Match** — product recommendations.
9. **Nudge** — non-transactional presentation widgets.
10. **Proof** — verified reviews and moderation.
11. **Restock** — variant waitlists and inventory-triggered notifications.

## Phase 3 — Customer value and engagement

12. **Purse** — monetary ledger and redemption safeguards.
13. **Perk** — points, tiers and referrals; optional Purse reward integration.
14. **Capture** — forms and consent capture.
15. **Cohort** — dynamic segments and membership evaluation.
16. **Signal** — browser push subscriptions and campaigns.
17. **Flow** — durable workflow graph and execution, after event delivery, scheduler and channels are real.

## Phase 4 — Service and operations

18. **Trace** — shipment tracking; begin with honest manual status if carrier APIs are unavailable.
19. **Return** — RMA lifecycle through Orders/Payments/Inventory.
20. **Ping** — realtime chat after runtime/transport quotas are verified.
21. **Desk** — ticket inbox and configured support channels.
22. **Pulse** — advanced analytics after reliable event coverage exists.
23. **Split** — experiments after instrumentation and statistical validation exist.

## Dependency cautions

- Desk can ship before Ping; chat-to-ticket conversion is optional.
- Restock must work without Signal.
- Flow must not ship before durable scheduling and channel adapters.
- Perk may issue a monetary reward through Purse, but the ledgers remain separate.
- Blocks is an AxesBuilder extension, not a second editor.
- Split is last because weak event instrumentation leads to misleading experiment results.

The actual repository may change this order. Inspect dependencies before committing to a sequence.
