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
