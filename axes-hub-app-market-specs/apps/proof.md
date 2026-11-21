# Proof — App Specification

**Slug:** `proof`  
**Category:** Customer experience  
**App Market description:** Verified product reviews and testimonials.  
**Target capability class:** Loox, Judge.me and entry-level Yotpo review workflows

## 1. Purpose and boundary

Give each store a complete first-party review system: request, collect, verify, moderate, publish and report reviews without renting a review SaaS.

## 2. Required product capabilities

- Product and store reviews with star ratings, written comments, review titles and optional customer-uploaded photos. Video uploads are a later gated capability because they add storage and moderation cost.
- Verified-purchase status derived only from a matching completed/paid order line. Never let a customer self-assign the verified badge.
- Per-product review pages, compact rating summaries, review galleries, sorting, filtering, pagination and merchant-selected featured reviews.
- Moderation queue with approve, reject, hide, report, spam flag, internal note and audit history. Support replies are clearly marked as merchant responses.
- Configurable post-purchase request timing, frequency caps, opt-out, review request templates and event-driven requests. Delivery requires the merchant email channel or a configured provider.
- Import/export with CSV validation, duplicate detection, source metadata and clear attribution for imported reviews.

## 3. Data model

review, review_media, review_reply, review_vote, review_moderation_event, review_request, review_widget_config. Every record must include store_id; media references use the existing asset-storage adapter, never public raw bucket paths.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Read products, variants, customers and order lines from core services. Subscribe to order.paid / order.completed. Publish review.created, review.approved and review.updated for Flow, Pulse and storefront widgets.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

One compact overview, moderation inbox, requests, widgets, settings and import/export. The storefront widget must inherit store theme tokens and expose accessible keyboard-operable controls. No fake review counts or seeded customer reviews in production.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

No suitable drop-in TypeScript review system was confirmed as a safe fit. Build the domain and moderation logic natively. Do not transplant a WooCommerce PHP review plugin into this Next.js system; inspect its GPL obligations before reusing any code.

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

A paid order can produce one verified review eligibility per eligible line; repeated webhook delivery cannot duplicate requests; unapproved reviews never render publicly; store A cannot read or modify store B data; widget works without blocking product-page rendering; deletion/export and consent rules are tested.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.
