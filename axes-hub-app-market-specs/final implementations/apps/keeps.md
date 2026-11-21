# Keeps — App Specification

**Slug:** `keeps`  
**Category:** Customer experience  
**App Market description:** Customer wishlists and saved items.  
**Target capability class:** Swym Wishlist Plus and standard wishlist apps

## 1. Purpose and boundary

Let shoppers save products and variants, organize lists, revisit items and share selected lists without creating a second customer-account system.

## 2. Required product capabilities

- Guest wishlist stored with a signed, revocable identifier; customer wishlist synced after login without exposing account data to another browser.
- Multiple named lists, rename, reorder, move items, remove items and save-for-later from cart.
- Variant/option selection, current price, availability state and clear handling when a product or variant is deleted or unavailable.
- Private-by-default lists with optional share links using high-entropy tokens, revocation and expiry.
- Wishlist analytics: saves, list-to-cart rate and saved out-of-stock demand. Do not expose customer identities in aggregate reports.

## 3. Data model

wishlist, wishlist_item, wishlist_share_token, guest_identity_link, wishlist_event. Enforce ownership checks and unique constraints for duplicate item saves.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Read product/variant/pricing/inventory and customer identity from core services. Publish wishlist.item_added, wishlist.item_removed and wishlist.shared for Flow and Pulse.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

Customer-facing save controls, a customer account list view, guest list view and merchant settings. A failed network request must not silently show an item as saved. Merge guest-to-account lists transactionally.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

Build this natively. Avoid lifting a full third-party wishlist plugin built for a different commerce platform; the critical work is secure identity linking, multi-tenant data boundaries and variant correctness.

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

Guest-to-account merge is deterministic and non-destructive; share tokens can be revoked; users cannot enumerate other lists; deleted variants are handled gracefully; repeated clicks/webhooks do not create duplicate rows.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.

## 10. Customer screens and interaction details

- **Wishlist page:** list selector, item grid/list, current product/variant options, price/availability, remove, move, share and add-to-cart. The page must clearly mark an unavailable/deleted item and disable add-to-cart.
- **Save control:** one accessible button on approved product-card/PDP slots. It changes state only after the server confirms or after an explicitly designed optimistic update that can roll back on failure.
- **Merchant settings:** guest mode, maximum lists/items, default privacy, share expiry and allowed placements. Do not expose private lists in a general customer list table.
- **Aggregate view:** show aggregate saves per product/variant only above a configured privacy threshold. Do not show the identities behind the count by default.

## 11. Identity and list rules

Wishlist states: `active`, `archived`, `deleted`; share states: `active`, `expired`, `revoked`. A guest identity is a high-entropy, store-bound, httpOnly first-party token whose server-side hash is stored. On authentication, merge lists in a transaction: deduplicate by `(product_id, variant_id)`, preserve the latest selected option snapshot, resolve naming conflicts, and rotate/revoke the guest token. A list is private by default. A shared link is read-only and revocable; never make it editable by bearer token alone.

## 12. Permission and operation contract

Register `keeps.settings.manage`, `keeps.aggregate.view`, `keeps.export` and `keeps.data.delete`. Customer operations: create/rename/delete list, save/remove/move/reorder item, share/revoke list and add available item to cart. Merchant operations: settings, privacy-safe aggregate report and permitted export. Customer-facing APIs must prove list ownership or validate a share token and may return only public product projections.

## 13. Failure and acceptance cases

Test guest-token rotation, cross-store token replay, login on another device, duplicate save from two tabs, merge conflicts, stale product/variant references, deleted list, share revocation, expired share token, product unpublication, cart price/stock changes and API failure after optimistic UI. Verify that a share link never reveals email/customer identity/private notes and wishlist save never reserves inventory.

## 14. App-owned entity field contract

The following fields are the minimum logical contract, not a demand to create one table per bullet. Map them onto the repository's existing schema conventions. Use UUID/ULID primary keys according to the project standard, tenant-scoped foreign keys, explicit nullability, UTC timestamps, and database constraints. Add migration indexes only for demonstrated access paths.

- `wishlist`: `id`, `store_id`, nullable `customer_id`, nullable opaque `guest_session_hash`, `name`, `visibility`, `share_token_hash`, `created_at`, `updated_at`, nullable `deleted_at`.
- `wishlist_item`: `id`, `store_id`, `wishlist_id`, `product_id`, nullable `variant_id`, `added_at`, `sort_order`, optional customer note; unique `(wishlist_id, product_id, variant_id)`.
- `wishlist_share_access`: share token hash, scope, expiry, revoked timestamp and creation audit. Guest identifiers must be random, signed/opaque and non-PII. Index active customer wishlists and ordered item reads.

## 15. Required service and API operations

Implement these as typed operations in the existing server architecture. Exact route names may follow repository conventions, but the semantics, validation and authorization must remain. Public and merchant operations must be separate.

- Storefront operations: create guest wishlist; list current customer's lists; add/remove/reorder item; rename list; merge guest list after authenticated sign-in; create/revoke a read-only share link; fetch a shared projection.
- Merchant operations are limited to aggregate usage analytics and support lookup under an explicit permission; staff must not browse private lists by default.
- Item reads resolve product availability, image and URL from the canonical Products service at request time. Store only product/variant references and selected user note; never duplicate price, inventory or product master fields.

## 16. End-to-end operational workflows

Implement these workflows as persistent server-side state transitions. A visible success response is allowed only after the authoritative operation is committed or its accepted asynchronous job is durably recorded.

1. A visitor creates or uses an opaque guest list. The server sets a secure, same-site cookie and binds list access to that random session.
2. On sign-in, the server validates both identities and merges items transactionally. Existing duplicates are merged deterministically; preserve the authenticated list's name/visibility unless the customer chooses otherwise.
3. A share action creates a high-entropy token whose hash is stored. The shared view is read-only, scoped to one list, revocable and optionally expiring. Do not reveal customer identity or other lists.
4. When products or variants are removed/unpublished, show unavailable-item state and allow removal; never silently substitute another variant or reserve inventory.

## 17. App-specific verification matrix

Add automated tests for these scenarios in addition to the global security, tenancy, accessibility and build checks. Use isolated fixtures; do not seed demonstration data into production stores.

- Test guest-cookie theft assumptions, cross-store list access, token guessing, revoked/expired links, list visibility changes and sign-in merge conflicts.
- Test duplicate item prevention under concurrent requests, deleted variants, unpublished products, removed customer accounts, list limits and pagination.
- Verify wishlist pages never mutate cart or stock; share URLs contain no customer identifiers; uninstall disables routes/widgets and retains or deletes data according to the explicit merchant policy.
