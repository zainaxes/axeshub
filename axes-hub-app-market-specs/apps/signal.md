# Signal — App Specification

**Slug:** `signal`  
**Category:** Marketing  
**App Market description:** Browser push subscriptions and notifications.  
**Target capability class:** Browser push notification apps

## 1. Purpose and boundary

Manage opt-in browser push subscriptions and campaign delivery. It does not provide email or SMS and cannot guarantee delivery across every browser/device.

## 2. Required product capabilities

- Permission onboarding initiated only by a clear user action, with purpose-specific consent and a non-intrusive explanation.
- VAPID key management, subscription registration, endpoint rotation/expiry and unsubscribe handling.
- Audience selection from Cohort, campaign scheduling, template preview and test-send workflow.
- Event-triggered notifications for order/shipping/restock/price/marketing events where lawful and consented.
- Delivery attempt, expired endpoint, provider response, click and conversion reporting.
- Frequency caps, quiet hours, per-customer preferences, campaign pause and endpoint deletion.

## 3. Data model

push_application, push_subscription, push_consent, push_campaign, push_message, push_delivery_attempt, push_event. Encrypt sensitive endpoint/auth material at rest and redact it from logs.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Browser Push API, VAPID sender, Flow, Cohort, Restock, Trace and core Customers. Verify sender compatibility with Cloudflare Workers before choosing a dependency.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

Subscription diagnostics, audience builder, campaign composer, delivery logs and consent settings. Storefront permission prompt is never automatic on page load.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

The web-push Node library is MPL-2.0, not MIT; preserve notices and comply with source-file terms if modifying covered files. A Workers-native implementation must be validated against the Web Push RFCs and runtime crypto support. Browser push uses browser/vendor push services, so code alone does not eliminate external delivery infrastructure.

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

No subscription without user action/consent; expired endpoints are removed; campaigns are deduplicated; rate/frequency limits work; secret keys never reach the browser; unsupported browsers receive a clear fallback.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.
