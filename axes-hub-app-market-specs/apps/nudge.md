# Nudge — App Specification

**Slug:** `nudge`  
**Category:** Conversion  
**App Market description:** Storefront conversion widgets and merchandising cues.  
**Target capability class:** Conversion features bundled into Vitals and similar apps

## 1. Purpose and boundary

A controlled library of storefront components that increase clarity and reduce purchase friction, without inventing scarcity or duplicating AxesBuilder.

## 2. Required product capabilities

- Sticky add-to-cart, cart progress indicator, shipping threshold message, product badges and announcement strips.
- Size/fit guide and custom information tabs with variant- or product-specific content.
- Trust/information sections, delivery/returns messaging and payment-method display driven by real store configuration.
- Recently viewed and stock messaging placements, with actual inventory data and no false urgency timers.
- Per-device visibility, page targeting, schedule and theme-token settings.
- Basic impression/click metrics with performance budget and accessibility checks.

## 3. Data model

conversion_widget, widget_instance, widget_rule, widget_event, size_guide, product_size_guide_link. Reuse AxesBuilder content records and design tokens where appropriate.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Use core inventory, shipping configuration, product and cart APIs. Blocks/AxesBuilder provide placement slots. Pulse consumes widget events.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

Widget library, configuration drawer, preview and active placements. This is not a second page editor; use the existing builder for page structure.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

No external application is necessary. Use native React components and the platform’s existing theme/design-token system.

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

No false stock/scarcity statements; widgets are keyboard accessible; cart totals stay server authoritative; no widget blocks checkout; disabled/uninstalled widgets send no storefront code.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.
