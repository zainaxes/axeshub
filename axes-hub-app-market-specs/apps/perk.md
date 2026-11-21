# Perk — App Specification

**Slug:** `perk`  
**Category:** Retention  
**App Market description:** Points, referrals and customer reward tiers.  
**Target capability class:** Smile.io and basic Yotpo Loyalty features

## 1. Purpose and boundary

A configurable loyalty ledger with points, earning rules, redemption, referral tracking and VIP tiers. Points are not money and must never be confused with store credit.

## 2. Required product capabilities

- Points for eligible paid purchases, account creation, birthday (optional), reviews, referrals and merchant-defined events.
- Points earning rules with exclusions, caps, expiry, maximum points per order and refund reversal policies.
- Fixed VIP tiers based on rolling or lifetime spend/points with clear qualification and downgrade rules.
- Redemption into single-use discount entitlements through the core discount engine; prevent redemption from exceeding available points.
- Referral links/codes with attribution, self-referral detection, delayed reward until qualifying order and abuse controls.
- Customer ledger, tier progress, reward history, expiry reminders and aggregate loyalty reports.

## 3. Data model

loyalty_account, points_ledger (append-only), earning_rule, reward_definition, reward_redemption, referral, referral_conversion, vip_tier. Store ledger entries with reason, source event, idempotency key and reversal link.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Consume order.paid, order.refunded, customer.created, review.approved and referral.conversion. Issue discount entitlements through the core discount service. Publish loyalty.points_earned, points_expiring and tier.changed.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

Merchant rules editor, program overview, customer ledger, referral reports and customer-facing points wallet. Never display a spendable points balance without reconciling ledger entries.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

No drop-in codebase is recommended. Build an append-only ledger and rule engine. Reuse core discount functionality rather than implementing a competing coupon system.

Do not copy a project until its exact files, nested licenses, dependencies and compatibility have been reviewed. See `OPEN_SOURCE_AND_LICENSE_REVIEW.md`.

## 7. Installation behavior

- App is listed in App Market but is not active for any store by default.
- Install is tenant-scoped, idempotent and permission-checked.
- Only after installation may the app register its route, navigation item, settings, events, jobs or storefront assets for that store.
- If the app is uninstalled, stop its work and remove its active UI/placements. Preserve app data by default; destructive data deletion is a separate confirmed action.
- The app must not make another Axes Hub module unusable when absent.

## 8. Security, reliability and performance

- Validate all inputs server-side and authorize every request against store, actor and record ownership.
- Apply rate limits, CSRF protection where applicable, safe output encoding, secure upload handling and secret redaction.
- Use idempotency and unique constraints for event-driven actions. Use bounded background jobs with retries and visible failure state.
- Store money in integer minor units and never trust browser-calculated pricing.
- Do not expose private app data in public storefront responses, caches, URLs or logs.
- Lazy-load app code and storefront assets only when installed and enabled. Do not affect core storefront LCP/CLS when disabled.

## 9. Definition of done

Refunds reverse only the qualifying earned amount; repeated payment webhooks do not award duplicate points; redemptions are atomic; ledger history cannot be edited in place; referral rewards cannot be earned by self-referral or repeated fake identities.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.
