# Capture — App Specification

**Slug:** `capture`  
**Category:** Marketing  
**App Market description:** Forms, popups and lead-capture placements.  
**Target capability class:** Privy and basic Omnisend forms

## 1. Purpose and boundary

Create lightweight storefront capture experiences and forms without importing a separate marketing SaaS or duplicating the campaign engine.

## 2. Required product capabilities

- Form types: newsletter, contact, discount-code request, survey/feedback and custom field form.
- Popup, slide-in and embedded form placements with device, URL, referrer, scroll, delay and exit-intent conditions where browser support allows.
- Field validation, conditional fields, consent records, hidden campaign fields, honeypot and rate limiting.
- Frequency caps, dismiss persistence, session/customer exclusion and campaign schedule windows.
- Form submissions inbox, CSV export, consent timestamp/source and webhook/event handoff to Flow or an external provider configured by the merchant.
- Preview and accessibility check for focus trap, escape handling, labels, errors and reduced-motion behavior.

## 3. Data model

capture_form, capture_field, capture_rule, capture_placement, capture_submission, consent_record, capture_event. Store consent purpose, exact text/version, timestamp, source and withdrawal status.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Publish form.submitted and consent.updated. Hand off to Flow/Segments; do not store duplicate customer identity records if core Customers already owns the profile.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

A visual form builder with a constrained component palette, field editor, targeting rules, submission table and storefront preview. Keep forms fast and render only enabled campaigns.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

Formbricks is mixed-licensed: the repository lists AGPLv3 for portions outside specified package exceptions, MIT licenses for certain SDK/API packages, and separate enterprise terms. Do not copy the whole app or editor. Inspect the exact files and package licenses before considering any narrow dependency; a focused native form engine is the default.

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

No form can subscribe a person without the configured consent action; spam controls work; submissions are tenant-isolated; dismiss/frequency rules are honored; forms have keyboard and screen-reader labels; email delivery is not claimed unless an actual provider is configured.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.

## 10. Builder and placement screens

- **Form list:** form name, type, status, placement, submission count and last submission time. Submission count is computed from real records.
- **Form editor:** field palette, order, required/optional flag, validation, conditional visibility, consent field, success state and preview. Fields have stable keys so changing a label does not break old submissions.
- **Placement rules:** inline, popup or slide-in; page rules; device rules; delay/scroll/exit trigger; schedule; display frequency and dismissal interval.
- **Submission inbox:** filters, field-aware detail view, export and link/create customer through Customers. Do not show full personal data to staff without permission.
- **Preview:** desktop/mobile and keyboard-only check. Keep the form design controls constrained to approved theme tokens and component styles.

## 11. Form and consent states

Form states: `draft`, `published`, `paused`, `archived`. Submission states: `received`, `spam`, `processed`, `deleted`. Every field schema is versioned; a submission references the schema version used at capture time. Marketing checkbox is unchecked by default and records exact consent purpose/text/version/time/source. Contact permission and marketing permission are distinct. Exit-intent is browser capability-dependent and must never be required for form access. Frequency cap and dismissal must not rely on invasive fingerprinting.

## 12. Permission and operation contract

Register `capture.forms.manage`, `capture.publish`, `capture.submissions.view`, `capture.submissions.export`, `capture.consent.view` and `capture.data.delete`. Public actions are restricted to loading published, page-eligible config and submitting validated form data. Merchant actions cover schema changes, preview, publish/pause, targeting, submission review and export. Only Customers/Consent services may create canonical customer/consent records.

## 13. Failure and acceptance cases

Test consent box unchecked, modified consent text, field schema changed while an old form remains open, duplicate submission, bot/rate abuse, overlong fields, invalid email/phone, cross-origin post, XSS in text fields, malicious redirect URL, popup disabled, reduced-motion setting, multiple tabs and failed customer upsert. A valid submission must persist even when downstream Cohort/Flow is unavailable.

## 14. App-owned entity field contract

The following fields are the minimum logical contract, not a demand to create one table per bullet. Map them onto the repository's existing schema conventions. Use UUID/ULID primary keys according to the project standard, tenant-scoped foreign keys, explicit nullability, UTC timestamps, and database constraints. Add migration indexes only for demonstrated access paths.

- `form`: store, name, status, purpose, form schema version, success action, spam policy and published timestamp.
- `form_field`: stable field key, type, label, required flag, validation settings, options and sort order. Schema is versioned; keys remain stable across edits where possible.
- `form_placement`: page/theme slot, trigger mode, device rules, display frequency, schedule and priority. Capture owns forms, popups and slide-ins; announcement strips belong to Nudge.
- `form_submission`: form/version, submitted values with field-level retention policy, customer reference if matched, consent evidence reference, source page and status. Store consent evidence in the canonical Consent service; Capture keeps the submission association, not a separate consent truth.

## 15. Required service and API operations

Implement these as typed operations in the existing server architecture. Exact route names may follow repository conventions, but the semantics, validation and authorization must remain. Public and merchant operations must be separate.

- Merchant APIs: create/edit/publish/archive form; validate schema; preview placement; list/filter submissions; export permitted fields; mark handled; delete according to retention; configure spam thresholds.
- Public APIs: fetch published schema/placement configuration; submit validated payload; request anti-spam challenge if risk score requires it. Never expose unpublished fields, private submission data or internal spam signals.
- Submission processing uses server-side field validation, origin/store checks, rate limiting and idempotency. Optional campaign enrollment is an explicit downstream action through Marketing/Consent, never implicit merely because a form was submitted.

## 16. End-to-end operational workflows

Implement these workflows as persistent server-side state transitions. A visible success response is allowed only after the authoritative operation is committed or its accepted asynchronous job is durably recorded.

1. Merchant builds fields and validation, chooses the purpose and required consent language, previews responsive placement and publishes a versioned form.
2. Storefront evaluates frequency/device/page rules. It respects consent and dismissal controls, avoids repeated popups in one session, and does not block checkout or core navigation.
3. Submission validates against the published schema version, runs rate/spam controls and records the data plus consent reference where applicable. A confirmation state is returned only after durable persistence.
4. Merchant reviews, exports or deletes entries under permissions and retention. Form schema changes do not reinterpret older submissions; old submissions retain their schema version for rendering/export.

## 17. App-specific verification matrix

Add automated tests for these scenarios in addition to the global security, tenancy, accessibility and build checks. Use isolated fixtures; do not seed demonstration data into production stores.

- Test missing/extra fields, wrong schema version, XSS payloads, malformed email/phone, oversized content, bot bursts, origin forgery, replayed submissions and consent withdrawn between view and submit.
- Verify form placement frequency, keyboard/screen-reader operation, mobile dismissal, theme compatibility and no layout shift.
- Verify no automatic email/SMS is claimed without an adapter, no campaign starts without consent, and expired data is purged/anonymised according to policy.
