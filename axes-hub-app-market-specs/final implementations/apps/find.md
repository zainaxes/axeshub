# Find — App Specification

**Slug:** `find`  
**Category:** Storefront experience  
**App Market description:** Fast product search, filters and merchandising.  
**Target capability class:** Searchanise and entry-level hosted search apps

## 1. Purpose and boundary

Deliver useful storefront search and collection filtering using the existing database first, without requiring a separately billed search provider.

## 2. Required product capabilities

- Instant search with debounce, autocomplete, query suggestions, recent searches and keyboard navigation.
- Product facets for price, category, brand/vendor, tags, options, availability and configured attributes; facet counts must match active filters.
- Sorting by relevance, price, newest, popularity and merchant-defined merchandising rules.
- PostgreSQL full-text search plus trigram fallback for typo tolerance, weighted fields and normalized tokens. Keep indexing incremental from product events.
- Synonyms, stop words, pinned results, hidden results and query redirects with an audit trail.
- Search analytics for zero-result terms, common queries, click-through and search-to-order conversion.

## 3. Data model

search_synonym, search_rule, search_redirect, search_event, product_search_document (or a materialized/search projection). Use database indexes and controlled reindex jobs; do not duplicate full product assets.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Consume product.created/updated/deleted, inventory.changed and collection.changed. Read published storefront-visible fields only. Publish search.performed and search.result_clicked.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

Merchant settings for synonyms, rules and ranking; live query preview; no requirement for merchants to maintain a second catalogue. Storefront result pages must have crawlable fallback routes where SEO needs them.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

Default: PostgreSQL FTS and pg_trgm in the current database. Meilisearch Community Edition is MIT, but the repository is mixed MIT/BUSL and Enterprise features are separately restricted; a self-hosted search server also adds deployment and compute overhead. Do not make it a required dependency on Cloudflare Workers.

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

Search respects publication, stock and store scoping; typo fallback does not overwhelm exact matches; filter counts are correct; query input is escaped/parameterized; reindexing can resume; zero-result analytics contain no unnecessary personal data.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.

## 10. Search configuration screens

- **Search settings:** searchable fields and weights, language/locale, exact-match priority, typo tolerance, query limits and fallback behavior.
- **Facets:** select only approved product attributes; define label, order, multi-select/range behavior and whether facet counts are computed before or after other filters.
- **Synonyms:** term, synonym group, locale and preview against example queries. Reject empty, recursive or ambiguous mappings that create loops.
- **Merchandising:** pin, boost, bury or redirect rules with conditions, schedule and a preview of the affected query. A rule cannot surface an unpublished or unavailable product.
- **Storefront:** compact search overlay, keyboard-controlled suggestions, results page, filter drawer and no-results state. Search must remain usable without JavaScript through a server-rendered fallback where the storefront supports it.

## 11. Index and ranking lifecycle

Index states: `current`, `dirty`, `indexing`, `failed`. The index is derived data and must be rebuildable from canonical product/catalogue services. Product events mark only affected records dirty. A reindex job processes a bounded cursor batch and stores progress; a failed batch resumes from the last committed cursor. Ranking order is deterministic: hard visibility/availability filters first, then exact SKU/title match, weighted text relevance, merchant rules and stable tie-breaker. Fuzzy matches must not outrank exact SKU results. Price and stock are resolved at response time or through a safely invalidated projection.

## 12. Permission and operation contract

Register `find.settings.manage`, `find.facets.manage`, `find.synonyms.manage`, `find.merchandising.manage`, `find.analytics.view` and `find.reindex`. Operations cover configuration CRUD, query/suggest, preview, analytics event ingestion and controlled reindex. Public search accepts only a bounded query, approved filter keys, supported sort keys and cursor. It never accepts raw SQL, arbitrary column names or unrestricted sort expressions.

## 13. Failure and acceptance cases

Test hidden/unpublished products, variant visibility, cross-market data, exact SKU ranking, typo edge cases, facet counts, empty query, overlong query, malicious filter values, index event loss, index rebuild interruption, stale cache and search database timeout. During index outage, return a bounded safe fallback or a clear search-unavailable state; never expose unfiltered catalogue data.

## 14. App-owned entity field contract

The following fields are the minimum logical contract, not a demand to create one table per bullet. Map them onto the repository's existing schema conventions. Use UUID/ULID primary keys according to the project standard, tenant-scoped foreign keys, explicit nullability, UTC timestamps, and database constraints. Add migration indexes only for demonstrated access paths.

- `search_document`: store/product/variant identifiers, canonical searchable text, token fields, product status/version, collection and permitted facet values, searchable timestamp.
- `search_synonym`: source term, normalized alternatives, locale, active flag and version.
- `search_config`: searchable fields, weights, typo policy, minimum query length, facet allowlist, result limits and locale settings.
- `search_pin_rule`: query/collection scope, product reference, position, schedule and priority. Index documents by store and publication state; keep source catalogue fields canonical in Products. Prefer PostgreSQL full-text/trigram search before adding a separate search service.

## 15. Required service and API operations

Implement these as typed operations in the existing server architecture. Exact route names may follow repository conventions, but the semantics, validation and authorization must remain. Public and merchant operations must be separate.

- Public search API: accept query, locale, selected allowed filters, sort key, page cursor and bounded result limit; return product references/projections, facet counts, result count and query timing metadata.
- Admin APIs: edit synonyms and searchable-field weights; create/preview/publish merchandising rules; rebuild index in resumable batches; inspect indexing failures; test queries.
- Reject unknown facet fields, unsafe sort expressions, unbounded wildcard queries and excessive page sizes. Search results must always revalidate published/store-channel visibility through canonical product projection.

## 16. End-to-end operational workflows

Implement these workflows as persistent server-side state transitions. A visible success response is allowed only after the authoritative operation is committed or its accepted asynchronous job is durably recorded.

1. Product create/update/archive/publication events enqueue versioned reindex work. The worker loads canonical public fields, normalizes text and atomically swaps the indexed document version.
2. A search request normalizes locale/query, applies typo strategy and synonyms, intersects filters, applies pinned rules only when eligible, and executes a bounded indexed query.
3. Sort order is stable with a deterministic product-id tie-breaker. Facet counts are computed for the active result set and must match the UI's filter semantics.
4. Index rebuilds use generations: build the next generation, verify count/error thresholds, then switch an active pointer. Never expose a half-built index.

## 17. App-specific verification matrix

Add automated tests for these scenarios in addition to the global security, tenancy, accessibility and build checks. Use isolated fixtures; do not seed demonstration data into production stores.

- Test typo tolerance, Unicode/diacritics, punctuation, stemming/locale boundaries, empty and very short queries, malicious filter values, unknown sort keys and large catalog pagination.
- Verify unpublished/deleted/out-of-channel items never leak, product updates invalidate stale search cache, synonyms do not create loops, pinned products respect filters and rebuild interruption is resumable.
- Benchmark representative small/large catalog queries and verify bounded CPU/query plans on the actual deployment database before considering an external engine.
