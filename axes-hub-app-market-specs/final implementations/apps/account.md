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

## 10. Customer account routes

- **Sign-in/recovery:** use the existing authentication provider and current account domain/route convention. Include invalid credentials, expired link, rate limit and revoked-session states without revealing whether a customer email exists.
- **Overview:** show profile summary and recent orders; optional panels are requested independently and appear only when the relevant app is installed and permissioned.
- **Profile:** edit only fields permitted by Customers service. Email/phone changes follow the platform verification flow.
- **Addresses:** list, add, edit, set default and delete. Validate country-specific required fields and prevent a stale address update from overwriting a newer version.
- **Order detail:** display immutable line snapshots, totals and payment/fulfilment states. Show Trace tracking link and Return action only when those apps are installed and the specific order qualifies.
- **Preferences/privacy:** update consent via canonical Consent service and submit data access/deletion request through privacy workflow.

## 11. Security and account data boundaries

Account owns presentation and may own display preferences only. It must not create a second password table, session table, canonical address table or order model. All reads are scoped by authenticated customer and store. Order details use an allowlisted customer projection; never show admin notes, processor secrets, full payment credentials or other customers' information. Session revoke/security management is available only if supported by the existing Auth service. Consent changes update the canonical record and downstream marketing suppression promptly.

## 12. Permission and operation contract

Register `account.customer_profile.view`, `account.customer_profile.edit`, `account.address.manage`, `account.orders.view`, `account.preferences.manage` and `account.privacy.request`. These are customer-scoped permissions, not staff-admin permissions. Merchant support staff may access a limited account projection only through existing customer permissions. Optional Perk/Purse/Keeps panels call their own APIs and are not copied into Account storage.

## 13. Failure and acceptance cases

Test unauthenticated access, session expiry, customer A changing URL to customer B, account enumeration, CSRF, verification resend, duplicate address submit, concurrent profile edits, optional app uninstall, stale order state, deleted customer, consent withdrawal and privacy deletion. Verify the core account/order view still works when every optional app is disabled.

## 14. App-owned entity field contract

The following fields are the minimum logical contract, not a demand to create one table per bullet. Map them onto the repository's existing schema conventions. Use UUID/ULID primary keys according to the project standard, tenant-scoped foreign keys, explicit nullability, UTC timestamps, and database constraints. Add migration indexes only for demonstrated access paths.

- No customer identity, password, address master or order master tables may be created. App-owned `account_portal_config` stores visible sections, display rules and support links.
- Optional `account_saved_view` stores customer-selected display preferences only; `account_activity_projection` may store a cursor/watermark for cached non-sensitive timeline references if the existing core projection is insufficient.
- Order, address, profile, consent, points and credit panels must read canonical authorised services. Index any app-owned preference by `(store_id, customer_id)` and honour customer deletion.

## 15. Required service and API operations

Implement these as typed operations in the existing server architecture. Exact route names may follow repository conventions, but the semantics, validation and authorization must remain. Public and merchant operations must be separate.

- Authenticated customer APIs: retrieve own profile projection; list own orders; read a single order; edit allowed profile/address fields through Customers; request privacy actions; view installed-app panels when Perk/Purse/Keeps/Return are installed.
- Public pages expose only login/register/reset routes already served by the core authentication system. Account must not create a second password, session, reset-token or MFA mechanism.
- Merchant APIs: configure portal sections, visibility and help links; inspect aggregate portal health only. Staff support access follows core customer/order permissions and audit logging.

## 16. End-to-end operational workflows

Implement these workflows as persistent server-side state transitions. A visible success response is allowed only after the authoritative operation is committed or its accepted asynchronous job is durably recorded.

1. Customer signs in through the existing identity provider/session. The server derives customer identity from the session, never from a submitted customer ID.
2. Portal requests gather minimum projections from canonical services in parallel with strict per-service timeouts. Missing optional apps omit their panels; core profile and orders continue.
3. Customer updates address/profile through Customers service and sees saved/error confirmation based on its response. Order details are read-only except for supported core order actions or explicit Return app handoff.
4. Logout revokes the core session. Privacy export/deletion flows route to the canonical privacy service and include app-owned preferences only.

## 17. App-specific verification matrix

Add automated tests for these scenarios in addition to the global security, tenancy, accessibility and build checks. Use isolated fixtures; do not seed demonstration data into production stores.

- Test cross-customer IDOR, expired session, CSRF, address update validation, order visibility, multiple-store customer scope and absent optional apps.
- Verify password reset/MFA/session security are inherited from core auth, order data is read-only, and customer IDs cannot be substituted in query params.
- Test private cache prevention, logout/session revocation, data export/deletion and accessibility with keyboard/screen reader.
