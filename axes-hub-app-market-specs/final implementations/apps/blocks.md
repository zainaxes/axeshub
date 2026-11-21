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

## 10. Blocks panel inside AxesBuilder

- **Library panel:** categories, search, tags, favourites and templates. It is a panel within AxesBuilder, not a new page-authoring application.
- **Save selection:** select an approved component/section in the current editor, name it, choose category/tags and preview. Save only serializable schema data and approved asset references.
- **Insert:** preview in the current theme, select insertion location and confirm. The inserted content becomes a detached, editable copy inside the current AxesBuilder document.
- **Template manager:** name, category, thumbnail, compatible component/schema versions and update history. Inserting a full template must not overwrite the current page without an explicit replace action and confirmation.
- **Import/export:** dry-run schema validation, asset remapping, unsupported-component report and sanitized output. Reject executable JavaScript, arbitrary iframe injection and unsafe SVG.
- **Version history:** compare versions, restore previous version and show whether the current AxesBuilder schema can migrate it.

## 11. Versioning and compatibility rules

Asset states: `draft`, `published`, `archived`, `migration_required`, `incompatible`. Each saved pack version stores document-schema version, component version requirements and asset references. Published versions are immutable; edit creates a new version. If a component is removed or renamed, provide a deterministic migration or mark the pack incompatible before insertion. Asset references must remain valid; deletion requires replacement or archive. Theme token references resolve against the current store theme and fall back only to declared safe defaults. Shared global components are not silently updated across pages.

## 12. Permission and operation contract

Register `blocks.library.view`, `blocks.asset.create`, `blocks.asset.edit`, `blocks.asset.publish`, `blocks.asset.insert`, `blocks.asset.archive`, `blocks.asset.import`, `blocks.asset.export` and `blocks.asset.delete`. Insertion must call the AxesBuilder document service so page locking, autosave, undo/redo and publish rules remain authoritative. Blocks does not write directly to published page output.

## 13. Failure and acceptance cases

Test save from selection, missing asset, component schema upgrade, incompatible template, import with malicious script/SVG, asset remapping, duplicate section, failed insertion, page editor conflict, theme token missing, rollback and app uninstall. Verify insertion changes only the current draft document and never mutates a reusable pack or another published page.

## 14. App-owned entity field contract

The following fields are the minimum logical contract, not a demand to create one table per bullet. Map them onto the repository's existing schema conventions. Use UUID/ULID primary keys according to the project standard, tenant-scoped foreign keys, explicit nullability, UTC timestamps, and database constraints. Add migration indexes only for demonstrated access paths.

- `block_definition`: stable key, display name, category, schema version, AxesBuilder compatibility range, allowed slots, default props schema, renderer reference and status.
- `block_template`: store/global scope, name, description, preview asset, document fragment, document schema version, responsive settings and publication state.
- `block_template_version`: immutable version, content hash, author, created timestamp and compatibility metadata.
- `block_installation`/`block_favourite`: optional store/user references. Reusable templates must contain validated page-document fragments, never executable arbitrary script or a second page route.

## 15. Required service and API operations

Implement these as typed operations in the existing server architecture. Exact route names may follow repository conventions, but the semantics, validation and authorization must remain. Public and merchant operations must be separate.

- AxesBuilder extension APIs: list/search available blocks/templates; inspect schema/preview; insert fragment into current page draft; validate compatibility; save store-owned template from selected content; version/update/duplicate/archive template; import/export a signed or validated package.
- The core builder remains responsible for document state, drag/drop, undo/redo, autosave, preview, publishing and theme resolution. Blocks calls builder insertion APIs and receives validation results; it must not save or publish pages independently.
- Any imported package is parsed as data against an allowlisted schema; do not execute scripts, HTML event handlers or unknown component types.

## 16. End-to-end operational workflows

Implement these workflows as persistent server-side state transitions. A visible success response is allowed only after the authoritative operation is committed or its accepted asynchronous job is durably recorded.

1. Merchant opens Blocks panel inside AxesBuilder. Search/filter/category controls display only compatible blocks for the current document schema and theme.
2. Insert creates a new document fragment with fresh node IDs, preserves referenced assets safely and applies current theme tokens. It does not overwrite existing page content.
3. Saving a reusable template stores a versioned fragment with compatibility metadata and excludes secrets, customer content and unpublished asset URLs.
4. Import validates file size/schema/components/assets, presents a preview and requires confirmation before save. Updates to a library template never silently mutate pages where it was previously inserted.

## 17. App-specific verification matrix

Add automated tests for these scenarios in addition to the global security, tenancy, accessibility and build checks. Use isolated fixtures; do not seed demonstration data into production stores.

- Test duplicate node IDs, invalid schemas, missing components, unsupported builder versions, malicious HTML/script props, oversized templates and broken asset references.
- Verify inserted fragments remain editable with core AxesBuilder, undo/redo/autosave work, theme tokens apply correctly and template version updates do not mutate existing pages.
- Test import/export round trip, permissions, store isolation, keyboard operations and uninstall while preserving the builder's normal editing functionality.
