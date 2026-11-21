# Account — App Specification

**Slug:** `account`  
**Category:** Customer experience  
**App Market description:** A secure customer account and order portal.  
**Target capability class:** Customer account apps and extensions

## 1. Purpose and boundary

Provide a usable customer self-service area with secure identity, order history and profile management. Core Customers owns the canonical profile; this app owns the optional portal experience.

## 2. Required product capabilities

- Customer sign-in, sign-out, password reset or passwordless flow using the existing auth provider and secure session cookies.
- Order list/detail with item, fulfillment, payment and shipment status; no cross-customer order lookup.
- Address management with server-side validation and default-address rules.
- Links into Return, Trace, Keeps, Perk and Purse only when those apps are installed.
- Customer profile edit, data export request, marketing consent management and account deletion request workflow.
- Order-specific support contact and notification preference center.

## 3. Data model

No duplicate customer or order tables. Store portal preferences and account audit events only where core identity does not already store them.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Use core Customers/Auth/Orders. Detect optional installed apps and render links/capabilities conditionally. Use Returns/Trace records only after permission and ownership validation.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

Responsive account home, orders, order detail, addresses, profile, privacy and preferences. Never expose merchant admin controls in customer routes.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

Use the existing Axes Hub authentication and customer model. Do not import a second commerce platform’s entire account system.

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

Session fixation, CSRF, IDOR and account enumeration tests pass; customers can see only their own orders and data; password reset tokens expire and are single-use; account deletion follows documented retention obligations.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.
