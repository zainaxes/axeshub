# Blocks — App Specification

**Slug:** `blocks`  
**Category:** Storefront builder  
**App Market description:** Reusable sections, templates and builder extensions.  
**Target capability class:** PageFly section/template libraries and builder add-ons

## 1. Purpose and boundary

Extend AxesBuilder with reusable conversion-focused sections and templates. It must not create a competing page builder or a second content database.

## 2. Required product capabilities

- Curated, responsive section library: hero, feature grid, testimonials, FAQ, comparison, product feature, collection, editorial, trust, CTA and footer sections.
- Page templates assembled from sections, with store theme tokens, reusable global sections and per-page overrides.
- Variant-aware section settings, responsive visibility, accessibility controls and real storefront preview.
- Import/export of section definitions with schema versioning, validation and safe asset references.
- Component compatibility checks against the active theme and AxesBuilder version.
- Optional conversion experiment hooks that Split can target; no A/B test engine inside Blocks.

## 3. Data model

builder_block_definition, builder_template, builder_section_instance, builder_global_section, builder_asset_reference, builder_schema_version. Persist validated JSON documents through AxesBuilder storage APIs.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Extend AxesBuilder via a stable block registry and design-token API. Read product/collection data through builder bindings. Split can target stable component IDs. Rank controls metadata; Blocks does not.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

Block library drawer, category/search, preview, insert, save as reusable, template picker and compatibility messages. The user edits the page in AxesBuilder after insertion.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

Puck is a strong React/Next.js-compatible visual editor licensed MIT and can be studied or integrated for component-based editing. Use it only as an internal editor primitive if it fits AxesBuilder. Do not ship two independent page editors. GrapesJS is BSD-3-Clause but is a separate editor model and is less aligned with a React-native component registry.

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

Inserted blocks use current theme tokens; templates cannot reference another store’s assets; schema migrations preserve older pages; section IDs remain stable for Split; all blocks are responsive, keyboard accessible and render without editor-only dependencies.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.
