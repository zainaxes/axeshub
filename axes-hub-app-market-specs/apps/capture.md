# Capture — App Specification

**Slug:** `capture`  
**Category:** Marketing  
**App Market description:** Forms, popups and lead-capture placements.  
**Target capability class:** Privy and basic Omnisend forms

## 1. Purpose and boundary

Create lightweight storefront capture experiences and forms without importing a separate marketing SaaS or duplicating the campaign engine.

## 2. Required product capabilities

- Form types: newsletter, contact, discount-code request, survey/feedback and custom field form.
- Popup, slide-in, announcement bar and embedded form placements with device, URL, referrer, scroll, delay and exit-intent conditions where browser support allows.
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

Formbricks core is AGPLv3 and its repository documents restrictions around white-labeling/taking parts out for embedding; its enterprise paths have separate terms. Do not copy its editor or app into a proprietary Axes Hub module without a written licensing route. Build a smaller native form engine.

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
