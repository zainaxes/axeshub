# Rank — App Specification

**Slug:** `rank`  
**Category:** Storefront optimization  
**App Market description:** Technical SEO and structured storefront metadata.  
**Target capability class:** Avada SEO and basic SEO toolkit apps

## 1. Purpose and boundary

Expose safe, store-level technical SEO controls while keeping page rendering and canonical metadata deterministic in the storefront.

## 2. Required product capabilities

- Per-product, collection, page and article title/description, canonical URL, indexability and social metadata.
- Automatic XML sitemap generation with published/updated timestamps and exclusion rules.
- Robots directives and robots.txt management with protected system defaults.
- Schema.org JSON-LD for Organization, WebSite, Product, BreadcrumbList and Article where source data supports it.
- Redirect manager with source/destination validation, loop detection, status codes and import/export.
- Missing metadata, missing image alt text, broken internal links and duplicate canonical diagnostics.

## 3. Data model

seo_metadata, seo_redirect, seo_rule, seo_audit_run, seo_issue. Preserve page-level overrides and source-of-truth metadata separately.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Read products, collections, pages, store settings and inventory publication status. AxesBuilder writes canonical page records; Rank decorates these records but must not create a parallel page store.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

SEO settings, page metadata panel, redirect table, technical audit and preview snippet. Do not use “SEO score” as a fake ranking guarantee.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

Use Next.js metadata, route handlers and standards-based schema generation. Do not adopt a third-party SEO SaaS or promise Google rankings. Review every copied helper package and its license at implementation time.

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

No duplicate canonical URLs; sitemap excludes drafts/noindex pages; redirects cannot loop; JSON-LD values match visible product data; robots controls cannot accidentally block critical storefront assets; admin cannot enter unsafe script markup.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.

## 10. SEO screens and publication flow

- **Audit overview:** issue count by severity, last run, scanned/failed totals and links to affected resources. No fabricated “SEO score” unless the scoring formula is disclosed and consistently calculated.
- **Metadata editor:** resolved title, description, canonical URL, robots state and social metadata. Show whether value comes from core page override, Rank override or template rule.
- **Redirect manager:** source, destination, status code, enabled state, hit count and conflict warnings. Bulk import must provide a dry-run report before apply.
- **Site controls:** sitemap, robots policy and canonical defaults with exact generated output preview. Dangerous global noindex/robots changes require explicit confirmation and one-click rollback.
- **Structured data preview:** show JSON-LD generated from actual visible page data. Invalid or incomplete schema is flagged; missing values are not invented.

## 11. Resolution precedence and crawl rules

Metadata precedence: explicit Rank resource override > core page/product metadata > enabled Rank template rule > safe site default. Only published/indexable resources enter sitemap. Sitemap chunks obey XML size/count limits and include canonical URLs. Redirect sources are normalised; cycles, self-redirects, external host escape and conflicting duplicate rules are rejected. Robots policy must not unintentionally block sitemap or essential assets. Structured data mirrors the visible page and canonical prices/availability. Rank does not promise search ranking or indexing by external engines.

## 12. Permission and operation contract

Register `rank.view`, `rank.metadata.manage`, `rank.redirects.manage`, `rank.robots.manage`, `rank.sitemap.manage`, `rank.schema.manage`, `rank.audit.run` and `rank.export`. Public requests expose only generated metadata, sitemap, robots and configured redirects. Audit jobs are bounded and must not crawl arbitrary external URLs.

## 13. Failure and acceptance cases

Test duplicate metadata, precedence conflict, unpublished product, deleted page, invalid domain/SSL state, sitemap pagination, XML limit, robots parser, global noindex confirmation, redirect loops/cycles, query parameter canonicalization, variant URLs and missing structured-data fields. Verify redirect import rollback and that app uninstall restores core metadata defaults without deleting core page SEO fields.

## 14. App-owned entity field contract

The following fields are the minimum logical contract, not a demand to create one table per bullet. Map them onto the repository's existing schema conventions. Use UUID/ULID primary keys according to the project standard, tenant-scoped foreign keys, explicit nullability, UTC timestamps, and database constraints. Add migration indexes only for demonstrated access paths.

- `seo_override`: store, canonical page/product/collection reference, title, description, canonical target, robots directives, social metadata and version.
- `redirect_rule`: source path, normalized path, destination, status code, active flag, priority, hit count and created actor. Enforce no loops and unique active source path per store.
- `structured_data_policy`: page type and allowed schema fields; output is rendered only from canonical data and installed app projections.
- `seo_audit`: target reference, issue code, severity, first/last seen, resolved state and evidence. `sitemap_job`: generation, cursor, status and output asset version.

## 15. Required service and API operations

Implement these as typed operations in the existing server architecture. Exact route names may follow repository conventions, but the semantics, validation and authorization must remain. Public and merchant operations must be separate.

- Merchant APIs: edit per-page metadata; run bounded audit; review redirect conflicts; import redirect CSV via dry-run/apply; view sitemap generation; configure robots directives within safe platform limits; inspect canonical/schema output preview.
- Public rendering contract: produce correct title/meta/canonical/robots/OpenGraph and validated structured data at the server-rendered route. Rank never changes page body or builder documents.
- Redirect resolution must reject external redirect destinations unless explicitly approved and safe; use allowlisted status codes and prevent open redirects.

## 16. End-to-end operational workflows

Implement these workflows as persistent server-side state transitions. A visible success response is allowed only after the authoritative operation is committed or its accepted asynchronous job is durably recorded.

1. Resolve metadata by strict precedence: explicit page override, canonical product/page field, then configured safe fallback. Empty values fall back; invalid values produce an admin warning.
2. Publication invalidates affected metadata and sitemap generation. A worker emits sitemap chunks for canonical, published, indexable URLs only; switch output atomically after successful generation.
3. Redirect changes are validated for loops, chains and collisions before activation. Resolve one hop where possible and cap chain length.
4. Structured data derives only from visible canonical fields and approved Proof data when installed. Missing fields are omitted; no review count/rating is invented.

## 17. App-specific verification matrix

Add automated tests for these scenarios in addition to the global security, tenancy, accessibility and build checks. Use isolated fixtures; do not seed demonstration data into production stores.

- Test canonical loops, redirect loops/chains, encoded path traversal, open redirect, query-string behavior, non-ASCII slugs and conflicting routes.
- Verify sitemap excludes drafts, noindex pages, private account/cart/checkout URLs and duplicate canonicals; metadata precedence matches preview and rendered HTML.
- Validate JSON-LD syntax and schema-field provenance; verify removing Proof removes its rating data without breaking product schema.
