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
