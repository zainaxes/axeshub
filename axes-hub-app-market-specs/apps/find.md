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
